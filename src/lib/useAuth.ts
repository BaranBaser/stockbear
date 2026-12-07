import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getAuthClient, authErrorMessage } from "./auth-client";

type AuthState = {
  user: User | null;
  loading: boolean;
  recovery: boolean;
  error: string | null;
};
const pending: AuthState = { user: null, loading: true, recovery: false, error: null };
const signedOut: AuthState = { ...pending, loading: false };

function useAuthSession(enabled = true) {
  const [state, setState] = useState<AuthState>(pending);
  const [retryCount, setRetryCount] = useState(0);
  const [guestFallback, setGuestFallback] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let revision = 0;
    let queued: ReturnType<typeof setTimeout> | undefined;
    let verified: { token: string; user: User } | undefined;
    const fail = (error: unknown) => {
      setState({ ...signedOut, error: authErrorMessage(error) });
    };
    try {
      const client = getAuthClient();
      if (!client) {
        setState(signedOut);
        return;
      }
      const auth = client.auth;
      const initialRevision = revision;
      function resolveSession(session: Session | null, recovery: boolean) {
        const request = ++revision;
        clearTimeout(queued);
        if (!session) {
          verified = undefined;
          setGuestFallback(false);
          setState(signedOut);
          return;
        }
        const token = session.access_token;
        if (token && verified?.token === token && verified.user.id === session.user.id) {
          setState({ ...signedOut, user: verified.user, recovery });
          return;
        }
        setState(pending);
        // Run outside the SDK callback: Supabase holds its auth lock there.
        queued = setTimeout(() => {
          if (!active || request !== revision) return;
          if (!token) {
            fail(new Error("Oturum doğrulanamadı."));
            return;
          }
          let timeout: ReturnType<typeof setTimeout> | undefined;
          const verify = async () => {
            try {
              const { data, error } = await Promise.race([
                auth.getUser(token),
                new Promise<never>((_, reject) => {
                  timeout = setTimeout(() => reject(new Error("Oturum doğrulaması zaman aşımı.")), 8000);
                }),
              ]);
              if (!active || request !== revision) return;
              if (error || !data.user || data.user.id !== session.user.id) {
                fail(error ?? new Error("Oturum doğrulanamadı."));
                return;
              }
              verified = { token, user: data.user };
              setGuestFallback(false);
              setState({ ...signedOut, user: data.user, recovery });
            } catch (error) {
              if (active && request === revision) fail(error);
            } finally {
              clearTimeout(timeout);
            }
          };
          void verify();
        }, 0);
      }
      const {
        data: { subscription },
      } = auth.onAuthStateChange((event, session) => {
        if (!active || event === "INITIAL_SESSION") return;
        // Do not await Supabase calls inside this callback (the auth lock is held).
        try {
          if (event === "PASSWORD_RECOVERY")
            sessionStorage.setItem("stockbear.recovery", "1");
          if (event === "SIGNED_OUT")
            sessionStorage.removeItem("stockbear.recovery");
        } catch {
          /* Recovery also works without persisting the UI flag. */
        }
        resolveSession(session, event === "PASSWORD_RECOVERY" || (Boolean(session) && recovering()));
      });
      void auth
        .getSession()
        .then(({ data, error }) => {
          if (!active || revision !== initialRevision) return;
          if (error) fail(error);
          else resolveSession(data.session, Boolean(data.session) && recovering());
        })
        .catch((error) => {
          if (active && revision === initialRevision) fail(error);
        });
      return () => {
        active = false;
        clearTimeout(queued);
        subscription.unsubscribe();
      };
    } catch (error) {
      fail(error);
    }
  }, [enabled, retryCount]);
  return {
    ...state,
    guestFallback: Boolean(state.error && guestFallback),
    continueAsGuest: () => {
      if (state.error) setGuestFallback(true);
    },
    retrySession: () => {
      setGuestFallback(false);
      setState(pending);
      setRetryCount((count) => count + 1);
    },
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

const AuthContext = createContext<ReturnType<typeof useAuthSession> | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  return createElement(AuthContext.Provider, { value: useAuthSession() }, children);
}

export function useAuth() {
  const shared = useContext(AuthContext);
  const standalone = useAuthSession(shared === null);
  return shared ?? standalone;
}

function recovering() {
  try {
    return sessionStorage.getItem("stockbear.recovery") === "1";
  } catch {
    return false;
  }
}
