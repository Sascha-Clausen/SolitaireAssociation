import { readFileSync } from 'node:fs';

const summary = JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8'));
const layers = {
  domain: 'src/domain/',
  application: 'src/application/',
  infrastructure: 'src/infrastructure/',
  presentation: 'src/presentation/',
};

for (const [name, prefix] of Object.entries(layers)) {
  const totals = {
    statements: [0, 0],
    branches: [0, 0],
    functions: [0, 0],
    lines: [0, 0],
  };

  for (const [file, data] of Object.entries(summary)) {
    if (file === 'total' || !file.replace(/\\/g, '/').includes(`/${prefix}`)) {
      continue;
    }
    for (const key of Object.keys(totals)) {
      totals[key][0] += data[key].covered;
      totals[key][1] += data[key].total;
    }
  }

  const pct = (key) => (totals[key][1] === 0 ? 100 : (totals[key][0] / totals[key][1]) * 100);
  console.log(
    name,
    Object.fromEntries(Object.keys(totals).map((key) => [key, Number(pct(key).toFixed(1))])),
  );
}
