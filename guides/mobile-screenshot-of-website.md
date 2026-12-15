# Mobile Screenshot of a Website API: One Call, Phone-Size Image

You send a web address and get back a screenshot of that page as it looks on a phone. The capture uses a real mobile browser at 390x844 with touch, and the result comes with a link to the image, its pixel size, the final address after redirects and the page title. You need an Apify account and a token. You do not need a browser, a proxy or an API key for the site.

## Why this way

Resizing a desktop browser window is not the same as loading a page on a phone. Sites serve different layouts to mobile browsers, and this Actor uses a mobile browser with touch, so you see what a phone visitor sees.

It is also one HTTP call. There is no headless browser to install and keep updated. The same Actor can do desktop (1920x1080), laptop (1366x768) and tablet (820x1180) in the same call, so you can add sizes later without changing tools.

You only pay for screenshots that succeed. Failed captures, 404s, timeouts, blocked sites and refused addresses are free.

## Steps

### 1. The input

This is the exact input used for the sample below:

```json
{
  "urls": [
    {
      "url": "https://www.wikipedia.org"
    }
  ],
  "viewports": [
    "mobile"
  ]
}
```

`urls` is a list, so you can pass many addresses and get one row per address and size. `viewports` takes any of `desktop`, `laptop`, `tablet` and `mobile`.

### 2. Call it with curl

```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~website-screenshot-api/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"urls":[{"url":"https://www.wikipedia.org"}],"viewports":["mobile"]}'
```

The response is the list of result rows.

### 3. Call it with Python

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")

run = client.actor("goldensky_api/website-screenshot-api").call(
    run_input={
        "urls": [{"url": "https://www.wikipedia.org"}],
        "viewports": ["mobile"],
    }
)

for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(item["status"], item["imageUrl"])
```

### 4. Call it with JavaScript

```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });

const run = await client.actor('goldensky_api/website-screenshot-api').call({
  urls: [{ url: 'https://www.wikipedia.org' }],
  viewports: ['mobile'],
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const item of items) {
  console.log(item.status, item.imageUrl);
}
```

Check `status` first. Only `success` rows have an image. The other values are `blocked`, `http_error`, `timeout`, `error` and `refused`, each with a plain-language `message`.

## What comes back

This is the real row from a run of the input above, with the long link cut:

```json
{
  "url": "https://www.wikipedia.org",
  "viewport": "mobile",
  "status": "success",
  "message": null,
  "imageUrl": "https://api.apify.com/v2/key-value-stores/xf3mHyep5R6nCZXuF/records/shot-5036821731891304.png?signature=...",
  "width": 390,
  "height": 844,
  "bytes": 86162,
  "httpStatus": 200,
  "finalUrl": "https://www.wikipedia.org/",
  "title": "Wikipedia",
  "format": "png",
  "truncated": false,
  "charged": true,
  "capturedAt": "2026-12-15T04:00:49.995Z",
  "key": "shot-5036821731891304.png"
}
```

The run had one address and one size, so it produced one row. The image is a PNG, 390 pixels wide and 844 pixels tall, which is one phone screen. The file is stored in the run's key-value store and `imageUrl` points to it. `finalUrl` and `httpStatus` tell you whether the page you got is the page you asked for, without opening the image.

The input above does not set `fullPage`. If you want the whole length of the page, add `"fullPage": true`. Full-page images are cut at 16,384 px tall and the row then says `truncated: true`.

## Cost

The price is $4.00 per 1,000 successful screenshots on the Free plan (less on paid Apify plans), plus a start fee of $0.003 per GB of run memory. A default run uses 2 GB, so the start fee is $0.006 per run.

- **This run:** one screenshot is $0.004, plus $0.006 to start, so $0.010 in total.
- **1,000 results:** $4.00 for the screenshots. A run can hold up to 500 screenshots (the default cap is 100 and you raise it with `maxScreenshots`), so 1,000 results takes at least two runs. That adds $0.012 in start fees, for about $4.012.

Rows that are not `success` are not charged, and the `charged` field tells you which were.

## Next

- **Check several sizes at once.** Set `viewports` to `["desktop", "tablet", "mobile"]` and you get one row per address and size from a single call.
- **Capture one part of a page.** Pass a CSS selector such as `#pricing` or `.hero` to screenshot only that element.

[Run it on Apify](https://apify.com/goldensky_api/website-screenshot-api)
