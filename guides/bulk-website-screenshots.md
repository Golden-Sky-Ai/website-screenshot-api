# Bulk Website Screenshots: Capture Hundreds of Sites in One Run

You have a list of web addresses and you want a picture of each one. This guide shows how to send the whole list to the Website Screenshot API Actor on Apify in one run and get back one row per site, each with a direct image link, the pixel size, the final address after redirects and the page title. You can do it from curl, Python or JavaScript, and a run takes up to 500 screenshots.

## Why this way

- **One run, one list.** You pass all the addresses together. You do not write a browser loop or manage a queue.
- **A direct link per site.** Each successful row has an `imageUrl` you can store, share or download.
- **Clear results.** Every row has a `status` (`success`, `blocked`, `http_error`, `timeout`, `error` or `refused`) and a plain-language `message`, so you can sort good rows from bad ones in code.
- **You pay only for successes.** Failed captures, 404s, timeouts, blocked sites and refused addresses are free. If a run produces nothing, the run is marked as failed.
- **No setup.** No login, no API key for the Actor and no proxy to configure. You only need an Apify account token.

## Steps

### 1. The input

This is the input used for the sample below: three sites, desktop size only.

```json
{
  "urls": [
    {
      "url": "https://example.com"
    },
    {
      "url": "https://www.w3.org"
    },
    {
      "url": "https://www.iana.org"
    }
  ],
  "viewports": [
    "desktop"
  ]
}
```

For a real batch, put all your addresses in `urls`. A run captures up to 500 screenshots, and the default cap is 100 (`maxScreenshots`), so add `"maxScreenshots": 500` when your list is longer than 100. Each address is captured once per size you list in `viewports` (`desktop`, `laptop`, `tablet`, `mobile`), and each capture counts as one screenshot.

### 2. Call it with curl

```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~website-screenshot-api/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"urls":[{"url":"https://example.com"},{"url":"https://www.w3.org"},{"url":"https://www.iana.org"}],"viewports":["desktop"]}'
```

The response is the list of rows.

### 3. Call it with Python

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")

run_input = {
    "urls": [
        {"url": "https://example.com"},
        {"url": "https://www.w3.org"},
        {"url": "https://www.iana.org"},
    ],
    "viewports": ["desktop"],
}

run = client.actor("goldensky_api/website-screenshot-api").call(run_input=run_input)

for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(item["url"], item["status"], item.get("imageUrl"))
```

### 4. Call it with JavaScript

```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });

const input = {
  urls: [
    { url: 'https://example.com' },
    { url: 'https://www.w3.org' },
    { url: 'https://www.iana.org' },
  ],
  viewports: ['desktop'],
};

const run = await client.actor('goldensky_api/website-screenshot-api').call(input);
const { items } = await client.dataset(run.defaultDatasetId).listItems();

for (const item of items) {
  console.log(item.url, item.status, item.imageUrl);
}
```

Check `status` first. Only `success` rows have an `imageUrl`. `blocked` and `refused` will not work if you retry. `timeout` and `error` can be retried.

## What comes back

The sample run returned three rows, one per site. Each is a PNG at 1920x1080, with `status` of `success` and `charged` of `true`. Here are two of them, with the long image links cut:

```json
[
  {
    "url": "https://example.com",
    "viewport": "desktop",
    "status": "success",
    "message": null,
    "imageUrl": "https://api.apify.com/v2/key-value-stores/R6qDkJkUhO1auQj6v/records/shot-abfda73b92719b7a.png?signature=...",
    "width": 1920,
    "height": 1080,
    "bytes": 79934,
    "httpStatus": 200,
    "finalUrl": "https://example.com/",
    "title": "Example Domain",
    "format": "png",
    "truncated": false,
    "charged": true,
    "capturedAt": "2026-12-11T04:01:23.987Z",
    "key": "shot-abfda73b92719b7a.png"
  },
  {
    "url": "https://www.w3.org",
    "viewport": "desktop",
    "status": "success",
    "message": null,
    "imageUrl": "https://api.apify.com/v2/key-value-stores/R6qDkJkUhO1auQj6v/records/shot-d537fd2a6119386e.png?signature=...",
    "width": 1920,
    "height": 1080,
    "bytes": 228033,
    "httpStatus": 200,
    "finalUrl": "https://www.w3.org/",
    "title": "W3C",
    "format": "png",
    "truncated": false,
    "charged": true,
    "capturedAt": "2026-12-11T04:01:24.141Z",
    "key": "shot-d537fd2a6119386e.png"
  }
]
```

The third row, for `https://www.iana.org`, has the same shape (title "Internet Assigned Numbers Authority", 131,111 bytes). The image files sit in the run's key-value store, and `imageUrl` points to each one.

## Cost

The price is $4.00 per 1,000 successful screenshots on the Free plan (less on paid Apify plans), plus a start fee of $0.003 per GB of run memory. A default run uses 2 GB, so the start fee is $0.006 per run.

- **This run, 3 screenshots:** 3 x $0.004 = $0.012, plus $0.006 start fee = **$0.018**.
- **1,000 screenshots:** $4.00. A run holds at most 500, so that is two runs of 500 at $2.00 each, plus $0.012 in start fees, **$4.012** in total.

Failed captures are not charged, so a list with some dead links costs less than the full count.

## Next

- **Several sizes per site.** Add `tablet` and `mobile` to `viewports` and each address comes back at every size, one row per address and size.
- **One part of a page.** Pass a CSS selector such as `#pricing` or `.hero` to capture a single element, or switch `format` to `pdf` or `jpeg`.

[Run it on Apify](https://apify.com/goldensky_api/website-screenshot-api)
