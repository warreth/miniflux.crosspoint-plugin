# Miniflux for CrossPoint

Read your Miniflux feeds on your CrossPoint e-reader.

Unread articles and categories arrive as clean EPUB books. Open one from your Library and read it like any other book. Finish it, and the articles are marked read in Miniflux.

## What you get

- **Today's Digest**: everything unread from today in one book.
- **Category digests**: one book per Miniflux category.
- **Unread Articles** and **Starred**: single articles, one at a time.
- **Mark as read**: finishing a book marks its articles read in Miniflux.
- **Search**: find unread articles on the device.

Books download to `/Miniflux/` on the SD card.

## Install

1. **Run the bridge.** Follow [miniflux-epub-bridge](https://github.com/warreth/miniflux-epub-bridge) and connect it to your Miniflux server.
2. **Add the plugin.** Use [Plugin Hub](https://github.com/crosspoint-reader/crosspoint-plugin-hub) on the reader, or copy `miniflux.crosspoint-plugin/` to `/.crosspoint/plugins/miniflux/` on the SD card.
3. **Connect.** Open the reader's web page → **Plugins** → **Miniflux**, enter the bridge address, test the connection, and save.

Step-by-step help, options, and troubleshooting: [plugin guide](miniflux.crosspoint-plugin/README.md).

## Requirements

- CrossPoint 2.0.0 RC or a current nightly with SD plugins enabled.
- The [bridge](https://github.com/warreth/miniflux-epub-bridge) running and connected to Miniflux.
- Reader and bridge on the same network, or the bridge reachable over HTTPS.

## How it works

A small companion bridge fetches your feeds and builds the EPUB files. The reader only downloads ready books, so browsing stays fast.

Prefer to fetch today's digest automatically when the reader sleeps? See [the opt-in guide](miniflux.crosspoint-plugin/README.md#optional-fetch-todays-digest-at-sleep).

## For maintainers

This repository is laid out for Plugin Hub discovery. To publish a release:

1. Add the repository topic **`crosspoint-plugin`**.
2. Push the version tag:

```bash
git tag v1.0.0
git push origin v1.0.0
```

The release workflow validates the plugin, builds `miniflux-1.0.0.crosspoint-plugin.zip`, and publishes a GitHub Release. The tag must match the version in `manifest.json`.

## Links

- [Miniflux bridge](https://github.com/warreth/miniflux-epub-bridge): run this first.
- [Plugin Hub](https://github.com/crosspoint-reader/crosspoint-plugin-hub)
- [CrossPoint](https://github.com/crosspoint-reader/crosspoint-reader)

## License

MIT. See [LICENSE](LICENSE).
