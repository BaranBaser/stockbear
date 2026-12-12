type DecimalParts = { coefficient: bigint; scale: number };

function decimalParts(value: number | string): DecimalParts {
  if (typeof value === "number" && !Number.isFinite(value)) throw new Error("Ondalık değer sonlu olmalıdır.");
  const match = String(value).match(
    /^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i,
  );
  if (!match) throw new Error("Ondalık değer çözümlenemedi.");

  const fraction = match[3] ?? "";
  const exponent = Number(match[4] ?? 0);
  if (Math.abs(exponent) > 400 || String(value).length > 512)
    throw new Error("Ondalık değer desteklenen aralığın dışında.");
  let coefficient = BigInt(`${match[1]}${match[2]}${fraction}`);
  let scale = fraction.length - exponent;
  if (scale < 0) {
    coefficient *= 10n ** BigInt(-scale);
    scale = 0;
  }
  return { coefficient, scale };
}

function alignDecimals(left: number | string, right: number | string) {
  const a = decimalParts(left);
  const b = decimalParts(right);
  const scale = Math.max(a.scale, b.scale);
  return {
    scale,
    left: a.coefficient * 10n ** BigInt(scale - a.scale),
    right: b.coefficient * 10n ** BigInt(scale - b.scale),
  };
}

function decimalText(coefficient: bigint, scale: number): string {
  const negative = coefficient < 0n;
  const digits = (negative ? -coefficient : coefficient).toString().padStart(scale + 1, "0");
  const whole = scale ? digits.slice(0, -scale) : digits;
  const fraction = scale ? `.${digits.slice(-scale)}` : "";
  return `${negative ? "-" : ""}${whole}${fraction}`;
}

export function multiplyDecimal(left: number | string, right: number | string): number {
  const a = decimalParts(left);
  const b = decimalParts(right);
  return Number(decimalText(a.coefficient * b.coefficient, a.scale + b.scale));
}

export function multiplyDecimalText(left: number | string, right: number | string): string {
  const a = decimalParts(left);
  const b = decimalParts(right);
  return decimalText(a.coefficient * b.coefficient, a.scale + b.scale);
}

export function subtractDecimalText(left: number | string, right: number | string): string {
  const aligned = alignDecimals(left, right);
  return decimalText(aligned.left - aligned.right, aligned.scale);
}

export function sumDecimals(values: readonly (number | string)[]): number {
  if (!values.length) return 0;
  const parts = values.map(decimalParts);
  const scale = Math.max(...parts.map((part) => part.scale));
  const total = parts.reduce(
    (sum, part) => sum + part.coefficient * 10n ** BigInt(scale - part.scale),
    0n,
  );
  return Number(decimalText(total, scale));
}

export function sumDecimalTexts(values: readonly (number | string)[]): string {
  if (!values.length) return "0";
  const parts = values.map(decimalParts);
  const scale = Math.max(...parts.map((part) => part.scale));
  const total = parts.reduce(
    (sum, part) => sum + part.coefficient * 10n ** BigInt(scale - part.scale),
    0n,
  );
  return decimalText(total, scale);
}

/** Weighted average with a documented, half-away-from-zero stored precision. */
export function weightedAverageText(
  valueA: number | string,
  weightA: number | string,
  valueB: number | string,
  weightB: number | string,
  places = 8,
): string {
  if (!Number.isInteger(places) || places < 0 || places > 12)
    throw new Error("Ortalama basamak sayısı desteklenmiyor.");
  const a = decimalParts(valueA);
  const b = decimalParts(valueB);
  const wa = decimalParts(weightA);
  const wb = decimalParts(weightB);
  const scale = Math.max(a.scale + wa.scale, b.scale + wb.scale);
  const numerator =
    a.coefficient * wa.coefficient * 10n ** BigInt(scale - a.scale - wa.scale) +
    b.coefficient * wb.coefficient * 10n ** BigInt(scale - b.scale - wb.scale);
  const weightScale = Math.max(wa.scale, wb.scale);
  const totalWeight =
    wa.coefficient * 10n ** BigInt(weightScale - wa.scale) +
    wb.coefficient * 10n ** BigInt(weightScale - wb.scale);
  if (totalWeight <= 0n) throw new Error("Ortalama ağırlığı pozitif olmalıdır.");
  const scaledNumerator = numerator * 10n ** BigInt(weightScale + places);
  const denominator = 10n ** BigInt(scale) * totalWeight;
  let rounded = scaledNumerator / denominator;
  if ((scaledNumerator % denominator) * 2n >= denominator) rounded += 1n;
  return decimalText(rounded, places);
}

