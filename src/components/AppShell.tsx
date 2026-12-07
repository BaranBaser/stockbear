import { Link, useRouterState } from "@tanstack/react-router";
import {
  Home, LineChart, BarChart3, Sparkles, Filter, Briefcase, Star,
  Beaker, Newspaper, CalendarDays, Settings, Search, Bell, Sun, Moon, ArrowRight, Menu, X, BellRing,
  CandlestickChart, GitCompareArrows, FileText, RefreshCw,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { StockbearBrand } from "./StockbearBrand";
import aiChip from "@/assets/ai-chip.jpg";
import { assetLabels } from "@/lib/asset-catalog";
import { useAssetSearch, useOpenAsset } from "@/hooks/use-asset-search";
import { usePreferences } from "@/lib/preferences";
import { HeaderAccount } from "./HeaderAccount";
import { version } from "../../package.json";

const bottomNav = [
  { icon: Home, label: "Ana Sayfa", to: "/" },
  { icon: LineChart, label: "Piyasa", to: "/piyasa" },
  { icon: Sparkles, label: "AI", to: "/ai" },
  { icon: Briefcase, label: "Portföy", to: "/portfoy" },
  { icon: Newspaper, label: "Haberler", to: "/haberler" },
] as const;

const nav = [
  { icon: Home, label: "Ana Sayfa", to: "/" },
  { icon: LineChart, label: "Piyasa Özeti", to: "/piyasa" },
  { icon: BarChart3, label: "Hisse Analiz", to: "/analiz" },
  { icon: Sparkles, label: "AI Karar Motoru", to: "/ai" },
  { icon: Filter, label: "Screener", to: "/screener" },
  { icon: Briefcase, label: "Portföyüm", to: "/portfoy" },
  { icon: Star, label: "Takip Listem", to: "/takip" },
  { icon: BellRing, label: "Alarmlar", to: "/alarm" },
  { icon: Beaker, label: "Simülasyon", to: "/simulasyon" },
  { icon: Newspaper, label: "Haberler", to: "/haberler" },
  { icon: FileText, label: "Rapor Üretici", to: "/rapor" },
  { icon: CalendarDays, label: "Ekonomik Takvim", to: "/takvim" },
  { icon: CandlestickChart, label: "Teknik Grafik", to: "/grafik" },
  { icon: GitCompareArrows, label: "Karşılaştır", to: "/karsilastir" },
  { icon: Settings, label: "Ayarlar", to: "/ayarlar" },
] as const;

export function AppShell({
  children,
  marketRefresh,
}: {
  children: ReactNode;
  marketRefresh?: { isRefreshing: boolean; onRefresh: () => void };
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const openAsset = useOpenAsset();
  const isMobile = useIsMobile();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const preferences = usePreferences();
  const [systemDark, setSystemDark] = useState(true);
  const dark = preferences.data.theme === "system" ? systemDark : preferences.data.theme === "dark";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const refresh = () => setSystemDark(media.matches);
    refresh(); media.addEventListener("change", refresh);
    return () => media.removeEventListener("change", refresh);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", dark);
    root.dataset.theme = dark ? "dark" : "light";
    root.dataset.density = preferences.data.density;
    root.dataset.reduceMotion = String(preferences.data.reduceMotion);
    root.style.fontSize = `${preferences.data.fontScale}%`;
  }, [dark, preferences.data.density, preferences.data.fontScale, preferences.data.reduceMotion]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMobileMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileMenuOpen]);

  const toggleTheme = () => {
    preferences.update({ theme: dark ? "light" : "dark" });
  };

  const results = useAssetSearch(q, undefined, 0, 6, open && Boolean(q.trim())).data?.rows ?? [];

  return (
    <div className="app-shell">
      <header className="app-header">
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="header-control lg:hidden" aria-expanded={mobileMenuOpen} aria-controls="mobile-menu" aria-label={mobileMenuOpen ? "Menüyü kapat" : "Menüyü aç"}>
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
        <Link to="/" className="app-brand" aria-label="Stockbear ana sayfa">
          <StockbearBrand />
        </Link>
        <div className="header-search" onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }} onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
        }}>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
              placeholder="Yatırım aracı ara..."
              aria-label="Yatırım aracı ara"
              maxLength={120}
              className="header-search-input"
            />
          </div>
          {open && results.length > 0 && (
            <div className="absolute top-full mt-2 left-0 right-0 bg-popover border border-border rounded-lg shadow-lg overflow-hidden z-40">
              {results.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { openAsset(s); setQ(""); setOpen(false); }}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-secondary text-left"
                >
                  <div>
                    <div className="font-semibold text-sm">{s.symbol}</div>
                    <div className="text-xs text-muted-foreground">{s.name}</div>
                  </div>
                  <span className="text-xs text-muted-foreground">{assetLabels[s.kind]} · {s.market}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="header-actions">
          {marketRefresh && (
            <button
              type="button"
              onClick={marketRefresh.onRefresh}
              disabled={marketRefresh.isRefreshing}
              className="header-control market-refresh-control"
              aria-label={marketRefresh.isRefreshing ? "Piyasa verisi yenileniyor" : "Piyasa verisini yenile"}
              title={marketRefresh.isRefreshing ? "Yenileniyor…" : "Piyasa verisini yenile"}
            >
              <RefreshCw
                className={marketRefresh.isRefreshing ? "animate-spin" : undefined}
                aria-hidden="true"
              />
            </button>
          )}
          <button onClick={toggleTheme} className="header-control" aria-label={dark ? "Aydınlık moda geç" : "Karanlık moda geç"}>
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link to="/alarm" className="header-control max-sm:hidden" aria-label="Alarmlar">
            <Bell className="w-4 h-4" />
          </Link>
          <HeaderAccount />
        </div>
      </header>

      <div className="app-body">
        {/* Mobil menü overlay */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
        )}

        {/* Masaüstü sidebar */}
        <aside className="app-sidebar" aria-label="Ana menü">
          {nav.map((item) => {
            const active = pathname === item.to;
            return (
              <Link key={item.to} to={item.to} aria-current={active ? "page" : undefined} className="sidebar-link">
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
          <div className="sidebar-promo">
            <div className="text-sm font-semibold">Piyasa Verisi</div>
            <p className="text-xs text-muted-foreground mt-1">Yatırım araçlarını ve piyasa verilerini keşfedin.</p>
            <img src={aiChip} alt="" width={512} height={512} loading="lazy" />
            <Link to="/ai" className="gold-button w-full">
              Keşfet <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>

        {/* Mobil sidebar */}
        <aside id="mobile-menu" className={`fixed top-0 left-0 w-64 h-dvh bg-sidebar border-r border-border p-4 flex flex-col gap-1 z-50 overflow-y-auto transition-transform duration-200 lg:hidden ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`} role="dialog" aria-hidden={!mobileMenuOpen} inert={!mobileMenuOpen} aria-modal={mobileMenuOpen ? "true" : undefined} aria-label="Mobil menü">
          <button onClick={() => setMobileMenuOpen(false)} className="self-end rounded-lg p-2 hover:bg-secondary" aria-label="Mobil menüyü kapat"><X className="h-5 w-5" /></button>
          {nav.map((item) => {
            const active = pathname === item.to;
            return (
              <Link key={item.to} to={item.to} onClick={() => setMobileMenuOpen(false)} aria-current={active ? "page" : undefined} className="sidebar-link min-h-10">
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </aside>

        <main id="main-content" className="app-main space-y-4" tabIndex={-1}>
          {children}
          <p className="border-t border-border pt-3 text-right text-xs text-muted-foreground">
            Sürüm {version}
          </p>
        </main>
      </div>

      {/* Mobil Alt Navigasyon */}
      {isMobile && (
        <nav className="fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur border-t border-border safe-area-bottom" aria-label="Alt menü">
          <div className="flex items-center justify-around px-2 py-1">
            {bottomNav.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center gap-0.5 px-1 py-1.5 rounded-lg text-[10px] font-medium transition-colors min-w-0 flex-1 ${
                    active ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  <item.icon className={`w-5 h-5 ${active ? "text-primary" : ""}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

export function Sparkline({ data, color, height = 60, width = 200, fill = true }: { data: number[]; color: string; height?: number; width?: number; fill?: boolean }) {
  const min = Math.min(...data), max = Math.max(...data), range = max - min || 1;
  const step = width / (data.length - 1);
  const pts = data.map((v, i) => `${i * step},${height - ((v - min) / range) * height}`);
  const path = `M ${pts.join(" L ")}`;
  const area = `${path} L ${width},${height} L 0,${height} Z`;
  return (
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      {fill && <path d={area} fill={color} opacity="0.15" />}
      <path d={path} stroke={color} strokeWidth="1.6" fill="none" />
    </svg>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
