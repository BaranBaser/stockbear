async function run() {
  const response = await fetch("https://query1.finance.yahoo.com/v8/finance/chart/SASA.IS?range=1mo&interval=1d");
  const data = await response.json();
  const quote = data.chart.result[0].indicators.quote[0];
  const ts = data.chart.result[0].timestamp;
  console.log(ts.map((t, i) => ({ 
    date: new Date(t * 1000).toISOString(), 
    close: quote.close[i] 
  })));
}
run();
