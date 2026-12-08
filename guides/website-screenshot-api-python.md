# Website Screenshot API for Python

You have a list of URLs and you want a screenshot of each one, at desktop size and at phone size, without installing a browser or managing one in your code. This guide shows how to do that from Python with the Website Screenshot API Actor on Apify. You send the list, you get back one row per address and size, each with a link to the image file, its pixel size, the final address after redirects and the page title. The same call works with curl and JavaScript, and both are shown below.

## Why this way

Running a headless browser yourself means installing it, keeping it updated, handling timeouts and memory, and writing code to scroll lazy images into view. Here the Actor does that. You pass a list and read the results.

- Several screen sizes in one call: desktop (1920x1080), laptop (1366x768), tablet (820x1180) and phone (390x844, a real mobile browser with touch). Every address is captured at each size you tick.
- PNG, JPEG or PDF. Full page or a single element by CSS selector.
- You only pay for screenshots that succeed. Failed captures, 404s, timeouts, blocked sites and refused addresses are free.
- Each row has a `status` (`success`, `blocked`, `http_error`, `timeout`, `error` or `refused`), so your code can tell what happened without opening the image.

## Steps

### 1. The input

This is the input used for the sample output further down: two addresses, each at desktop and mobile size.

```json
{
  "urls": [
    {
      "url": "https://example.com"
    },
    {
      "url": "https://www.python.org"
    }
  ],
  "viewports": [
    "desktop",
    "mobile"
  ]
}
```

### 2. Call it with curl

This waits for the run and returns the result rows directly.

```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~website-screenshot-api/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"urls":[{"url":"https://example.com"},{"url":"https://www.python.org"}],"viewports":["desktop","mobile"]}'
```

### 3. Call it from Python

Install the client with `pip install apify-client`.

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")

run = client.actor("goldensky_api/website-screenshot-api").call(run_input={
    "urls": [
        {"url": "https://example.com"},
        {"url": "https://www.python.org"},
    ],
    "viewports": ["desktop", "mobile"],
})

for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    if item["status"] == "success":
        print(item["url"], item["viewport"], item["imageUrl"])
    else:
        print(item["url"], item["viewport"], item["status"], item["message"])
```

Check `status` first. Only `success` rows have an image link. Per the Actor's notes, `blocked` and `refused` will not work if you retry, while `timeout` and `error` can be retried.

### 4. Call it from JavaScript

Install with `npm install apify-client`.

```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });

const run = await client.actor('goldensky_api/website-screenshot-api').call({
  urls: [{ url: 'https://example.com' }, { url: 'https://www.python.org' }],
  viewports: ['desktop', 'mobile'],
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const item of items) {
  console.log(item.url, item.viewport, item.status, item.imageUrl);
}
```

## What comes back

The run below returned PNG screenshots, one row per address and size. This is a trimmed sample of the real output (the signature part of each link is cut with `...`).

```json
[
  {
    "url": "https://example.com",
    "viewport": "desktop",
    "status": "success",
    "message": null,
    "imageUrl": "https://api.apify.com/v2/key-value-stores/RsvsPjrv3FtsjLISi/records/shot-b17a3099dca58497.png?signature=...",
    "width": 1920,
    "height": 1080,
    "bytes": 79934,
    "httpStatus": 200,
    "finalUrl": "https://example.com/",
    "title": "Example Domain",
    "format": "png",
    "truncated": false,
    "charged": true,
    "capturedAt": "2026-12-08T10:00:53.073Z",
    "key": "shot-b17a3099dca58497.png"
  },
  {
    "url": "https://www.python.org",
    "viewport": "desktop",
    "status": "success",
    "message": null,
    "imageUrl": "https://api.apify.com/v2/key-value-stores/RsvsPjrv3FtsjLISi/records/shot-50c1c7eea4fcd169.png?signature=...",
    "width": 1920,
    "height": 1080,
    "bytes": 203008,
    "httpStatus": 200,
    "finalUrl": "https://www.python.org/",
    "title": "Welcome to Python.org",
    "format": "png",
    "truncated": false,
    "charged": true,
    "capturedAt": "2026-12-08T10:00:53.291Z",
    "key": "shot-50c1c7eea4fcd169.png"
  },
  {
    "url": "https://example.com",
    "viewport": "mobile",
    "status": "success",
    "message": null,
    "imageUrl": "https://api.apify.com/v2/key-value-stores/RsvsPjrv3FtsjLISi/records/shot-3c4b61369c0b2f2c.png?signature=...",
    "width": 390,
    "height": 844,
    "bytes": 54134,
    "httpStatus": 200,
    "finalUrl": "https://example.com/",
    "title": "Example Domain",
    "format": "png",
    "truncated": false,
    "charged": true,
    "capturedAt": "2026-12-08T10:00:56.200Z",
    "key": "shot-3c4b61369c0b2f2c.png"
  }
]
```

A few fields worth using in code: `finalUrl` shows where the page ended up after redirects, `httpStatus` and `title` tell you whether it was the page you asked for, and `truncated` is `true` when a full-page capture was cut at 16,384 px tall. The image files are stored in the run's key-value store, and `imageUrl` links to each one.

## Cost

The price is $4.00 per 1,000 successful screenshots on the Free plan (less on paid Apify plans), plus a start fee of $0.003 per GB of run memory. A default run uses 2 GB, so the start fee is $0.006 per run.

- **This sample:** it contains 3 successful, charged rows. That is 3 x $0.004 = $0.012, plus $0.006 for the run, so $0.018 on the Free plan.
- **1,000 results:** $4.00 for the screenshots. One run is capped at 500 screenshots, so 1,000 takes at least two runs, which adds $0.012 in start fees. That is about $4.01 in total on the Free plan.

Failed captures are not charged, and a run that produces nothing is marked as failed so your automation can see it.

## Next

- Capture one part of a page, such as a pricing block, by adding a CSS selector like `#pricing` or `.hero` to the input instead of taking the whole page.
- Use `fullPage`, `darkMode` and `dismissCookieBanners` to get clean full-page captures of sites that support dark mode. Cookie banner removal is best effort, and a few sites cannot be cleared.

The Actor does not get around bot checks. A site that shows one comes back as `blocked` with no image and no charge.

[Run it on Apify](https://apify.com/goldensky_api/website-screenshot-api)
