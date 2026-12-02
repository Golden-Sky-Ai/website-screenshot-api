// Website Screenshot API. Playwright through Crawlee, Apify SDK v3.
// Charges one `screenshot` event per successful capture only. Never calls a paid API or LLM.
import crypto from 'node:crypto';
import { Actor, log } from 'apify';
import { PlaywrightCrawler } from 'crawlee';
import { checkHostResolves, installGuard, looksBlocked, parseInputUrl } from './guard.js';
import { dismissCookieBanners } from './cookies.js';
import { imageSize } from './imagesize.js';

export const VIEWPORTS = {
    desktop: { width: 1920, height: 1080, isMobile: false, hasTouch: false },
    laptop: { width: 1366, height: 768, isMobile: false, hasTouch: false },
    tablet: { width: 820, height: 1180, isMobile: true, hasTouch: true },
    mobile: { width: 390, height: 844, isMobile: true, hasTouch: true },
};
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const TABLET_UA = 'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const MAX_FULLPAGE_HEIGHT = 16384;
const SUMMARY = { requested: 0, success: 0, blocked: 0, http_error: 0, timeout: 0, error: 0, refused: 0, skipped: 0, charged: 0, secondsPerShot: [] };

await Actor.init();
const startedAt = Date.now();
try {
    await run();
} catch (e) {
    log.exception(e, 'Run crashed');
    await Actor.fail(`Run crashed: ${e.message}`);
}

