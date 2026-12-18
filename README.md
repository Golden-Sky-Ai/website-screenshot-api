# Website Screenshot API: Full Page, Mobile & Desktop

[![Run on Apify](https://apify.com/ext/run-on-apify.png)](https://apify.com/goldensky_api/website-screenshot-api)

Capture any URL as PNG, JPEG or PDF with device sizes, dark mode, cookie-banner handling and full-page. One call can return mobile, tablet and desktop. Failed captures are free.

This repository is the full source of the [Website Screenshot API: Full Page, Mobile & Desktop](https://apify.com/goldensky_api/website-screenshot-api) Actor on Apify. Run it there with nothing to install and pay
only for results, or run it yourself from this code.

## Quick start

Get an Apify API token (free account) and call the Actor. It returns the results as JSON.

**curl**
```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~website-screenshot-api/run-sync-get-dataset-items?token=$APIFY_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"urls": [{"url": "https://example.com"}, {"url": "https://docs.apify.com/platform"}], "viewports": ["desktop", "mobile"]}'
```

**Python** (`pip install apify-client`)
```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")
run = client.actor("goldensky_api/website-screenshot-api").call(run_input={
  "urls": [
    {
      "url": "https://example.com"
    },
    {
      "url": "https://docs.apify.com/platform"
    }
  ],
  "viewports": [
    "desktop",
    "mobile"
  ]
})
for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(item)
```

**JavaScript** (`npm install apify-client`)
```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });
const run = await client.actor('goldensky_api/website-screenshot-api').call({
  "urls": [
    {
      "url": "https://example.com"
    },
    {
      "url": "https://docs.apify.com/platform"
    }
  ],
  "viewports": [
    "desktop",
    "mobile"
  ]
});
const { items } = await client.dataset(run.defaultDatasetId).listItems();
console.log(items);
```

**n8n, Make, Zapier:** use Apify's own app with the action "Run Actor" and the Actor `goldensky_api/website-screenshot-api`.

**Run it yourself:** `npm install`, then `npx apify-cli run` with your input in `storage/key_value_stores/default/INPUT.json`.

---

## Guides

- [Bulk Website Screenshots: Capture Hundreds of Sites in One Run](guides/bulk-website-screenshots.md)
- [Full Page Screenshot API](guides/full-page-screenshot-api.md)
- [Mobile Screenshot of a Website API: One Call, Phone-Size Image](guides/mobile-screenshot-of-website.md)
- [Website Screenshot API for Python](guides/website-screenshot-api-python.md)
- [Website to PDF API: save web pages as PDFs with one call](guides/website-to-pdf-api.md)

---

# Website Screenshot API: full page, mobile and desktop in one call

**Give it web addresses. Get back a screenshot of each one at desktop, laptop, tablet and phone size, from a single run.** PNG, JPEG or PDF. Full page or one element. Dark mode. Cookie banners dismissed. Every result comes with the image link, the pixel size, the final address after redirects and the page title.

**You only pay for screenshots that succeed. Failed captures, 404s, timeouts, blocked sites, refused addresses and empty results are free.** If a run produces nothing, the run itself is marked as failed, so your automation sees it.

| | |
|---|---|
| Price | **$4.00 per 1,000 screenshots** (Free plan; less on paid Apify plans), plus a small start fee of $0.003 per GB of run memory (a default run uses 2 GB, so $0.006 per run) |
| One call, four sizes | desktop 1920x1080, laptop 1366x768, tablet 820x1180, phone 390x844 (real mobile browser, touch) |
| Formats | PNG, JPEG (with quality), PDF |
| Needs | Nothing. No login, no API key, no proxy to set up |

## What you get

- **Several screen sizes in one call.** Tick the sizes you want and every address is captured at each. One row per address and size.
- **Full page** (cut at 16,384 px tall and marked `truncated`, so a page can't make a file the size of a phone book). Lazy images are scrolled into view first.
- **One element.** Pass a CSS selector such as `#pricing` or `.hero`.
- **Cookie banners dismissed.** The accept button of the common consent tools is clicked, then banners still showing are hidden. It is best effort: a few sites can't be cleared.
- **Dark mode** for sites that support it, and **retina** (2x, 3x) pixel density.
- **Wait for the page.** A delay in seconds, or wait until an element appears (single-page apps, dashboards).
- **Clear answers.** Each row says `success`, `blocked`, `http_error`, `timeout`, `error` or `refused`, with a plain-language `message`.

## Price compared (checked 2 November 2026 on the Apify Store)

| Actor | Price per 1,000 screenshots | Several sizes in one call | Failed captures |
|---|---|---|---|
| **This Actor** | **$4.00** (Free plan) | **Yes** | **Free** |
| cheapapi/website-screenshot-api | $0.89 (Free plan) | One size per call | Free |
| moonweil/url-screenshot-api | $4.00 + $0.001 per run | One size per call | Not stated |
| apify/screenshot-url | Free, you pay compute | One size per call | Not free (compute is billed) |

We are not the cheapest per image. What you get for it: phone, tablet and desktop from one call, cookie banners dismissed, and a failed capture costs nothing. Prices change; check the Store pages for today's figures.

## How to use it

1. Open **Input**, paste your addresses, pick the sizes, press **Start**.
2. Open **Output**: the table has the image link for every address and size. The files are in the run's key-value store.
3. Or call it from code (below).

### Input example

```json
{
  "urls": [{ "url": "https://apify.com" }, { "url": "https://example.com" }],
  "viewports": ["desktop", "tablet", "mobile"],
  "format": "png",
  "fullPage": true,
  "dismissCookieBanners": true,
  "darkMode": false
}
```

### Output example (one row per address and size)

```json
{
  "url": "https://apify.com",
  "viewport": "mobile",
  "status": "success",
  "message": null,
  "imageUrl": "https://api.apify.com/v2/key-value-stores/<storeId>/records/shot-3f9c2a....png",
  "width": 390,
  "height": 6120,
  "bytes": 912004,
  "httpStatus": 200,
  "finalUrl": "https://apify.com/",
  "title": "Apify: Full-stack web scraping and data extraction platform",
  "format": "png",
  "truncated": false,
  "charged": true,
  "capturedAt": "2026-11-17T09:31:02.114Z"
}
```

A site that shows a bot check comes back like this, and is not charged:

```json
{ "url": "https://example-protected.site", "viewport": "desktop", "status": "blocked",
  "message": "This site blocks automated visits (bot check page). We do not try to get around bot checks, so no screenshot was taken and you were not charged.",
  "charged": false }
```

### From code

```bash
curl -X POST "https://api.apify.com/v2/acts/<username>~website-screenshot-api/run-sync-get-dataset-items?token=$APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"urls":[{"url":"https://example.com"}],"viewports":["desktop","mobile"]}'
```

## For AI agents and MCP

This Actor works as a tool for an AI agent through the Apify MCP server. It is deterministic, makes no model calls, and returns structured rows an agent can read without looking at the image.

- **Tool input:** `urls` (list of http/https addresses), `viewports` (any of `desktop`, `laptop`, `tablet`, `mobile`), `format`, `fullPage`, `selector`.
- **Tool output:** a list of rows. Check `status` first. Only `success` rows have `imageUrl`. `finalUrl`, `title` and `httpStatus` tell an agent where the page ended up and whether it was the page it asked for, without opening the file.
- **Failure behaviour an agent can rely on:** `blocked` and `refused` mean "do not retry, this will not work"; `timeout` and `error` can be retried; the run fails (non-success exit) when no screenshot was produced.
- **Cost control:** a run charges per successful screenshot only and respects the spending limit you set. `maxScreenshots` caps the size of a single call.

## What it will not do (on purpose)

- **It does not get around bot checks.** If a site shows a captcha or a "verify you are human" page, you get status `blocked`, no image and no charge. There is no stealth mode and no proxy rotation.
- **It refuses private addresses.** `localhost`, `10.x`, `192.168.x`, `169.254.x` (cloud metadata) and every other private or reserved range are refused, including addresses a public name resolves to and addresses a redirect points to.
- **It does not capture platform content.** Social networks, video platforms, search-result pages and AI chat apps are refused at input. Ordinary pages and links to your own files on file hosts are fine.
- **No login pages, no stored cookies, no personal data collected.** Nothing is kept after the run beyond the files in your own run storage.

## Limits

- Up to 500 screenshots per run (default 100, `maxScreenshots`), 120 seconds per capture at most, pages cut at 16,384 px tall.
- Typical speed: 2 to 4 seconds for one page; a batch of 24 screenshots took about 24 seconds in our tests.
- Memory: 2 GB is enough (measured peak under 1.4 GB).

## FAQ

**Why did I get `blocked`?** The site served a bot check or refused the visit. We never try to get past it; try again later or use the site's own API.

**Why is my full-page image shorter than the page?** Pages taller than 16,384 px are cut there and the row says `truncated: true`.

**Which cookie banners are handled?** OneTrust, Cookiebot, Didomi, Quantcast, Sourcepoint, TrustArc, Osano, HubSpot, CookieYes and many custom ones, by their accept button, plus a hide step for the rest. Not every site can be cleared.

**Do you support WebP?** Not yet: PNG, JPEG and PDF.

**Is it legal to screenshot a website?** Capturing a public page the way a browser shows it is ordinary use, but the content belongs to its owner. Check the site's terms for what you do with the images.

Found a page that fails? Open an issue on the Actor with the address and we will look at it.
