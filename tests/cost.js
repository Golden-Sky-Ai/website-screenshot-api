// Cost per screenshot from tests/results.json.
// Apify: compute units = memory GB x hours, $0.20/CU on the Free plan (worst case).
// Apify covers the first 5 s of every run (the start event pays for them), so those seconds are not counted.
// Usage: node tests/cost.js [priceUsd] [cloudSlowdownVsThisMac]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const res = JSON.parse(fs.readFileSync(path.join(here, 'results.json'), 'utf8'));
const CU_USD = 0.2;
const price = Number(process.argv[2] ?? 0.0009);
const slow = Number(process.argv[3] ?? 1);
const good = res.filter((r) => r.successes > 0);
const peak = Math.max(...res.map((r) => r.peakRssMb));
const memGb = peak <= 1500 ? 2 : 4; // smallest size that fits the measured peak with headroom

function line(label, rows) {
    const shots = rows.reduce((a, r) => a + r.successes, 0);
    const wall = rows.reduce((a, r) => a + r.seconds, 0);
    const billableSecs = rows.reduce((a, r) => a + Math.max(0, r.seconds * slow - 5), 0);
    const c = (memGb * (billableSecs / 3600) * CU_USD) / shots;
    console.log(`${label}: ${rows.length} runs, ${shots} shots, ${wall.toFixed(0)} s wall (this Mac) -> $${c.toFixed(6)} per shot; break-even price (cost/0.8) $${(c / 0.8).toFixed(6)}; price is ${(price / c).toFixed(1)}x cost`);
}
console.log(`peak memory (node + Chromium tree) ${peak} MB -> run at ${memGb} GB; cloud slowdown x${slow}; price tested $${price}`);
line('runs with 1-2 shots', good.filter((r) => r.successes <= 2));
line('every run that had data', good);
line('batch run (case 20, 18 shots)', good.filter((r) => r.id === 20));
