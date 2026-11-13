import { z } from "zod";
import { fetchJson } from "./http";

export type ContentFeed<T> = {
  status: "ready" | "empty" | "partial" | "error";
  source: string;
  asOf: string | null;
  fetchedAt: string;
  items: T[];
  error: string | null;
};
export type NewsItem = {
  id: string;
  title: string;
  source: string;
  time: string;
  publishedAt: string;
  url: string;
  tag: string;
  impact: "high" | "medium" | "low";
  thumbnail?: string;
};
export type CalendarEvent = {
  date: string;
  time: string;
  startsAt: string;
  event: string;
  country: string;
  impact: "high" | "medium" | "low";
  forecast: string;
  previous: string;
};
const webUrl = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//.test(value));
const newsSchema = z.object({
  news: z.array(
    z.object({
      title: z.string().min(1),
      publisher: z.string().min(1),
      link: webUrl,
      providerPublishTime: z.number().finite().positive(),
      thumbnail: z
        .object({ resolutions: z.array(z.object({ url: webUrl })) })
        .nullish(),
    }),
  ),
});
const calendarSchema = z.array(
  z.object({
    title: z.string().min(1),
    date: z.string().datetime({ offset: true }),
    country: z.string(),
    impact: z.string(),
    forecast: z.string().nullish(),
    previous: z.string().nullish(),
  }),
);
const result = <T>(
  items: T[],
  source: string,
  asOf: string | null,
  failed = false,
  partial = false,
): ContentFeed<T> => ({
  items,
  source,
  asOf,
  fetchedAt: new Date().toISOString(),
  status: failed
    ? "error"
    : partial
      ? "partial"
      : items.length
        ? "ready"
        : "empty",
  error: failed
    ? "Veri sağlayıcısından içerik alınamadı."
    : partial
      ? "Bazı haber aramaları tamamlanamadı."
      : null,
});
export async function loadNews(
  symbol = "",
  fetcher: typeof fetch = fetch,
): Promise<ContentFeed<NewsItem>> {
  const queries = symbol
    ? [`${symbol} hisse`]
    : ["borsa piyasa", "bist hisse", "türkiye ekonomi"];
  const responses = await Promise.allSettled(
    queries.map(async (q) =>
      newsSchema.parse(
        await fetchJson(
          `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(q)}&quotes_count=0&news_count=10&lang=tr-TR`,
          { headers: { "User-Agent": "Mozilla/5.0" } },
          8000,
          fetcher,
        ),
      ),
    ),
  );
  const items: NewsItem[] = [];
  const seen = new Set<string>();
  let failed = 0;
  for (const response of responses) {
    if (response.status === "rejected") {
      failed++;
      continue;
    }
    for (const n of response.value.news) {
      if (seen.has(n.link)) continue;
      seen.add(n.link);
      const publishedAt = new Date(n.providerPublishTime * 1000).toISOString();
      items.push({
        id: n.link,
        title: n.title,
        source: n.publisher,
        url: n.link,
        publishedAt,
        thumbnail: n.thumbnail?.resolutions[0]?.url,
        time: new Intl.DateTimeFormat("tr-TR", {
          dateStyle: "short",
          timeStyle: "short",
          timeZone: "Europe/Istanbul",
        }).format(new Date(publishedAt)),
        tag: /bist|endeks/i.test(n.title)
          ? "BIST"
          : /dolar|euro|kur/i.test(n.title)
            ? "Döviz"
            : /altın|emtia/i.test(n.title)
              ? "Emtia"
              : /faiz|tcmb|enflasyon/i.test(n.title)
                ? "Ekonomi"
                : "Piyasa",
        impact: "medium",
      });
    }
  }
  items.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  return result(
    items.slice(0, 30),
    "Yahoo Finance",
    items[0]?.publishedAt ?? null,
    failed === responses.length,
    failed > 0,
  );
}
export function formatCalendarEvent(
  e: z.infer<typeof calendarSchema>[number],
): CalendarEvent {
  const startsAt = new Date(e.date).toISOString();
  const flags: Record<string, string> = {
    US: "🇺🇸",
    TR: "🇹🇷",
    EU: "🇪🇺",
    GB: "🇬🇧",
    DE: "🇩🇪",
    JP: "🇯🇵",
    CN: "🇨🇳",
  };
  return {
    startsAt,
    date: new Intl.DateTimeFormat("tr-TR", {
      day: "2-digit",
      month: "short",
      timeZone: "Europe/Istanbul",
    }).format(new Date(startsAt)),
    time: new Intl.DateTimeFormat("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Europe/Istanbul",
    }).format(new Date(startsAt)),
    event: e.title,
    country: flags[e.country] ?? e.country,
    impact:
      e.impact === "High" ? "high" : e.impact === "Medium" ? "medium" : "low",
    forecast: e.forecast || "—",
    previous: e.previous || "—",
  };
}
export async function loadCalendar(
  fetcher: typeof fetch = fetch,
): Promise<ContentFeed<CalendarEvent>> {
  try {
    const items = calendarSchema
      .parse(
        await fetchJson(
          "https://nfs.faireconomy.media/ff_calendar_thisweek.json",
          {},
          8000,
          fetcher,
        ),
      )
      .map(formatCalendarEvent)
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    return result(
      items,
      "Forex Factory / Faireconomy",
      new Date().toISOString(),
    );
  } catch {
    return result([], "Forex Factory / Faireconomy", null, true);
  }
}
