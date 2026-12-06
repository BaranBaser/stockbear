import { fetchStockHistory } from "./src/lib/ai.functions";

async function main() {
  const result = await fetchStockHistory({ data: { symbol: "SASA", range: "1mo" } });
  console.log(result.map((r: any) => r.close));
}
main();
