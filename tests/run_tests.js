// Local test runner: one fresh Actor run per case (own storage dir), samples peak memory of the process tree,
// checks each result row against its expected status, writes tests/results.json.
// Usage: node tests/run_tests.js [id ...]
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cases = JSON.parse(fs.readFileSync(path.join(here, 'inputs.json'), 'utf8'));
const only = process.argv.slice(2).map(Number);

function treeRssMb(rootPid) {
    const out = execFileSync('ps', ['-A', '-o', 'pid=,ppid=,rss=']).toString().trim().split('\n').map((l) => l.trim().split(/\s+/).map(Number));
    const kids = new Map(); const rss = new Map();
    for (const [pid, ppid, r] of out) { rss.set(pid, r); if (!kids.has(ppid)) kids.set(ppid, []); kids.get(ppid).push(pid); }
    let total = 0; const stack = [rootPid];
    while (stack.length) { const p = stack.pop(); total += rss.get(p) ?? 0; stack.push(...(kids.get(p) ?? [])); }
    return total / 1024;
}

async function runCase(c) {
    const dir = path.join(here, 'runs', String(c.id));
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(path.join(dir, 'key_value_stores', 'default'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'key_value_stores', 'default', 'INPUT.json'), JSON.stringify(c.input));
    const t0 = Date.now(); let peak = 0;
    const child = spawn('node', ['src/main.js'], { cwd: root, env: { ...process.env, APIFY_LOCAL_STORAGE_DIR: dir, CRAWLEE_STORAGE_DIR: dir, APIFY_LOG_LEVEL: 'WARNING' }, stdio: ['ignore', 'pipe', 'pipe'] });
    let log = ''; child.stdout.on('data', (d) => { log += d; }); child.stderr.on('data', (d) => { log += d; });
    const timer = setInterval(() => { try { peak = Math.max(peak, treeRssMb(child.pid)); } catch { /* ignore */ } }, 400);
    const exitCode = await new Promise((res) => child.on('close', res));
    clearInterval(timer);
    const seconds = (Date.now() - t0) / 1000;
    const dsDir = path.join(dir, 'datasets', 'default');
    const rows = fs.existsSync(dsDir) ? fs.readdirSync(dsDir).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dsDir, f), 'utf8'))) : [];
    const summaryFile = path.join(dir, 'key_value_stores', 'default', 'RUN_SUMMARY.json');
    const summary = fs.existsSync(summaryFile) ? JSON.parse(fs.readFileSync(summaryFile, 'utf8')) : null;
    const problems = [];
    for (const e of c.expect ?? []) {
        const matches = rows.filter((r) => r.url === e.url && (!e.viewport || r.viewport === e.viewport));
        if (!matches.length) { problems.push(`no row for ${e.url}`); continue; }
        for (const r of matches) {
            if (e.status && r.status !== e.status) problems.push(`${e.url} [${r.viewport}]: expected ${e.status}, got ${r.status} (${r.message})`);
            if (e.statusIn && !e.statusIn.includes(r.status)) problems.push(`${e.url} [${r.viewport}]: expected one of ${e.statusIn}, got ${r.status} (${r.message})`);
            if (e.mustNotSucceed && r.status === 'success') problems.push(`${e.url}: SSRF guard failed, it succeeded`);
            if (r.status === 'success') {
                if (e.width && r.width !== e.width) problems.push(`${e.url}: width ${r.width} != ${e.width}`);
                if (e.height && r.height !== e.height) problems.push(`${e.url}: height ${r.height} != ${e.height}`);
                if (e.minHeight && r.height < e.minHeight) problems.push(`${e.url}: height ${r.height} < ${e.minHeight}`);
                if (e.maxHeight && r.height > e.maxHeight) problems.push(`${e.url}: height ${r.height} > ${e.maxHeight}`);
                if (e.minBytes && r.bytes < e.minBytes) problems.push(`${e.url}: bytes ${r.bytes} < ${e.minBytes}`);
            }
        }
    }
    // Rules that hold for every row of every case
    for (const r of rows) {
        if (r.status === 'success') {
            if (!r.charged) problems.push(`${r.url}: success but not charged`);
            const f = path.join(dir, 'key_value_stores', 'default', r.imageUrl?.split('/').pop() ?? 'x');
            if (!fs.existsSync(f)) problems.push(`${r.url}: image file missing`);
        } else if (r.charged) problems.push(`${r.url}: ${r.status} row was charged`);
        if (r.status !== 'success' && !r.message) problems.push(`${r.url}: ${r.status} without a message`);
    }
    const successes = rows.filter((r) => r.status === 'success').length;
    if (successes === 0 && exitCode === 0) problems.push('no data but the run exited with success');
    if (successes > 0 && exitCode !== 0) problems.push(`has data but exit code ${exitCode}`);
    if (c.expectCounts) {
        if (c.expectCounts.rows && rows.length !== c.expectCounts.rows) problems.push(`rows ${rows.length} != ${c.expectCounts.rows}`);
        if (c.expectCounts.maxSuccess && successes > c.expectCounts.maxSuccess) problems.push(`successes ${successes} > cap ${c.expectCounts.maxSuccess}`);
        if (c.expectCounts.minSuccess && successes < c.expectCounts.minSuccess) problems.push(`successes ${successes} < ${c.expectCounts.minSuccess}`);
    }
    return { id: c.id, name: c.name, pass: problems.length === 0, problems, exitCode, seconds, peakRssMb: +peak.toFixed(0), rows: rows.length, successes, charged: rows.filter((r) => r.charged).length,
        statuses: Object.fromEntries([...new Set(rows.map((r) => r.status))].map((s) => [s, rows.filter((r) => r.status === s).length])), avgSecondsPerShot: summary?.avgSecondsPerShot ?? null,
        successBytes: rows.filter((r) => r.status === 'success').map((r) => r.bytes), tail: problems.length ? log.split('\n').slice(-6).join('\n') : undefined };
}

const results = [];
for (const c of cases) {
    if (only.length && !only.includes(c.id)) continue;
    const r = await runCase(c);
    results.push(r);
    console.log(`${r.pass ? 'PASS' : 'FAIL'} #${r.id} ${r.name} | ${r.seconds.toFixed(1)}s peak ${r.peakRssMb}MB rows ${r.rows} ok ${r.successes} ${JSON.stringify(r.statuses)}`);
    for (const p of r.problems) console.log(`     - ${p}`);
}
fs.writeFileSync(path.join(here, 'results.json'), JSON.stringify(results, null, 2));
const pass = results.filter((r) => r.pass).length;
console.log(`\n${pass}/${results.length} cases passed (${((pass / results.length) * 100).toFixed(0)}%)`);
process.exit(pass === results.length ? 0 : 1);
