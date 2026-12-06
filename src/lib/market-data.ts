// Symbol/name/sector metadata only. Live prices must come from market-feed.
import { findShare } from "./catalog";

export type Stock = { symbol: string; name: string; sector: string };

export const SECTOR_MAP: Record<string, string> = {
  // Bankacılık (10)
  AKBNK: "Bankacılık",
  GARAN: "Bankacılık",
  YKBNK: "Bankacılık",
  HALKB: "Bankacılık",
  VAKBN: "Bankacılık",
  ISCTR: "Bankacılık",
  TSKB: "Bankacılık",
  QNBFB: "Bankacılık",
  SKBNK: "Bankacılık",
  ALBRK: "Bankacılık",
  // Holding (6)
  SAHOL: "Holding",
  KCHOL: "Holding",
  DOHOL: "Holding",
  EUREN: "Holding",
  BRYAT: "Holding",
  GSRAY: "Holding",
  // Enerji (9)
  TUPRS: "Enerji",
  PETKM: "Enerji",
  ODAS: "Enerji",
  AYDEM: "Enerji",
  AKSEN: "Enerji",
  ENJSA: "Enerji",
  ENERY: "Enerji",
  CWENE: "Enerji",
  EUPWR: "Enerji",
  ASTOR: "Enerji",
  // Metal (2)
  EREGL: "Metal",
  KRDMD: "Metal",
  // Sanayi (7)
  SISE: "Sanayi",
  ARCLK: "Sanayi",
  ECILC: "Sanayi",
  SAFKR: "Sanayi",
  BRSAN: "Sanayi",
  CIMSA: "Sanayi",
  CVKMD: "Sanayi",
  // Otomotiv (4)
  FROTO: "Otomotiv",
  TOASO: "Otomotiv",
  TTRAK: "Otomotiv",
  DOAS: "Otomotiv",
  // İletişim (2)
  TCELL: "İletişim",
  TTKOM: "İletişim",
  // Savunma (1)
  ASELS: "Savunma",
  // Madencilik (3)
  KOZAA: "Madencilik",
  KOZAL: "Madencilik",
  IHEVA: "Madencilik",
  // Kimya (5)
  SASA: "Kimya",
  BRISA: "Kimya",
  KONTR: "Kimya",
  HEKTS: "Kimya",
  AKSA: "Kimya",
  // Perakende (3)
  BIMAS: "Perakende",
  MGROS: "Perakende",
  SOKM: "Perakende",
  // GYO (4)
  EKGYO: "GYO",
  GLYHO: "GYO",
  DAPGM: "GYO",
  PSGYO: "GYO",
  // İnşaat (3)
  ISMEN: "İnşaat",
  ENKAI: "İnşaat",
  ALARK: "İnşaat",
  // Tekstil (3)
  KONKA: "Tekstil",
  MAVI: "Tekstil",
  CANTE: "Tekstil",
  // Lojistik (1)
  TGSAS: "Lojistik",
  // İçecek (3)
  AEFES: "İçecek",
  CCOLA: "İçecek",
  BTCIM: "İçecek",
  // Teknoloji (3)
  VESTL: "Teknoloji",
  EKOS: "Teknoloji",
  FONET: "Teknoloji",
  // Sigorta (2)
  ANSGR: "Sigorta",
  TURSG: "Sigorta",
  // Spor (1)
  FENER: "Spor",
  // Finans (2)
  DSTKF: "Finans",
  EFOR: "Finans",
  // Diğer (20+)
  BALSU: "Holding",
  BERA: "Holding",
  BSOKE: "Sanayi",
  ESEN: "Holding",
  GENIL: "Holding",
  GESAN: "Sanayi",
  GLRMK: "Kimya",
  GRSEL: "Sanayi",
  GRTHO: "Holding",
  IEYHO: "İçecek",
  IZENR: "Enerji",
  KLRHO: "Holding",
  KTLEV: "Teknoloji",
  KUYAS: "Madencilik",
  MAGEN: "Madencilik",
  MIATK: "Enerji",
  MPARK: "Holding",
  OBAMS: "Holding",
  ODINE: "Teknoloji",
  OTKAR: "Otomotiv",
  OYAKC: "Enerji",
  PAHOL: "Holding",
  PASEU: "Holding",
  PATEK: "Sanayi",
  QUAGR: "Holding",
  RALYH: "Holding",
  REEDR: "Enerji",
  SMRTG: "Holding",
  TABGD: "Holding",
  TRENJ: "Enerji",
  TRMET: "Sanayi",
  ALTNY: "Holding",
};

