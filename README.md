# Gospel Tube

A free website that shows Christian videos from YouTube in many languages:
worship songs, preaching, street preaching, testimonies and missionary stories,
Christian TV channels, Bible teaching, kids shows and Christian movies.

**Live site:** https://renceabishek.github.io/gospel-tube/

## Features

- **Regional language, automatically:** on a first visit the site shows videos in the visitor's own language,
  using their browser language or, if that is English, their approximate region (for example Tamil Nadu → Tamil,
  Kerala → Malayalam, Brazil → Portuguese). The region lookup uses the free GeoJS service. Visitors can tap
  "Show all languages" or pick any language, and their choice is remembered.
- **Shorts:** a separate full-screen menu for YouTube Shorts. Swipe up and down on a phone; use the arrows or the
  keyboard on a computer.
- **Phone friendly:** the category and language menus stay pinned at the top while you scroll (the search row
  slides away and comes back when you scroll up). Phones get a bottom menu with Home, Shorts, Language and Search,
  a language picker sheet, and the video player stays pinned while you browse "Up next".

## How it works

- `channels.json` is the list of YouTube channels (language, category, name, channel id).
- Every 6 hours GitHub runs `scripts/fetch-videos.mjs`, which reads each channel's public
  YouTube feed (no API key, no cost), and republishes the site with the newest videos.
- The site is plain HTML, CSS and JavaScript (`index.html`, `style.css`, `app.js`). Hosting is free on GitHub Pages.

## Add a new channel (no programming)

1. On GitHub open `channels.json` and click the pencil (Edit) button.
2. Copy one block and change it, for example:
   ```json
   {
     "language": "Tamil",
     "category": "Worship & Songs",
     "name": "Channel name",
     "id": "UCxxxxxxxxxxxxxxxxxxxxxx"
   },
   ```
   Keep the commas between blocks. Use one of these categories:
   `Worship & Songs`, `Preaching & Sermons`, `Street Preaching & Evangelism`,
   `Testimonies & Missions`, `Christian TV`, `Bible Teaching`, `Kids`, `Movies & Series`.
3. To find a channel id: open the channel on YouTube, then **About / More** → **Share channel** → **Copy channel ID**
   (it starts with `UC`).
4. Click **Commit changes**. The site updates by itself in about 2 minutes.

To remove a channel, delete its block (and the comma before or after it).

## Update videos right now

GitHub → **Actions** tab → **Update videos and publish site** → **Run workflow**.

## Note

GitHub pauses scheduled jobs if a repository has no changes for 60 days. If videos stop
updating, open the **Actions** tab and click **Enable workflow** (or edit any file).
