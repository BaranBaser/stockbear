import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { SessionOutcome } from "@/components/SessionOutcome";

it.each([
  ["AL", 1, "101", "Sinyalle aynı yön"],
  ["SAT", 1, "101", "Sinyalin tersi yön"],
  ["SAT", -1, "99", "Sinyalle aynı yön"],
  ["AL", 0, "100", "Yön oluşmadı"],
  ["BEKLE", 1, "101", "Yön sinyali yok"],
] as const)("shows the observed outcome for %s with direction %i", (decision, direction, targetClose, label) => {
  const markup = renderToStaticMarkup(<SessionOutcome decision={decision} direction={direction} originClose="100" targetClose={targetClose} />);
  expect(markup).toContain(label);
  expect(markup).toContain(`%${direction},00000000`);
});

it("does not score a signal without the next session close", () => {
  expect(renderToStaticMarkup(<SessionOutcome decision="AL" originClose="100" />)).toContain("Gerçekleşen sonuç yok");
});
