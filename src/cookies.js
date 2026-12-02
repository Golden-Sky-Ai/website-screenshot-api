// Best-effort cookie banner handling: click "accept" in the common consent tools, then hide what remains.
const ACCEPT_SELECTORS = [
    '#onetrust-accept-btn-handler', '#accept-recommended-btn-handler', 'button#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll',
    '#CybotCookiebotDialogBodyLevelButtonAccept', 'button[data-testid="uc-accept-all-button"]', '#didomi-notice-agree-button',
    'button.fc-cta-consent', '.fc-button.fc-cta-consent', 'button.truste-button3', '#truste-consent-button', '#cookie-accept', '#acceptCookies',
    'button[aria-label="Accept all"]', 'button[aria-label="Accept all cookies"]', '#accept-all-cookies', '.cc-allow', '.cc-dismiss',
    'button.cookie-consent__accept', '#sp-cc-accept', 'button[mode="primary"][title*="ccept" i]', '.qc-cmp2-summary-buttons button[mode="primary"]',
    '#L2AGLb', 'button[data-cookiefirst-action="accept"]', '#cmpbntyestxt', '.osano-cm-accept-all', 'a#hs-eu-confirmation-button',
    '#hs-eu-confirmation-button', 'button[data-gdpr-action="accept"]', '#cookie_action_close_header', '.cky-btn-accept', '#wt-cli-accept-all-btn',
];
const ACCEPT_TEXT = /^(accept( all)?( cookies)?|allow( all)?( cookies)?|i accept|i agree|agree( and close)?|got it|ok(ay)?|accept & close|accept and continue|agree & proceed|yes,? i agree|allow all|accept all & close|alle akzeptieren|akzeptieren|accepter( tout)?|tout accepter|aceptar( todo)?|accetta( tutto)?|accepteren|alles accepteren|zgadzam się)$/i;

const HIDE_CSS = `
#onetrust-banner-sdk, #onetrust-consent-sdk, #CybotCookiebotDialog, #CybotCookiebotDialogBodyUnderlay, #didomi-host, .didomi-popup-backdrop,
.fc-consent-root, #truste-consent-track, .truste_overlay, .truste_box_overlay, #cookie-law-info-bar, #cookieNotice, #cookie-notice, .cookie-notice,
.cookie-banner, #cookie-banner, .cookie-consent, #cookie-consent, #cookieconsent, .cc-window, .cc-banner, #sp-cc, #qc-cmp2-container, .qc-cmp2-container,
[id^="sp_message_container"], [class*="cookie-banner" i], [class*="cookieBanner" i], [id*="cookie-banner" i], [id*="cookieBanner" i],
[class*="consent-banner" i], [id*="consent-banner" i], [class*="gdpr" i][class*="banner" i], #usercentrics-root, #cmpwrapper, .osano-cm-window,
#hs-eu-cookie-confirmation, #CookieConsent, .cky-consent-container, #cookiescript_injected, .iubenda-cs-container, #iubenda-cs-banner
{ display: none !important; visibility: hidden !important; }
html, body { overflow: auto !important; }
`;

/** Returns 'accepted', 'hidden' or 'none'. Never throws. */
export async function dismissCookieBanners(page) {
    let result = 'none';
    try {
        for (const frameOrPage of [page, ...page.frames().filter((f) => f !== page.mainFrame()).slice(0, 6)]) {
            for (const sel of ACCEPT_SELECTORS) {
                const loc = frameOrPage.locator(sel).first();
                if (await loc.isVisible({ timeout: 80 }).catch(() => false)) {
                    await loc.click({ timeout: 1500 }).then(() => { result = 'accepted'; }).catch(() => {});
                    if (result === 'accepted') break;
                }
            }
            if (result === 'accepted') break;
        }
        if (result !== 'accepted') {
            const clicked = await page.evaluate((src) => {
                const re = new RegExp(src, 'i');
                const els = [...document.querySelectorAll('button, a[role="button"], [role="button"], input[type="button"], input[type="submit"]')];
                for (const el of els) {
                    const txt = (el.innerText || el.value || '').trim();
                    if (!txt || txt.length > 30 || !re.test(txt)) continue;
                    const r = el.getBoundingClientRect();
                    if (r.width < 20 || r.height < 12) continue;
                    // only inside something that mentions cookies / consent / privacy
                    let p = el; let ok = false;
                    for (let i = 0; i < 8 && p; i += 1, p = p.parentElement) {
                        if (/cookie|consent|gdpr|privacy|cmp/i.test((p.id || '') + ' ' + (p.className && p.className.toString ? p.className.toString() : '') + ' ' + (p.getAttribute && p.getAttribute('aria-label') || ''))) { ok = true; break; }
                        if (p.innerText && p.innerText.length < 1500 && /cookie/i.test(p.innerText)) { ok = true; break; }
                    }
                    if (ok) { el.click(); return true; }
                }
                return false;
            }, ACCEPT_TEXT.source).catch(() => false);
            if (clicked) result = 'accepted';
        }
        if (result === 'accepted') await page.waitForTimeout(400);
        await page.addStyleTag({ content: HIDE_CSS }).catch(() => {});
        if (result === 'none') {
            const had = await page.evaluate(() => !!document.querySelector('[id*="cookie" i], [class*="cookie" i], [id*="consent" i]')).catch(() => false);
            if (had) result = 'hidden';
        }
    } catch { /* best effort */ }
    return result;
}
