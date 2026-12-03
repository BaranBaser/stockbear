import { z } from "zod";
import { SaxesParser } from "saxes";
import { createResourceLoader, fetchJson, fetchText } from "./http";
import { normalizeBistSymbol } from "./instruments";
import { findStock } from "./market-data";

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
const newsEntrySchema = z.object({
  title: z.string().min(1),
  publisher: z.string().min(1),
  link: webUrl,
  providerPublishTime: z.number().finite().positive(),
  thumbnail: z
    .object({ resolutions: z.array(z.object({ url: webUrl })) })
    .nullish(),
});
const newsSchema = z.object({ news: z.array(newsEntrySchema) });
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
const newsTime = new Intl.DateTimeFormat("tr-TR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Europe/Istanbul",
});

function toNewsItem(n: z.infer<typeof newsEntrySchema>): NewsItem {
  const publishedAt = new Date(n.providerPublishTime * 1000).toISOString();
  return {
    id: n.link,
    title: n.title,
    source: n.publisher,
    url: n.link,
    publishedAt,
    thumbnail: n.thumbnail?.resolutions[0]?.url,
    time: newsTime.format(new Date(publishedAt)),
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
  };
}

const turkishSources = [
  {
    name: "Bloomberg HT",
    url: "https://www.bloomberght.com/rss/tum-haberler.xml",
  },
  { name: "TRT Haber", url: "https://www.trthaber.com/ekonomi_articles.rss" },
] as const;
const turkishSourceNames = turkishSources.map(({ name }) => name).join(" · ");

function parsePublisherRss(
  xml: string,
  source: (typeof turkishSources)[number],
) {
  const parser = new SaxesParser();
  const host = new URL(source.url).hostname.replace(/^www\./, "");
  const items: NewsItem[] = [];
  const fields = ["title", "link", "pubDate"] as const;
  const stack: string[] = [];
  let hasChannel = false;
  let item: Partial<Record<(typeof fields)[number], string>> = {};
  parser.on("doctype", () => {
    throw new Error("RSS belge türü desteklenmiyor.");
  });
  parser.on("opentag", ({ name }) => {
    stack.push(name);
    if (stack.join("/") === "rss/channel") hasChannel = true;
    if (stack.join("/") === "rss/channel/item") item = {};
  });
  const append = (value: string) => {
    if (stack.length !== 4 || stack[2] !== "item") return;
    const field = fields.find((name) => name === stack[3]);
    if (field) item[field] = (item[field] ?? "") + value;
  };
  parser.on("text", append);
  parser.on("cdata", append);
  parser.on("closetag", () => {
    if (stack.join("/") === "rss/channel/item") {
      const parsed = newsEntrySchema.safeParse({
        title: item.title?.trim(),
        publisher: source.name,
        link: item.link?.trim(),
        providerPublishTime: Date.parse(item.pubDate ?? "") / 1000,
      });
      if (
        parsed.success &&
        new URL(parsed.data.link).hostname.replace(/^www\./, "") === host
      ) {
        items.push(toNewsItem(parsed.data));
      }
    }
    stack.pop();
  });
  parser.write(xml).close();
  if (!hasChannel) throw new Error("Geçerli RSS akışı alınamadı.");
  return items;
}

const comparableTitle = (text: string) =>
  text
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

function latestNews(
  items: NewsItem[],
  source: string,
  failed = false,
  partial = false,
) {
  const links = new Set<string>();
  const titles = new Set<string>();
  const unique = items
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .filter((item) => {
      const title = comparableTitle(item.title);
      if (links.has(item.url) || titles.has(title)) return false;
      links.add(item.url);
      titles.add(title);
      return true;
    });
  return result(
    unique.slice(0, 30),
    source,
    unique[0]?.publishedAt ?? null,
    failed,
    partial,
  );
}

async function loadTurkishSources(fetcher: typeof fetch) {
  return Promise.allSettled(
    turkishSources.map(async (source) =>
      parsePublisherRss(await fetchText(source.url, {}, 5000, fetcher), source),
    ),
  );
}

const cachedTurkishSources = createResourceLoader(
  async () => loadTurkishSources(fetch),
  60_000,
  1,
);

export async function loadNews(
  symbol = "",
  fetcher: typeof fetch = fetch,
): Promise<ContentFeed<NewsItem>> {
  const bistSymbol = normalizeBistSymbol(symbol);
  if (symbol && !bistSymbol) {
    const params = new URLSearchParams({
      q: symbol,
      quotesCount: "1",
      newsCount: "10",
      lang: "en-US",
    });
    try {
      const response = newsSchema.parse(
        await fetchJson(
          `https://query1.finance.yahoo.com/v1/finance/search?${params}`,
          { headers: { "User-Agent": "Mozilla/5.0" } },
          8000,
          fetcher,
        ),
      );
      return latestNews(response.news.map(toNewsItem), "Yahoo Finance");
    } catch {
      return latestNews([], "Yahoo Finance", true);
    }
  }

  const feeds = await (fetcher === fetch
    ? cachedTurkishSources("rss")
    : loadTurkishSources(fetcher));
  const items = feeds.flatMap((feed) =>
    feed.status === "fulfilled" ? feed.value : [],
  );
  const failed = feeds.filter((feed) => feed.status === "rejected").length;
  if (!bistSymbol)
    return latestNews(
      items,
      turkishSourceNames,
      failed === feeds.length,
      failed > 0,
    );

  const names = [
    bistSymbol,
    findStock(bistSymbol)?.name,
    bistSymbol === "THYAO" ? "THY" : undefined,
  ]
    .filter((name) => name !== undefined)
    .map((name) => ` ${comparableTitle(name)} `);
  const matching = items.filter(({ title }) => {
    const normalized = ` ${comparableTitle(title)} `;
    return names.some((name) => normalized.includes(name));
  });
  return latestNews(
    matching,
    turkishSourceNames,
    failed === feeds.length,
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
