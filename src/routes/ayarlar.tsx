import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { SettingsPage } from "@/components/settings/SettingsPage";

export const Route = createFileRoute("/ayarlar")({
  validateSearch: z.object({
    section: z
      .enum([
        "account",
        "security",
        "appearance",
        "notifications",
        "data",
        "advanced",
      ])
      .optional(),
    flow: z.enum(["recovery"]).optional(),
    mode: z.enum(["signin", "signup"]).optional(),
  }),
  head: () => ({
    meta: [
      { title: "Ayarlar — stockbear" },
      {
        name: "description",
        content: "Hesabını, güvenliğini ve Stockbear tercihlerini yönet.",
      },
    ],
  }),
  component: SettingsRoute,
});

function SettingsRoute() {
  const search = Route.useSearch();
  return <SettingsPage section={search.section} authMode={search.mode} />;
}
