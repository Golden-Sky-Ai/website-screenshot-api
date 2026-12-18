# Website to PDF API: save web pages as PDFs with one call

You send a web address and get back a PDF of that page, plus the final address after redirects, the page title, the file size, the HTTP status and a timestamp. That is enough to build an archive, attach a page to a report or keep a dated record for compliance. There is no browser to run yourself, no login and no API key beyond your Apify token.

## Why this way

- **Same call for PDF, PNG and JPEG.** Set `format` to `pdf` and nothing else changes.
- **You only pay for PDFs that succeed.** Failed captures, 404s, timeouts, blocked sites and refused addresses are free. If a run produces nothing, the run is marked as failed, so a scheduled job notices.
- **Each row is a record.** `finalUrl`, `title`, `httpStatus` and `capturedAt` say what was saved and when, so you do not have to open the file to know.
- **Cookie banners are dismissed** by clicking the accept button of the common consent tools, then hiding any that remain. This is best effort, so check a few results for your own sites.

## Steps

The input used for this guide:

```json
{
  "urls": [
    {
      "url": "https://en.wikipedia.org/wiki/Portable_Document_Format"
    }
  ],
  "format": "pdf"
}
```

### curl

```bash
curl -X POST "https://api.apify.com/v2/acts/goldensky_api~website-screenshot-api/run-sync-get-dataset-items?token=YOUR_APIFY_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"urls":[{"url":"https://en.wikipedia.org/wiki/Portable_Document_Format"}],"format":"pdf"}'
```

### Python (apify-client)

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")

run = client.actor("goldensky_api/website-screenshot-api").call(run_input={
    "urls": [{"url": "https://en.wikipedia.org/wiki/Portable_Document_Format"}],
    "format": "pdf",
})

for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    if item["status"] == "success":
        print(item["title"], item["imageUrl"])
    else:
        print(item["status"], item["message"])
```

### JavaScript (apify-client)

```javascript
import { ApifyClient } from 'apify-client';

const client = new ApifyClient({ token: 'YOUR_APIFY_TOKEN' });

const run = await client.actor('goldensky_api/website-screenshot-api').call({
  urls: [{ url: 'https://en.wikipedia.org/wiki/Portable_Document_Format' }],
  format: 'pdf',
});

const { items } = await client.dataset(run.defaultDatasetId).listItems();
for (const item of items) {
  if (item.status === 'success') console.log(item.title, item.imageUrl);
  else console.log(item.status, item.message);
}
```

Always check `status` first. Only `success` rows have a file link. `timeout` and `error` can be retried. `blocked` and `refused` will not work on a retry.

## What comes back

The run above returned one row, because it had one address. The PDF is the file behind `imageUrl` (the field name is the same for every format), and it is also stored in the run's key-value store under `key`. The signature in the link is cut here.

```json
{
  "url": "https://en.wikipedia.org/wiki/Portable_Document_Format",
  "viewport": "desktop",
  "status": "success",
  "message": null,
  "imageUrl": "https://api.apify.com/v2/key-value-stores/1t5DZXkZpC2at2DYo/records/shot-e2df168fcb7be8b2.pdf?signature=...",
  "width": null,
  "height": null,
  "bytes": 468926,
  "httpStatus": 200,
  "finalUrl": "https://en.wikipedia.org/wiki/PDF",
  "title": "PDF - Wikipedia",
  "format": "pdf",
  "truncated": false,
  "charged": true,
  "capturedAt": "2026-12-18T10:01:02.912Z"
}
```

Things to notice:

- `format` is `pdf` and `bytes` is 468,926, about 460 KB.
- `width` and `height` are `null` for this PDF row.
- `finalUrl` differs from `url`: the address redirected to `/wiki/PDF`. For a record, store both.
- `charged` is `true`, so this row was billed.

## Cost

The price is $4.00 per 1,000 screenshots on the Free plan (less on paid Apify plans), plus a start fee of $0.003 per GB of run memory. A default run uses 2 GB, so the start fee is $0.006 per run. The README gives one price for all formats, so a PDF counts as one result.

- **This run (1 PDF):** $0.004 + $0.006 = **$0.010**.
- **1,000 PDFs:** $4.00 for the results. One run is capped at 500 screenshots, so that is two runs and $0.012 in start fees, **$4.012** in total.

Failed captures are not charged, so a list with some dead links costs less than the full count.

## Next

- **Check several screen sizes.** The same call can capture desktop, laptop, tablet and phone in one run with `viewports`, one row per address and size.
- **Save one section only.** Pass a CSS selector such as `#pricing` to capture just that element. For pages that load late, the Actor can wait a set number of seconds or until an element appears.

Pages longer than 16,384 px are cut there and marked `truncated: true`, so check that field on long documents. The Actor will not get past bot checks and refuses private addresses and login pages.

[Run it on Apify](https://apify.com/goldensky_api/website-screenshot-api)
