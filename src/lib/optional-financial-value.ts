/** Missing values trail all reported values in both sort directions. */
export function compareOptionalNumber(a: number | null, b: number | null, ascending: boolean) {
  if (a === null) return b === null ? 0 : 1;
  if (b === null) return -1;
  return ascending ? a - b : b - a;
}

export function formatOptionalNumber(value: number | null, format: (n: number) => string) {
  return value === null ? "—" : format(value);
}
