import type { ChartDrawing } from "./chart-pings";

type Segment = { x1: number; x2: number; y1: number; y2: number };
type Vertical = { x: number; low: number; high: number };
type Geometry = { lines: Segment[]; verticals: Vertical[] };
type Point = { x: number; price: number; kind: "cross" | "touch" };
export type DrawingIntersection = Point & { first: string; second: string; time: number };

const includes = (low: number, x: number, high: number) => low <= x && x <= high;
const priceAt = (line: Segment, x: number) =>
  line.y1 + (line.y2 - line.y1) * (x - line.x1) / (line.x2 - line.x1);

function geometry(
  drawing: ChartDrawing,
  position: (time: string) => number | undefined,
  last: number,
): Geometry {
  const [a, b] = drawing.anchors;
  if (drawing.tool === "horizontal") return {
    lines: [{ x1: 0, x2: last, y1: a.price, y2: a.price }], verticals: [],
  };
  const x = position(a.time);
  if (x === undefined) return { lines: [], verticals: [] };
  if (drawing.tool === "vertical") return {
    lines: [], verticals: [{ x, low: -Infinity, high: Infinity }],
  };
  if (!b) return { lines: [], verticals: [] };
  const other = position(b.time);
  if (other === undefined || other === x) return { lines: [], verticals: [] };
  const [left, right] = x < other ? [a, b] : [b, a];
  const x1 = Math.min(x, other);
  const x2 = Math.max(x, other);
  if (drawing.tool === "trend") return {
    lines: [{ x1, x2, y1: left.price, y2: right.price }], verticals: [],
  };
  const low = Math.min(a.price, b.price);
  const high = Math.max(a.price, b.price);
  return {
    lines: [{ x1, x2, y1: low, y2: low }, { x1, x2, y1: high, y2: high }],
    verticals: [{ x: x1, low, high }, { x: x2, low, high }],
  };
}

// Prices use the same logical bar coordinates as the rendered lines.
function lineIntersection(a: Segment, b: Segment): Point | undefined {
  const left = Math.max(a.x1, b.x1);
  const right = Math.min(a.x2, b.x2);
  if (right < left) return;
  const start = priceAt(a, left) - priceAt(b, left);
  const end = priceAt(a, right) - priceAt(b, right);
  if (left === right) {
    if (start === 0) return { x: left, price: priceAt(a, left), kind: "touch" };
    return;
  }
  if (start === 0 && end === 0) return; // Collinear overlap is not an isolated point.
  if (start === 0) return { x: left, price: priceAt(a, left), kind: "touch" };
  if (end === 0) return { x: right, price: priceAt(a, right), kind: "touch" };
  if (Math.sign(start) === Math.sign(end)) return;
  const x = left + (right - left) * start / (start - end);
  return { x, price: priceAt(a, x), kind: "cross" };
}

function verticalIntersection(vertical: Vertical, line: Segment): Point | undefined {
  const { x } = vertical;
  if (!includes(line.x1, x, line.x2)) return;
  const price = priceAt(line, x);
  if (!includes(vertical.low, price, vertical.high)) return;
  return { x, price, kind: x === line.x1 || x === line.x2 ||
    price === vertical.low || price === vertical.high ? "touch" : "cross" };
}

export function findDrawingIntersections(
  drawings: readonly ChartDrawing[],
  bars: readonly number[],
  resolveTime: (time: string) => number | undefined,
  intervalSeconds: number,
): DrawingIntersection[] {
  if (bars.length < 2) return [];
  const indices = new Map(bars.map((time, index) => [time, index]));
  const position = (date: string) => {
    const time = resolveTime(date);
    return time === undefined ? undefined : indices.get(time);
  };
  const shapes = drawings.map((drawing) => geometry(drawing, position, bars.length - 1));
  const results: DrawingIntersection[] = [];
  for (let i = 0; i < drawings.length; i++) {
    for (let j = i + 1; j < drawings.length; j++) {
      if (drawings[i].symbol !== drawings[j].symbol) continue;
      const a = shapes[i];
      const b = shapes[j];
      const unique = new Map<string, DrawingIntersection>();
      const add = (point: Point | undefined) => {
        if (!point) return;
        const nearest = Math.round(point.x);
        const exact = Math.abs(nearest - point.x) < 1e-10;
        const left = Math.floor(point.x);
        // No interpolation across an unobserved bar, overnight gap or weekend.
        if (!exact && bars[left + 1] - bars[left] !== intervalSeconds) return;
        const time = exact ? bars[nearest] : bars[left] + intervalSeconds * (point.x - left);
        const key = point.x.toFixed(9) + ":" + point.price.toPrecision(14);
        const existing = unique.get(key);
        if (!existing || point.kind === "cross") unique.set(key, {
          ...point, time, first: drawings[i].name, second: drawings[j].name,
        });
      };
      for (const x of a.lines) {
        for (const y of b.lines) add(lineIntersection(x, y));
        for (const y of b.verticals) add(verticalIntersection(y, x));
      }
      for (const x of a.verticals)
        for (const y of b.lines) add(verticalIntersection(x, y));
      results.push(...unique.values());
    }
  }
  return results.sort((a, b) => a.time - b.time);
}