export const stocks: Stock[] = [
  {
    symbol: "AKBNK",
    name: "Akbank",
    sector: "Bankacılık",
  },
  {
    symbol: "GARAN",
    name: "Garanti Bankası",
    sector: "Bankacılık",
  },
  {
    symbol: "YKBNK",
    name: "Yapı Kredi Bankası",
    sector: "Bankacılık",
  },
  {
    symbol: "HALKB",
    name: "Halkbank",
    sector: "Bankacılık",
  },
  {
    symbol: "VAKBN",
    name: "Vakıfbank",
    sector: "Bankacılık",
  },
  {
    symbol: "ISCTR",
    name: "İş Bankası",
    sector: "Bankacılık",
  },
  {
    symbol: "TSKB",
    name: "Türkiye Sınai Kalkınma Bankası A.Ş.",
    sector: "Bankacılık",
  },
  {
    symbol: "SKBNK",
    name: "Şekerbank",
    sector: "Bankacılık",
  },
  {
    symbol: "THYAO",
    name: "Türk Hava Yolları",
    sector: "Havacılık",
  },
  {
    symbol: "PGSUS",
    name: "Pegasus Havayolları",
    sector: "Havacılık",
  },
  {
    symbol: "TAVHL",
    name: "TAV Havalimanları",
    sector: "Havacılık",
  },
  {
    symbol: "TUPRS",
    name: "Tüpraş",
    sector: "Enerji",
  },
  {
    symbol: "PETKM",
    name: "Petkim",
    sector: "Enerji",
  },
  {
    symbol: "ODAS",
    name: "Odaş Elektrik",
    sector: "Enerji",
  },
  {
    symbol: "AKSEN",
    name: "Aksa Enerji",
    sector: "Enerji",
  },
  {
    symbol: "ENJSA",
    name: "Enerjisa Enerji",
    sector: "Enerji",
  },
  {
    symbol: "ENERY",
    name: "Enerjisa Üretim",
    sector: "Enerji",
  },
  {
    symbol: "CWENE",
    name: "CW Enerji",
    sector: "Enerji",
  },
  {
    symbol: "EUPWR",
    name: "Europower Enerji",
    sector: "Enerji",
  },
  {
    symbol: "ASTOR",
    name: "Astor Enerji",
    sector: "Enerji",
  },
  {
    symbol: "SAHOL",
    name: "Sabancı Holding",
    sector: "Holding",
  },
  {
    symbol: "KCHOL",
    name: "Koç Holding",
    sector: "Holding",
  },
  {
    symbol: "DOHOL",
    name: "Doğan Holding",
    sector: "Holding",
  },
  {
    symbol: "BRYAT",
    name: "Borusan Holding",
    sector: "Holding",
  },
  {
    symbol: "EREGL",
    name: "Ereğli Demir Çelik",
    sector: "Metal",
  },
  {
    symbol: "KRDMD",
    name: "Kardemir",
    sector: "Metal",
  },
  {
    symbol: "SISE",
    name: "Şişecam",
    sector: "Sanayi",
  },
  {
    symbol: "ARCLK",
    name: "Arçelik",
    sector: "Sanayi",
  },
  {
    symbol: "ECILC",
    name: "Eczacıbaşı İlaç",
    sector: "Sanayi",
  },
  {
    symbol: "BRSAN",
    name: "Borusan Mannesmann",
    sector: "Sanayi",
  },
  {
    symbol: "CIMSA",
    name: "Çimsa Çimento",
    sector: "Sanayi",
  },
  {
    symbol: "FROTO",
    name: "Ford Otosan",
    sector: "Otomotiv",
  },
  {
    symbol: "TOASO",
    name: "Tofaş Otomobil",
    sector: "Otomotiv",
  },
  {
    symbol: "DOAS",
    name: "Doğuş Otomotiv",
    sector: "Otomotiv",
  },
  {
    symbol: "ASELS",
    name: "Aselsan",
    sector: "Savunma",
  },
  {
    symbol: "TCELL",
    name: "Turkcell",
    sector: "İletişim",
  },
  {
    symbol: "TTKOM",
    name: "Türk Telekom",
    sector: "İletişim",
  },
  {
    symbol: "KOZAA",
    name: "KOZAA",
    sector: "Madencilik",
  },
  {
    symbol: "SASA",
    name: "Sasa Polyester",
    sector: "Kimya",
  },
  {
    symbol: "HEKTS",
    name: "Hektaş",
    sector: "Kimya",
  },
  {
    symbol: "BIMAS",
    name: "BİM Mağazalar",
    sector: "Perakende",
  },
  {
    symbol: "MGROS",
    name: "Migros",
    sector: "Perakende",
  },
  {
    symbol: "SOKM",
    name: "ŞOK Marketler",
    sector: "Perakende",
  },
  {
    symbol: "EKGYO",
    name: "Emlak Konut GYO",
    sector: "GYO",
  },
  {
    symbol: "ISMEN",
    name: "İş GMYO",
    sector: "İnşaat",
  },
  {
    symbol: "ENKAI",
    name: "Enka İnşaat",
    sector: "İnşaat",
  },
  {
    symbol: "AEFES",
    name: "Anadolu Efes",
    sector: "İçecek",
  },
  {
    symbol: "VESTL",
    name: "Vestel Elektronik",
    sector: "Teknoloji",
  },
  {
    symbol: "TKFEN",
    name: "Tekfen Holding",
    sector: "İnşaat",
  },
  {
    symbol: "OTKAR",
    name: "Otokar",
    sector: "Otomotiv",
  },
  {
    symbol: "OYAKC",
    name: "OYAK Çimento",
    sector: "Sanayi",
  },
  {
    symbol: "GLRMK",
    name: "Galata Kozmetik",
    sector: "Kimya",
  },
  {
    symbol: "GRTHO",
    name: "Gürtho Holding",
    sector: "Holding",
  },
  {
    symbol: "MAVI",
    name: "Mavi Giyim",
    sector: "Tekstil",
  },
  {
    symbol: "MPARK",
    name: "MLP Sağlık",
    sector: "Sağlık",
  },
  {
    symbol: "TTRAK",
    name: "Tümosan",
    sector: "Otomotiv",
  },
  {
    symbol: "ULKER",
    name: "Ülker Bisküvi",
    sector: "Gıda",
  },
  {
    symbol: "CCOLA",
    name: "Coca-Cola İçecek",
    sector: "İçecek",
  },
  {
    symbol: "TURSG",
    name: "Türkiye Sigorta",
    sector: "Sigorta",
  },
  {
    symbol: "GESAN",
    name: "Gediz Elektrik",
    sector: "Enerji",
  },
  {
    symbol: "ANSGR",
    name: "Anadolu Anonim Sigorta",
    sector: "Sigorta",
  },
  {
    symbol: "KUYAS",
    name: "Kuyaş Enerji",
    sector: "Enerji",
  },
  {
    symbol: "IZENR",
    name: "İzenerji",
    sector: "Enerji",
  },
  {
    symbol: "TRMET",
    name: "TR Anadolu Metal Madencilik İşletmeleri A.Ş.",
    sector: "Sanayi",
  },
];

export function findStock(symbol: string): Stock | undefined {
  const known = stocks.find((stock) => stock.symbol === symbol.toUpperCase());
  const share = findShare(symbol);
  if (!share) return known;
  return { symbol: share.symbol, name: share.name === share.symbol ? (known?.name ?? share.name) : share.name, sector: known?.sector ?? SECTOR_MAP[share.symbol] ?? "Diğer" };
}
