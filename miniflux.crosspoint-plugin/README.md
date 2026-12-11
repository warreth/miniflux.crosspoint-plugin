# Miniflux

Read your Miniflux feeds on a CrossPoint reader as clean EPUB digests and single articles.

The reader does the browsing and downloading. A companion bridge does the feed fetching, link expansion, image handling, and EPUB building, so the reader stays fast and the plugin stays small.

## Before you start

- A CrossPoint reader running 2.0.0 RC or a current nightly with the plugin system enabled.
- The [miniflux-epub-bridge](https://github.com/warreth/miniflux-epub-bridge) running on your network, with your Miniflux server connected.
- The reader and the bridge able to reach each other.

## Set up once

1. Open the reader's web page. The address is shown on **File Transfer** (for example `http://crosspoint.local`).
2. Go to **Plugins** and open the **Miniflux** card.
3. Enter the **Bridge URL**, for example `http://192.168.1.50:8080`.
4. If you set a bridge token, enter it too.
5. Tap **Test connection**, then **Save settings**.

The bridge token is optional on a trusted local network. The URL and token are stored in plain text in `config.json` on the SD card; use a token if other people can reach the bridge.

## Use

On the reader, open **Home → Plugins → Miniflux**, then pick a view:

- **Today's Digest**: everything unread from today in one EPUB.
- **Category digests**: one EPUB per enabled Miniflux category.
- **Unread Articles**: one unread article at a time.
- **Starred**: your starred articles.

Press Confirm on an item to download it to `/Miniflux/` on the SD card. Open it from **Library**. When you reach the last page of a downloaded item, it is marked read in Miniflux the next time the reader is online. If you were offline, the reader can join Wi-Fi briefly when you put it to sleep to send that state.

Search is available from the top row of any view and searches your unread articles.

## Optional: fetch today's digest at sleep

The plugin does not download at sleep by default. A sleep download makes the reader join Wi-Fi on every sleep and is capped at 1 MB, which image-rich digests can exceed.

If you want it anyway, add a `sleep.enter` key next to the existing `reader.exit` key inside the `events` object of `device.json` on the SD card:

```json
"sleep.enter": {
  "download": {
    "url": "{cfg.bridge_url}/api/epub/today.epub",
    "headers": { "X-Bridge-Token": "{cfg.bridge_token}" },
    "dest": "/Miniflux/today.epub"
  }
}
```

Keep the `reader.exit` handler. A smaller text-only digest in the bridge makes this fit the 1 MB limit more reliably.

Three caveats: the `/Miniflux` folder is created by the first catalog download (create it or use `/today.epub` if you enable this before any download); Plugin Hub updates replace `device.json`, so re-add the key after an update; and the sleep copy has no `.meta.json` sidecar, so finish tracking and mark-as-read apply only to downloads made from the on-device catalog.

## Troubleshooting

**"Not signed in" on the reader.** No bridge URL is saved yet, or the bridge rejected the saved token. Open the web **Plugins** page, check the card, and save.

**"Token rejected".** The bridge token in the card does not match the bridge. Run **Test connection** to see the exact status.

**"Could not reach the bridge".** The reader cannot reach that address. Check the IP and port, that the bridge is running, and that both devices are on the same network.

**The list is empty.** Check the bridge's web UI: it needs a working Miniflux connection and at least one enabled view.

## Where things live

- Settings: `config.json` in the plugin folder.
- Downloads: `/Miniflux/` on the SD card.
- Mark-as-read data: a `<book>.epub.meta.json` sidecar next to each download.

Deleting `config.json` resets the plugin; the reader will ask you to set it up again.

## Links

- [Miniflux bridge](https://github.com/warreth/miniflux-epub-bridge): run this first.
- [Plugin repository](https://github.com/warreth/miniflux.crosspoint-plugin)
- [CrossPoint](https://github.com/crosspoint-reader/crosspoint-reader)
- [Plugin Hub](https://github.com/crosspoint-reader/crosspoint-plugin-hub)
