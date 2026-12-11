export function screenerPriceIssue(min: string, max: string) {
  const bounds = [min, max].filter((value) => value.trim()).map(Number);
  if (bounds.some((value) => !Number.isFinite(value) || value < 0)) {
    return "Fiyat sınırları sıfır veya pozitif bir sayı olmalı.";
  }
  return bounds.length === 2 && bounds[0] > bounds[1]
    ? "Minimum fiyat maksimum fiyattan büyük olamaz."
    : null;
}

export function matchesScreenerPrice(price: number, min: string, max: string) {
  return (!min.trim() || price >= Number(min)) && (!max.trim() || price <= Number(max));
}
