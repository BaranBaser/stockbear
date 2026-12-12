// html2canvas does not parse the modern colors used by Tailwind. Normalize
// the cloned export tree through the browser's own sRGB canvas conversion.
export function normalizeReportColors(document: Document, report: HTMLElement) {
  const view = document.defaultView;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!view || !context) throw new Error("Rapor renkleri dönüştürülemedi.");

  const colors = new Map<string, string>();
  const convert = (color: string) => {
    const known = colors.get(color);
    if (known) return known;
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [red, green, blue, alpha] = context.getImageData(0, 0, 1, 1).data;
    const value = "rgba(" + [red, green, blue, alpha / 255].join(",") + ")";
    colors.set(color, value);
    return value;
  };

  const properties = [
    "color", "background-color", "background-image", "border-top-color", "border-right-color",
    "border-bottom-color", "border-left-color", "text-decoration-color", "outline-color",
    "box-shadow", "text-shadow", "fill", "stroke",
  ];
  for (const element of [document.documentElement, document.body, report,
    ...report.querySelectorAll<HTMLElement | SVGElement>("*")]) {
    const computed = view.getComputedStyle(element);
    for (const property of properties) {
      const current = computed.getPropertyValue(property);
      const converted = current.replace(/\b(?:oklab|oklch|lab|lch|color)\([^()]+\)/gi, convert);
      if (current !== converted) element.style.setProperty(property, converted);
    }
  }
}
