# Miniflux for CrossPoint

Read your Miniflux feeds on a CrossPoint e-reader as clean EPUB digests and single articles.

The reader browses and downloads. A small companion bridge does the feed fetching, link expansion, image handling, and EPUB building, so the reader stays fast and the plugin stays tiny.

<p align="center"><img src="docs/miniflux-views.png" alt="Miniflux views on a CrossPoint reader: Today's Digest, Tech Digest, Unread Articles, Starred" width="300"></p>

## What you get

- **Today's Digest**: everything unread from today in one EPUB.
- **Category digests**: one EPUB per enabled Miniflux category.
- **Unread Articles** and **Starred**: single articles, one at a time.
- **Mark as read**: finishing a downloaded item marks its entries read in Miniflux.
- **Search**: find unread articles from the on-device catalog.

Downloads land in `/Miniflux/` on the SD card and open like any other book.

## Quick start

1. **Run the bridge.** Follow [miniflux-epub-bridge](https://github.com/warreth/miniflux-epub-bridge) and connect it to your Miniflux server.
2. **Install the plugin.** Use [Plugin Hub](https://github.com/crosspoint-reader/crosspoint-plugin-hub) on the reader, or copy `miniflux.crosspoint-plugin/` to `/.crosspoint/plugins/miniflux/` on the SD card.
3. **Set the address.** Open the reader's web page → **Plugins** → **Miniflux**, enter the bridge URL, test the connection, and save.

<img src="docs/miniflux-settings.png" alt="The Miniflux settings card in the CrossPoint web UI" width="720">

Full setup and troubleshooting live in [the plugin README](miniflux.crosspoint-plugin/README.md).

## Requirements

- CrossPoint 2.0.0 RC or a current nightly with SD plugins enabled.
- A running [miniflux-epub-bridge](https://github.com/warreth/miniflux-epub-bridge).
- Reader and bridge on the same network, or a bridge reachable over HTTPS.

The plugin declares three firmware capabilities: named lists, dynamic list mapping, and encoded item fields. It does not check firmware names or fork names.

## How it works

```text
Miniflux → bridge (Go, Docker) → ready .epub → CrossPoint reader
                                   ├─ config.json: bridge URL + optional token
                                   ├─ X-Bridge-Token header
                                   └─ .meta.json sidecar → mark-read on finish
```

- `device.json` declares the on-device lists, catalog, download, sidecar, and `reader.exit` event.
- `plugin.js` is a settings card only. It saves `config.json` and tests `/api/health` through the reader's relay.
- The bridge answers `/api/lists`, `/api/catalog`, `/api/epub/{id}.epub`, and `/api/mark-read`. No feed parsing or EPUB building happens in JavaScript.

The finish signal is the firmware's `reader.exit` event with `end_percent == 100`; the bridge ignores earlier exits. If the reader was offline, it can join Wi-Fi briefly at sleep to deliver the queued finish. Delivery is at-least-once, so the bridge deduplicates on the event id.

### Optional: fetch at sleep

A sleep download is off by default because it makes the reader join Wi-Fi on every sleep and is capped at 1 MB. If you want it, add the handler from the [plugin README](miniflux.crosspoint-plugin/README.md#optional-fetch-todays-digest-at-sleep) to `device.json` on the SD card.

## Publishing to Plugin Hub

This repository is laid out for automatic Plugin Hub discovery:

- one direct-child payload: `miniflux.crosspoint-plugin/`
- `manifest.json` name matches the folder and version `1.0.0`
- `DETAILS.md`, `README.md`, and an explicit `files` list
- `.github/workflows/release.yml` validates the payload and builds a clean release ZIP on `v*` tags

Two steps must be done in GitHub:

1. Add the repository topic **`crosspoint-plugin`**.
2. Create and push the release tag **`v1.0.0`**. The workflow publishes a non-draft, non-prerelease release with `miniflux-1.0.0.crosspoint-plugin.zip` and `SHA256SUMS`.

```bash
gh repo edit --add-topic crosspoint-plugin
git tag v1.0.0
git push origin v1.0.0
```

The repository must be public. The workflow refuses a tag that does not match the manifest version. Plugin Hub reads the immutable tag and refreshes its catalog every three hours; a manual refresh is available to Plugin Hub maintainers.

## Repository layout

```text
.
├── miniflux.crosspoint-plugin/   # installable payload, nothing else
│   ├── manifest.json
│   ├── device.json
│   ├── plugin.js
│   ├── README.md
│   └── DETAILS.md
├── scripts/
│   ├── validate-plugin.mjs
│   └── package.mjs
└── .github/workflows/release.yml
```

## Development checks

```bash
node scripts/validate-plugin.mjs
node scripts/package.mjs
unzip -l private/dist/miniflux-1.0.0.crosspoint-plugin.zip
```

`package.mjs` writes to `private/dist/` by default; that folder is gitignored. Both scripts are dependency-free.

## Companion repository

The bridge is a separate project: [miniflux-epub-bridge](https://github.com/warreth/miniflux-epub-bridge). It owns Miniflux API access, full-text extraction, image processing, and EPUB generation.

## License

MIT. See [LICENSE](LICENSE).
