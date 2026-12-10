type DecimalParts = { coefficient: bigint; scale: number };

function decimalParts(value: number): DecimalParts {
  if (!Number.isFinite(value)) throw new Error("Ondalık değer sonlu olmalıdır.");
  const match = String(value).match(
    /^([+-]?)(\d+)(?:\.(\d*))?(?:e([+-]?\d+))?$/i,
  );
  if (!match) throw new Error("Ondalık değer çözümlenemedi.");

  const fraction = match[3] ?? "";
  const exponent = Number(match[4] ?? 0);
  let coefficient = BigInt(`${match[1]}${match[2]}${fraction}`);
  let scale = fraction.length - exponent;
  if (scale < 0) {
    coefficient *= 10n ** BigInt(-scale);
    scale = 0;
  }
  return { coefficient, scale };
}

function alignDecimals(left: number, right: number) {
  const a = decimalParts(left);
  const b = decimalParts(right);
  const scale = Math.max(a.scale, b.scale);
  return {
    scale,
    left: a.coefficient * 10n ** BigInt(scale - a.scale),
    right: b.coefficient * 10n ** BigInt(scale - b.scale),
  };
}

export function subtractDecimal(left: number, right: number): number {
  const aligned = alignDecimals(left, right);
  return Number(aligned.left - aligned.right) / 10 ** aligned.scale;
}

/** Returns a ratio rounded half away from zero to the requested decimal places. */
export function percentChange(
  start: number,
  end: number,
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