async function run() {
    const input = (await Actor.getInput()) ?? {};
    const cfg = {
        format: ['png', 'jpeg', 'pdf'].includes(input.format) ? input.format : 'png',
        jpegQuality: Math.min(100, Math.max(1, input.jpegQuality ?? 80)),
        fullPage: !!input.fullPage,
        selector: input.selector?.trim() || null,
        waitForSelector: input.waitForSelector?.trim() || null,
        delaySecs: Math.min(30, Math.max(0, Number(input.delaySecs ?? 1))),
        dismissCookies: input.dismissCookieBanners !== false,
        dark: !!input.darkMode,
        scale: Math.min(3, Math.max(1, Math.round(input.deviceScaleFactor ?? 1))),
        timeoutSecs: Math.min(120, Math.max(10, input.timeoutSecs ?? 45)),
        maxShots: Math.min(500, Math.max(1, input.maxScreenshots ?? 100)),
    };
    const viewportNames = (Array.isArray(input.viewports) && input.viewports.length ? input.viewports : ['desktop']).filter((v) => VIEWPORTS[v]);
    if (!viewportNames.length) viewportNames.push('desktop');
    const urls = Array.isArray(input.urls) ? input.urls : [];
    if (!urls.length) {
        await Actor.fail('No web addresses were given. Add at least one URL in "Web addresses".');
        return;
    }

    const store = await Actor.openKeyValueStore();
    const jobs = [];
    const finished = new Set();
    let limitReached = false;
    const pushRow = async (job, fields) => {
        if (finished.has(job.id)) return;
        finished.add(job.id);
        const status = fields.status;
        SUMMARY[status] = (SUMMARY[status] ?? 0) + 1;
        await Actor.pushData({
            url: job.rawUrl, viewport: job.viewport, status, message: fields.message ?? null,
            imageUrl: null, width: null, height: null, bytes: null, httpStatus: null, finalUrl: null, title: null,
            format: cfg.format, truncated: false, charged: false, capturedAt: new Date().toISOString(), ...fields,
        });
    };

    // 1. Static checks, caps
    let n = 0;
    for (const raw of urls) {
        const rawUrl = typeof raw === 'string' ? raw : raw?.url ?? String(raw);
        const parsed = parseInputUrl(raw);
        for (const viewport of viewportNames) {
            n += 1;
            const job = { id: `${n}`, rawUrl, viewport };
            SUMMARY.requested += 1;
            if (parsed.error) { await pushRow(job, { status: 'refused', message: parsed.error }); continue; }
            if (jobs.length >= cfg.maxShots) { await pushRow(job, { status: 'skipped', message: `over the limit of ${cfg.maxShots} screenshots per run (maxScreenshots)` }); continue; }
            const hostReason = await checkHostResolves(new URL(parsed.url).hostname);
            if (hostReason) { await pushRow(job, hostReason.startsWith('host name does not resolve') ? { status: 'error', message: `${hostReason}` } : { status: 'refused', message: `refused: ${hostReason}` }); continue; }
            job.url = parsed.url;
            jobs.push(job);
        }
    }

    // 2. One crawler per screen size (each gets its own browser context settings)
    for (const viewport of viewportNames) {
        const group = jobs.filter((j) => j.viewport === viewport);
        if (!group.length) continue;
        const vp = VIEWPORTS[viewport];
        const contextOpts = {
            viewport: { width: vp.width, height: vp.height },
            isMobile: vp.isMobile, hasTouch: vp.hasTouch,
            deviceScaleFactor: cfg.scale,
            colorScheme: cfg.dark ? 'dark' : 'light',
            locale: 'en-US',
            ignoreHTTPSErrors: false,
            acceptDownloads: false,
            serviceWorkers: 'block',
            ...(viewport === 'mobile' ? { userAgent: MOBILE_UA } : viewport === 'tablet' ? { userAgent: TABLET_UA } : {}),
        };
        const crawler = new PlaywrightCrawler({
            maxRequestRetries: 0,
            useSessionPool: false,
            retryOnBlocked: false,
            maxConcurrency: 4,
            navigationTimeoutSecs: cfg.timeoutSecs,
            requestHandlerTimeoutSecs: cfg.timeoutSecs + 60,
            launchContext: { useIncognitoPages: true, launchOptions: { headless: true, args: ['--disable-dev-shm-usage', '--disable-gpu'] } },
            browserPoolOptions: { prePageCreateHooks: [(_id, _ctrl, pageOptions) => { Object.assign(pageOptions, contextOpts); }] },
            preNavigationHooks: [async ({ page }, gotoOptions) => {
                gotoOptions.waitUntil = 'domcontentloaded';
                await installGuard(page);
            }],
            requestHandler: async ({ page, request, response }) => {
                const job = jobs.find((j) => j.id === request.userData.jobId);
                const t0 = Date.now();
                if (limitReached) { await pushRow(job, { status: 'skipped', message: 'spending limit for this run was reached' }); return; }
                const out = await capture({ page, response, job, cfg, store });
                if (out.status === 'success') {
                    // Charge only once the file is saved and visible, and only for success.
                    let chargedOk = true;
                    try {
                        const r = await Actor.charge({ eventName: 'screenshot' });
                        if (r?.eventChargeLimitReached) limitReached = true;
                        // Locally (no pay-per-event pricing) the call is a logged no-op: count it as charged so tests can see the call was made.
                        const ppe = Actor.getChargingManager().getPricingInfo?.().isPayPerEvent;
                        if (ppe && !(r?.chargedCount > 0)) chargedOk = false;
                    } catch (e) { log.warning(`charge failed: ${e.message}`); chargedOk = false; }
                    out.charged = chargedOk; if (chargedOk) SUMMARY.charged += 1;
                    SUMMARY.secondsPerShot.push((Date.now() - t0) / 1000);
                }
                await pushRow(job, out);
            },
            failedRequestHandler: async ({ request }, error) => {
                const job = jobs.find((j) => j.id === request.userData.jobId);
                const msg = String(error?.message ?? error);
                let status = 'error'; let message = msg.split('\n')[0].slice(0, 300);
                if (/timeout|timed out/i.test(msg)) { status = 'timeout'; message = `the page did not finish loading within ${cfg.timeoutSecs} seconds`; }
                else if (/ERR_NAME_NOT_RESOLVED/.test(msg)) message = 'the host name does not resolve (DNS failure)';
                else if (/ERR_BLOCKED_BY_CLIENT/.test(msg)) { status = 'refused'; message = 'refused: the address (or a redirect of it) points to a private or reserved network'; }
                else if (/ERR_CONNECTION_REFUSED|ERR_CONNECTION_RESET|ERR_CONNECTION_CLOSED|ERR_CONNECTION_TIMED_OUT/.test(msg)) message = 'the site refused or dropped the connection';
                else if (/ERR_CERT|SSL/.test(msg)) message = 'the site has an invalid security certificate';
                await pushRow(job, { status, message });
            },
        });
        await crawler.run(group.map((j) => ({ url: j.url, uniqueKey: `${j.id}:${j.url}`, userData: { jobId: j.id } })));
    }

    // 3. Finish. A run with no data is a failure, never a success.
    const times = SUMMARY.secondsPerShot;
    const summary = { ...SUMMARY, avgSecondsPerShot: times.length ? +(times.reduce((a, b) => a + b, 0) / times.length).toFixed(2) : null, runSeconds: +((Date.now() - startedAt) / 1000).toFixed(1) };
    await Actor.setValue('RUN_SUMMARY', summary);
    log.info('Summary', summary);
    if (SUMMARY.success === 0) {
        const first = (await (await Actor.openDataset()).getData({ limit: 1 })).items[0];
        await Actor.fail(`No screenshots were produced (${SUMMARY.requested} requested). First reason: ${first?.message ?? 'unknown'}. Nothing was charged.`);
        return;
    }
    await Actor.exit(`${SUMMARY.success} of ${SUMMARY.requested} screenshots captured and charged; the rest are free (see each row's status).`);
}

