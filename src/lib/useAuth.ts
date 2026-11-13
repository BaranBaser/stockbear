import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getAuthClient, authErrorMessage } from "./auth-client";

export function useAuth() {
  const [state, setState] = useState<{
    user: User | null;
    loading: boolean;
    recovery: boolean;
    error: string | null;
  }>({ user: null, loading: true, recovery: false, error: null });
  useEffect(() => {
    let active = true;
    let revision = 0;
    try {
      const client = getAuthClient();
      if (!client) {
        setState({ user: null, loading: false, recovery: false, error: null });
        return;
      }
      const {
        data: { subscription },
      } = client.auth.onAuthStateChange((event, session) => {
        revision++;
        if (!active) return;
        // Do not await Supabase calls inside this callback (the auth lock is held).
        try {
          if (event === "PASSWORD_RECOVERY")
            sessionStorage.setItem("stockbear.recovery", "1");
          if (event === "SIGNED_OUT")
            sessionStorage.removeItem("stockbear.recovery");
        } catch {
          /* Recovery also works without persisting the UI flag. */
        }
        setState({
          user: session?.user ?? null,
          loading: false,
          recovery:
            event === "PASSWORD_RECOVERY" || (Boolean(session) && recovering()),
          error: null,
        });
      });
      const initialRevision = revision;
      void client.auth
        .getSession()
        .then(({ data, error }) => {
          if (!active || revision !== initialRevision) return;
          setState({
            user: data.session?.user ?? null,
            loading: false,
            recovery: Boolean(data.session) && recovering(),
            error: error ? authErrorMessage(error) : null,
          });
        })
        .catch((error) => {
          if (active)
            setState((previous) => ({
              ...previous,
              loading: false,
              error: authErrorMessage(error),
            }));
        });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    } catch (error) {
      setState({
        user: null,
        loading: false,
        recovery: false,
        error: authErrorMessage(error),
      });
    }
  }, []);
  return {
    ...state,
    finishRecovery: () => {
      try {
        sessionStorage.removeItem("stockbear.recovery");
      } catch {
        /* Session flag is optional. */
      }
      setState((previous) => ({ ...previous, recovery: false }));
    },
  };
}

function recovering() {
  try {
    return sessionStorage.getItem("stockbear.recovery") === "1";
  } catch {
    return false;
  }
}