export function formatDecimalFixed(value: number | string, places: number): string {
  if (!Number.isInteger(places) || places < 0 || places > 12)
    throw new Error("Ondalık basamak sayısı desteklenmiyor.");
  const { coefficient, scale } = decimalParts(value);
  const negative = coefficient < 0n;
  const absolute = negative ? -coefficient : coefficient;
  let rounded: bigint;
  if (scale <= places) rounded = absolute * 10n ** BigInt(places - scale);
  else {
    const divisor = 10n ** BigInt(scale - places);
    rounded = absolute / divisor;
    if ((absolute % divisor) * 2n >= divisor) rounded += 1n;
  }
  const signed = negative ? -rounded : rounded;
  const text = decimalText(signed, places);
  return text;
}

export function formatPercentChangeFixed(
  start: number | string,
  end: number | string,
  places = 2,
): string | null {
  if (!Number.isInteger(places) || places < 0 || places > 12)
    throw new Error("Ondalık basamak sayısı desteklenmiyor.");
  const { left, right } = alignDecimals(start, end);
  if (left <= 0n) return null;
  const numerator = (right - left) * 100n * 10n ** BigInt(places);
  const negative = numerator < 0n;
  const absolute = negative ? -numerator : numerator;
  let rounded = absolute / left;
  if ((absolute % left) * 2n >= left) rounded += 1n;
  return decimalText(negative ? -rounded : rounded, places);
}

export function compareDecimal(left: number | string, right: number | string): number {
  const { left: a, right: b } = alignDecimals(left, right);
  return a < b ? -1 : a > b ? 1 : 0;
}

export function comparePercentChange(start: number | string, end: number | string, bound: number | string) {
  const { left, right } = alignDecimals(start, end);
  if (left <= 0n) throw new Error("Getiri başlangıç değeri pozitif olmalıdır.");
  const { coefficient, scale } = decimalParts(bound);
  const difference = (right - left) * 100n * 10n ** BigInt(scale) - left * coefficient;
  return difference < 0n ? -1 : difference > 0n ? 1 : 0;
}

export function comparePriceReturns(
  startA: number | string, endA: number | string, startB: number | string, endB: number | string,
) {
  const a = alignDecimals(startA, endA);
  const b = alignDecimals(startB, endB);
  if (a.left <= 0n || b.left <= 0n) throw new Error("Getiri başlangıç değeri pozitif olmalıdır.");
  const difference = a.right * b.left - b.right * a.left;
  return difference < 0n ? -1 : difference > 0n ? 1 : 0;
}

export function subtractDecimal(left: number | string, right: number | string): number {
  const aligned = alignDecimals(left, right);
  return Number((aligned.left - aligned.right).toString() + "e-" + aligned.scale);
}

/** Returns a ratio rounded half away from zero to the requested decimal places. */
export function percentChange(
  start: number | string,
  end: number | string,
  places = 8,
): number | null {
  if (!Number.isInteger(places) || places < 0 || places > 12) return null;
  const aligned = alignDecimals(start, end);
  if (aligned.left <= 0n) return null;

  const numerator = (aligned.right - aligned.left) * 100n * 10n ** BigInt(places);
  const negative = numerator < 0n;
  const absolute = negative ? -numerator : numerator;
  let rounded = absolute / aligned.left;
  if ((absolute % aligned.left) * 2n >= aligned.left) rounded += 1n;
  return Number(negative ? -rounded : rounded) / 10 ** places;
}

export function formatShareVolume(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value) || value < 0)
    return "—";
  if (value < 1_000_000)
    return `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 0 }).format(value)} lot`;

  const tenths = BigInt(Math.floor(value / 100_000 + 0.5));
  const wholeMillions = tenths / 10n;
  const remainder = tenths % 10n;
  const amount = remainder === 0n ? `${wholeMillions}` : `${wholeMillions},${remainder}`;
  return `${amount} milyon`;
}
