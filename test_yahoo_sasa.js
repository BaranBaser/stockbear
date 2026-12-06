import yf from 'yahoo-finance2';
async function run() {
  const result = await yf.chart('SASA.IS', { period1: '2026-06-25', interval: '1d' });
  console.log(result.quotes.map(q => ({ date: q.date, close: q.close })));
}
run();
