const modernColor = /(?:oklch|oklab|lab|lch|color)\([^()]+\)/gi;
const colorProperties = [
  "color", "background-color", "background-image", "border-top-color", "border-right-color",
  "border-bottom-color", "border-left-color", "text-decoration-color", "box-shadow", "text-shadow",
  "outline-color", "fill", "stroke",
];

/** html2canvas requires sRGB colors. Leave the live report's theme alone. */
export async function rasterizeReport(source: HTMLDivElement) {
  const { default: html2canvas } = await import("html2canvas");
  return html2canvas(source, {
    backgroundColor: "#0f172a",
    scale: 2,
    onclone: (document, root) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const view = document.defaultView;
      if (!context || !view) return;
      const converted = new Map<string, string>();
      function toRgb(color: string) {
        const known = converted.get(color);
        if (known) return known;
        context!.clearRect(0, 0, 1, 1);
        context!.fillStyle = color;
        context!.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = context!.getImageData(0, 0, 1, 1).data;
        const rgb = `rgba(${r}, ${g}, ${b}, ${a / 255})`;
        converted.set(color, rgb);
        return rgb;
      }
      for (const element of [root, ...root.querySelectorAll<HTMLElement | SVGElement>("*")]) {
        const style = view.getComputedStyle(element);
        for (const property of colorProperties) {
          const initial = style.getPropertyValue(property);
          const next = initial.replace(modernColor, toRgb);
          if (next !== initial) element.style.setProperty(property, next);
        }
      }
    },
  });
}
