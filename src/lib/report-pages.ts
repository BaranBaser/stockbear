/** Split a report raster at section boundaries when a whole section fits. */
export function reportPageSlices(height: number, maxRows: number, sectionEnds: readonly number[]) {
  const slices: { top: number; rows: number }[] = [];
  for (let top = 0; top < height;) {
    const limit = Math.min(top + maxRows, height);
    let boundary: number | undefined;
    if (limit < height) {
      for (const end of sectionEnds) {
        if (end > top && end <= limit && (boundary === undefined || end > boundary)) boundary = end;
      }
    }
    const end = boundary ?? limit;
    slices.push({ top, rows: end - top });
    top = end;
  }
  return slices;
}
