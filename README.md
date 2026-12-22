# Pali Sutta — Read & Chant

A responsive, buildless Pāli web app/PWA, designed for GitHub Pages and Pages CMS. No separate content administration backend is required.

## Contents

- The Path of Emancipation: all 20 chanting chapters, 149 numbered passages with paired Pāli/English from the supplied PDF edition.
- Dhammapada: all 26 chapters and 423 verses, with the Mahāsaṅgīti Pāli text and Bhikkhu Sujato's public-domain English translation from SuttaCentral. The closing colophons are separate from the verse text.
- Draft word guide: 176 previously prepared entries. This is not an exhaustive dictionary, and glosses should be checked in context.

## Run locally

```sh
node scripts/build-index.mjs
python -m http.server 8000
```

Open `http://localhost:8000/`. Use HTTPS in production for microphone recording and PWA features. No packages or backend service are required.

## Reading and chanting

Browse collections, jump to any section, toggle English, resize text, save favourites, and resume the last passage. Exact word forms with entries in the editable word guide are dotted-underlined; unknown forms show an honest unannotated notice. The app displays one original passage/verse per page. The service worker caches reading content; audio playback generally requires a network connection unless a recording was saved locally.

## Pages CMS

1. Open [Pages CMS](https://app.pagescms.org/), connect GitHub, select this repository and its `main` branch.
2. The `.pages.yml` configuration exposes Chanting Book, Dhammapada, recordings, audio uploads, and the word guide. The editor can add/edit Pāli, translations, titles, and timestamp data. Preserve stable text/section IDs when editing existing content.
3. Each text is stored in a JSON file under `content/chanting` or `content/dhammapada`. Individual verses are ordered in `sections`. Keep a stable ID for any verse referenced by synchronized recordings.
4. A GitHub Actions workflow regenerates `content/index.json` for deployment after every push, including CMS edits. If testing locally after CMS edits, use `node scripts/build-index.mjs`.

## Add a recording

Published and local recordings deliberately stay separate from the texts. There are currently no supplied audio recordings or pre-filled timestamps. The reader can use actual uploaded or microphone-recorded audio once markers are created.

1. Open **Chanting Studio** in the footer, or use **Add recording** in a reader.
2. Choose the text (e.g. Maṅgala Suttanta). Upload an audio file or record using the microphone (requires permission). With microphone recording, mark each new section while chanting, or stop recording and mark via playback afterward.
3. Play or seek to each passage's start, press **Mark current time**, then advance to the next passage. Select existing markers for adjustments; use ±0.5 seconds or clear a marker. Markers must progress in chronological order. Parallel recordings of the same text can have independent timings.
4. **Save on this device** persists the audio and timing metadata in IndexedDB for personal use. It does not upload anything. Return to the reader to preview actual playback, automatic page turning, seeking, speed and repeat controls.
5. **Export for Pages CMS** downloads the audio file and its timing JSON. To publish, upload the audio into `assets/audio/` using Pages CMS or GitHub, and add the JSON file to `content/recordings/` in GitHub. Alternatively create a recording entry in Pages CMS and enter the JSON's fields and markers. Ensure the `audio` path matches the file, and set `draft: false` when reviewed. The next deployment builds the index.
6. If many or large recordings are needed, use an HTTPS audio hosting service (e.g. Cloudflare R2) instead of growing the Git repository. Set the recording's `audio` URL accordingly in its JSON file. Confirm audio hosting permission before publication.

Recording schema:

```json
{
  "id": "mangala-example",
  "title": "Chanting recording",
  "textId": "mangala-sutta",
  "speaker": "Chanter name",
  "audio": "assets/audio/mangala-example.mp3",
  "duration": 100,
  "draft": false,
  "markers": [
    {"sectionId": "pe-090", "start": 0},
    {"sectionId": "pe-091", "start": 12.5}
  ]
}
```

These timestamps are schema examples only, not an actual synchronized recording. Partial marker lists are allowed: auto-follow changes only at marked sections. Section identifiers are stable; the source numbers are preserved. Published audio files are not automatically downloaded for offline playback.

## Source and attribution

*The Path of Emancipation*, compiled by Ven. M. M. Mahaweera Nayaka Thera (late founder of Mangala Vihara Buddhist Temple, Singapore); original translation by Ven. Narada Maha Thera and original English edited by Ven. B. Kassapa Thera. Data transcribed from the supplied `The-Path-of-Emancipation-A6-Modern-Print-Ready.pdf`, with the user-authorized modern English adaptation. Original numbered passages and line order are kept; line wrapping reflects the print edition. For subsequent public re-use, observe the rights in that edition. The book's decorative blanks, cover and pronunciation appendix are not counted as chant chapters.

[Dhammapada, Bhikkhu Sujato](https://suttacentral.net/edition/dhp/pli/ms) and the Mahāsaṅgīti Pāli root text, sourced directly from [SuttaCentral Bilara data, published branch](https://github.com/suttacentral/bilara-data/tree/published), imported 22 Dec 2026. Translations created in Bilara are dedicated to the public domain by [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Source verse and chapter numbers retained. This is an ordinary reader, not a training dataset or AI text-processing feature.

## Privacy and deployment

This app does not call any external AI APIs, capture microphone audio without your explicit recording action, or transmit local recordings. Saved texts, theme preferences and reading progress stay in local browser storage. Recording uploads made in the public GitHub repository become public.

For GitHub Pages, select **Settings → Pages → Source → GitHub Actions** and allow the workflow above to deploy. Changes in Pages CMS commit to GitHub and trigger the same deployment.
