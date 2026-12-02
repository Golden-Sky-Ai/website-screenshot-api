// Unit tests for the SSRF guard, including a redirect to a private address (no real network needed for the redirect hop).
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { ipPrivate, parseInputUrl, installGuard, checkHostResolves, looksBlocked } from '../src/guard.js';

const priv = ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', '::', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:a9fe:a9fe'];
const pub = ['8.8.8.8', '93.184.216.34', '172.32.0.1', '2606:4700:4700::1111'];
for (const ip of priv) assert.equal(ipPrivate(ip), true, `${ip} should be private`);
for (const ip of pub) assert.equal(ipPrivate(ip), false, `${ip} should be public`);
for (const u of ['file:///etc/passwd', 'javascript:alert(1)', 'ftp://example.com', 'http://user:pw@example.com', 'https://www.youtube.com/x', 'https://m.facebook.com', 'https://chatgpt.com', 'https://www.google.com/search?q=a', 'https://www.bing.com/search?q=a', 'http://', '']) {
    assert.ok(parseInputUrl(u).error, `${u} should be refused`);
}
for (const u of ['https://example.com', 'example.com/path', 'https://docs.google.com/document/d/1/edit', 'https://drive.google.com/file/d/1/view', 'https://www.dropbox.com/s/x/y.pdf']) assert.ok(parseInputUrl(u).url, `${u} should be allowed`);
for (const h of ['127.0.0.1', '[::1]', 'localhost', 'foo.localhost', 'intranet', 'printer.local', '169.254.169.254', '0x7f.1', '2130706433', '127.0.0.1.nip.io']) {
    const url = new URL(`http://${h}/`);
    const r = await checkHostResolves(url.hostname);
    assert.ok(r, `${h} (as ${url.hostname}) should be refused`);
}
assert.ok(looksBlocked({ httpStatus: 403, title: 'Just a moment...', bodyText: 'Checking if the site connection is secure' }));
assert.ok(looksBlocked({ httpStatus: 200, title: 'Attention Required! | Cloudflare', bodyText: 'Please complete the security check to access' }));
assert.equal(looksBlocked({ httpStatus: 200, title: 'Pricing', bodyText: 'x'.repeat(2000) }), null);

// Redirect hop to a refused address must be aborted. (Public redirector; "example.org" plays the forbidden host.)
const b = await chromium.launch(); const p = await b.newPage();
const seen = [];
await installGuard(p, async (h) => { seen.push(h); return h === 'example.org' ? 'test: forbidden' : null; });
let blocked = false;
try { await p.goto('https://httpbin.org/redirect-to?url=https%3A%2F%2Fexample.org%2F', { timeout: 20000 }); } catch (e) { blocked = /ERR_BLOCKED_BY_CLIENT/.test(e.message); console.log(e.message.split('\n')[0]); }
assert.ok(blocked, 'redirect hop to a refused host must be blocked');
// And a normal redirect still works
const p2 = await b.newPage();
await installGuard(p2, async (h) => (h === 'example.org' ? 'test: forbidden' : null));
const ok = await p2.goto('https://httpbin.org/redirect-to?url=https%3A%2F%2Fexample.com%2F', { timeout: 20000 });
assert.equal(ok.status(), 200);
await b.close();
console.log('guard unit tests: all passed');