async function capture({ page, response, job, cfg, store }) {
    const httpStatus = response?.status() ?? null;
    try {
        await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
        if (cfg.waitForSelector) {
            const ok = await page.waitForSelector(cfg.waitForSelector, { timeout: 15000 }).then(() => true).catch(() => false);
            if (!ok) return { status: 'error', message: `the element "${cfg.waitForSelector}" did not appear within 15 seconds`, httpStatus };
        }
        const finalUrl = page.url();
        // Re-check after redirects.
        let fu;
        try { fu = new URL(finalUrl); } catch { fu = null; }
        if (fu) {
            const reparsed = parseInputUrl(finalUrl);
            if (reparsed.error) return { status: 'refused', message: `redirected to an address that is not allowed: ${reparsed.error}`, httpStatus, finalUrl };
            const r = await checkHostResolves(fu.hostname);
            if (r) return { status: 'refused', message: `redirected to an address that is not allowed: ${r}`, httpStatus, finalUrl };
        }
        if (cfg.dismissCookies) await dismissCookieBanners(page);
        if (cfg.delaySecs) await page.waitForTimeout(cfg.delaySecs * 1000);
        const title = (await page.title().catch(() => '')) || null;
        const bodyText = await page.evaluate(() => document.body?.innerText ?? '').catch(() => '');
        const hasChallengeFrame = await page.evaluate(() => !!document.querySelector('iframe[src*="challenges.cloudflare.com"], iframe[src*="recaptcha/api2/anchor"], iframe[src*="hcaptcha.com/captcha"], #challenge-form, #cf-challenge-running, .g-recaptcha:not([data-size="invisible"]), #px-captcha')).catch(() => false);
        const blocked = looksBlocked({ httpStatus, title, bodyText, hasChallengeFrame });
        if (blocked) {
            return { status: 'blocked', message: `This site blocks automated visits (${blocked}). We do not try to get around bot checks, so no screenshot was taken and you were not charged.`, httpStatus, finalUrl, title };
        }
        if (httpStatus && httpStatus >= 400) {
            return { status: 'http_error', message: `the page answered with HTTP ${httpStatus}, so nothing was captured and you were not charged`, httpStatus, finalUrl, title };
        }

        let buffer; let truncated = false; let ext = cfg.format === 'jpeg' ? 'jpg' : cfg.format; let contentType;
        if (cfg.format === 'pdf') {
            if (cfg.fullPage || !cfg.selector) await autoScroll(page);
            buffer = await page.pdf({ printBackground: true, preferCSSPageSize: false, format: 'A4', margin: { top: '10mm', bottom: '10mm', left: '8mm', right: '8mm' } });
            contentType = 'application/pdf';
        } else {
            const shotOpts = { type: cfg.format, animations: 'disabled', timeout: 30000 };
            if (cfg.format === 'jpeg') shotOpts.quality = cfg.jpegQuality;
            if (cfg.selector) {
                const loc = page.locator(cfg.selector).first();
                if (!(await loc.count())) return { status: 'error', message: `no element matches the selector "${cfg.selector}"`, httpStatus, finalUrl, title };
                await loc.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
                buffer = await loc.screenshot(shotOpts);
            } else if (cfg.fullPage) {
                await autoScroll(page);
                const dims = await page.evaluate(() => ({ h: Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0), w: document.documentElement.clientWidth }));
                if (dims.h > MAX_FULLPAGE_HEIGHT) truncated = true;
                buffer = await page.screenshot({ ...shotOpts, fullPage: true, clip: { x: 0, y: 0, width: dims.w, height: Math.min(dims.h, MAX_FULLPAGE_HEIGHT) } });
            } else {
                buffer = await page.screenshot(shotOpts);
            }
            contentType = cfg.format === 'jpeg' ? 'image/jpeg' : 'image/png';
        }
        if (!buffer || buffer.length < 200) return { status: 'error', message: 'the capture came out empty', httpStatus, finalUrl, title };
        const key = `shot-${crypto.createHash('sha1').update(`${job.rawUrl}|${job.viewport}|${Date.now()}`).digest('hex').slice(0, 16)}.${ext}`;
        await store.setValue(key, buffer, { contentType });
        const size = cfg.format === 'pdf' ? { width: null, height: null } : imageSize(buffer);
        const imageUrl = typeof store.getPublicUrl === 'function' ? store.getPublicUrl(key) : key;
        return { status: 'success', message: truncated ? `page is taller than ${MAX_FULLPAGE_HEIGHT}px and was cut at that height` : null, imageUrl, key, width: size.width, height: size.height, bytes: buffer.length, httpStatus, finalUrl, title, truncated };
    } catch (e) {
        const msg = String(e.message ?? e).split('\n')[0];
        if (/timeout/i.test(msg)) return { status: 'timeout', message: `the capture did not finish in time: ${msg.slice(0, 160)}`, httpStatus };
        return { status: 'error', message: msg.slice(0, 300), httpStatus };
    }
}

async function autoScroll(page) {
    await page.evaluate(async (cap) => {
        await new Promise((resolve) => {
            let y = 0; const step = 700; const t0 = Date.now();
            const timer = setInterval(() => {
                window.scrollBy(0, step); y += step;
                const h = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0);
                if (y >= h || y >= cap || Date.now() - t0 > 7000) { clearInterval(timer); window.scrollTo(0, 0); resolve(); }
            }, 120);
        });
    }, MAX_FULLPAGE_HEIGHT).catch(() => {});
    await page.waitForTimeout(400);
}
