import type {
  IPrimitivePaneRenderer,
  ISeriesPrimitive,
  SeriesAttachedParameter,
  UTCTimestamp,
} from "lightweight-charts";
import type { ChartDrawing, DrawingAnchor } from "./chart-pings";

export function createDrawingLayer(resolveTime: (time: string) => UTCTimestamp | undefined) {
  let target: SeriesAttachedParameter | undefined;
  let drawings: readonly ChartDrawing[] = [];

  const draw: IPrimitivePaneRenderer["draw"] = (canvas) => {
    if (!target || !drawings.length) return;
    const { chart, series } = target;
    const project = (anchor: DrawingAnchor) => {
      const time = resolveTime(anchor.time);
      return {
        x: time === undefined ? null : chart.timeScale().timeToCoordinate(time),
        y: series.priceToCoordinate(anchor.price),
      };
    };

    canvas.useMediaCoordinateSpace(({ context, mediaSize }) => {
      context.save();
      context.lineWidth = 2;
      for (const { anchors, color, tool } of drawings) {
        const a = project(anchors[0]);
        context.strokeStyle = color;
        context.beginPath();
        if (tool === "horizontal" && a.y !== null) {
          context.moveTo(0, a.y);
          context.lineTo(mediaSize.width, a.y);
        } else if (tool === "vertical" && a.x !== null) {
          context.moveTo(a.x, 0);
          context.lineTo(a.x, mediaSize.height);
        } else if (anchors[1] && a.x !== null && a.y !== null) {
          const b = project(anchors[1]);
          if (b.x === null || b.y === null) continue;
          if (tool === "rectangle") {
            context.fillStyle = color + "24";
            context.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
            context.rect(a.x, a.y, b.x - a.x, b.y - a.y);
          } else {
            context.moveTo(a.x, a.y);
            context.lineTo(b.x, b.y);
          }
        }
        context.stroke();
      }
      context.restore();
    });
  };
  const views = [{ renderer: () => ({ draw }) }];
  const primitive: ISeriesPrimitive = {
    attached: (value) => { target = value; },
    detached: () => { target = undefined; },
    paneViews: () => views,
  };
  return {
    primitive,
    setDrawings(next: readonly ChartDrawing[]) {
      drawings = next;
      target?.requestUpdate();
    },
  };
}
