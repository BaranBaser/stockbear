import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import {
  Home, LineChart, BarChart3, Sparkles, Filter, Briefcase, Star,
  Beaker, Newspaper, CalendarDays, Settings, Search, Bell, Sun, Moon, ArrowRight, Menu, X, BellRing,
  CandlestickChart, GitCompareArrows, FileText,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import logo from "@/assets/stockbear-logo.png";
import aiChip from "@/assets/ai-chip.jpg";
import { stocks } from "@/lib/market-data";
import { usePreferences } from "@/lib/preferences";
import { HeaderAccount } from "./HeaderAccount";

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

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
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

  const results = q.length > 0
    ? stocks.filter((s) => s.symbol.toLowerCase().includes(q.toLowerCase()) || s.name.toLowerCase().includes(q.toLowerCase())).slice(0, 6)
    : [];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="flex flex-wrap sm:flex-nowrap items-center gap-3 md:gap-4 px-4 md:px-6 py-3 border-b border-border sticky top-0 z-30 bg-background/95 backdrop-blur">
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="lg:hidden w-9 h-9 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground" aria-label={mobileMenuOpen ? "Menüyü kapat" : "Menüyü aç"}>
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
        <Link to="/" className="flex items-center gap-2">
          <img src={logo} alt="stockbear" width={40} height={40} className="w-10 h-10" />
          <span className="text-xl font-bold hidden sm:inline">stock<span className="text-primary">bear</span></span>
        </Link>
        <div className="order-last basis-full sm:order-none sm:basis-auto sm:flex-1 sm:max-w-xl min-w-0 relative" onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
        }}>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setOpen(true); }}
              onFocus={() => setOpen(true)}
              placeholder="Hisse ara..."
              aria-label="Hisse ara"
              className="w-full bg-secondary/60 border border-border rounded-lg pl-9 pr-4 py-2.5 text-sm focus:outline-none focus:border-primary/40"
            />
          </div>
          {open && results.length > 0 && (
            <div className="absolute top-full mt-2 left-0 right-0 bg-popover border border-border rounded-lg shadow-lg overflow-hidden z-40">
              {results.map((s) => (
                <button
                  key={s.symbol}
                  onClick={() => { navigate({ to: "/analiz", search: { symbol: s.symbol } }); setQ(""); setOpen(false); }}
                  className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-secondary text-left"
                >
                  <div>
                    <div className="font-semibold text-sm">{s.symbol}</div>
                    <div className="text-xs text-muted-foreground">{s.name}</div>
                  </div>
                  <span className="text-xs text-muted-foreground">Analizi aç</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={toggleTheme} className="hidden sm:flex w-9 h-9 rounded-full hover:bg-secondary items-center justify-center text-muted-foreground" aria-label={dark ? "Aydınlık moda geç" : "Karanlık moda geç"}>
            {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <Link to="/alarm" className="hidden sm:flex relative w-9 h-9 rounded-full hover:bg-secondary items-center justify-center text-muted-foreground" aria-label="Alarmlar">
            <Bell className="w-4 h-4" />
          </Link>
          <HeaderAccount />
        </div>
      </header>

      <div className="flex overflow-hidden">
        {/* Mobil menü overlay */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
        )}

        {/* Masaüstü sidebar */}
        <aside className="w-60 shrink-0 border-r border-border p-4 min-h-[calc(100vh-65px)] hidden lg:flex flex-col gap-1 sticky top-[65px] self-start max-h-[calc(100vh-65px)] overflow-y-auto" aria-label="Ana menü">
          {nav.map((item) => {
            const active = pathname === item.to;
            return (
              <Link key={item.to} to={item.to} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                active ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}>
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
          <div className="mt-4 rounded-xl border border-border bg-card p-4">
            <div className="text-sm font-semibold">Piyasa Verisi</div>
            <p className="text-xs text-muted-foreground mt-1">Yahoo Finance ile BIST hisselerinin güncel fiyatlarını takip edin.</p>
            <img src={aiChip} alt="" width={512} height={256} loading="lazy" className="w-full h-20 object-cover rounded-lg my-3" />
            <Link to="/ai" className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg py-2 hover:bg-primary/90">
              Keşfet <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </aside>

        {/* Mobil sidebar */}
        <aside className={`fixed top-0 left-0 w-64 h-dvh bg-background border-r border-border p-4 flex flex-col gap-1 z-50 overflow-y-auto transition-transform duration-200 lg:hidden ${mobileMenuOpen ? "translate-x-0" : "-translate-x-full"}`} role="dialog" aria-hidden={!mobileMenuOpen} inert={!mobileMenuOpen} aria-modal={mobileMenuOpen ? "true" : undefined} aria-label="Mobil menü">
          <button onClick={() => setMobileMenuOpen(false)} className="self-end rounded-lg p-2 hover:bg-secondary" aria-label="Mobil menüyü kapat"><X className="h-5 w-5" /></button>
          {nav.map((item) => {
            const active = pathname === item.to;
            return (
              <Link key={item.to} to={item.to} onClick={() => setMobileMenuOpen(false)} aria-current={active ? "page" : undefined} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                active ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
              }`}>
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
        </aside>

        <main id="main-content" className={`flex-1 min-w-0 overflow-x-hidden p-4 md:p-6 space-y-6 ${isMobile ? "pb-24" : ""}`} tabIndex={-1}>
          <p className="text-xs text-muted-foreground rounded-lg border border-border p-3">Çevrimiçi beta · Veriler gecikebilir. Analizler deneyseldir ve yatırım tavsiyesi değildir. Portföy ve takip kayıtları bu tarayıcıda saklanır.</p>
          {children}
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
                  className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg text-[10px] font-medium transition-colors min-w-[56px] ${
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

// Shared helpers
function seedRandom(seed: number) {
  return () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
}
export function genLine(seed: number, points = 40, trend: "up" | "down" | "flat" = "up") {
  const r = seedRandom(seed);
  const arr: number[] = []; let v = 50;
  for (let i = 0; i < points; i++) {
    const drift = trend === "up" ? 0.6 : trend === "down" ? -0.6 : 0;
    v += (r() - 0.5) * 6 + drift; arr.push(v);
  }
  return arr;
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
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold">{title}</h1>
        {subtitle && <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
