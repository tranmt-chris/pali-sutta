# Pali Sutta

A quiet, responsive, read-only Pāli reader/PWA on GitHub Pages. Pages CMS is the only supported administration interface.

## Library

- **Sutta** — Chants first, then the five Nikāyas. Dhammapada is under Khuddaka Nikāya. The Maṅgala, Ratana and Mettā Suttas are listed under Chants, Khuddakapāṭha and Suttanipāta using the same text IDs. These links show the chanting-book edition; source attribution is preserved below. Empty Nikāyas await imported texts.
- **Collections** — curated lists of existing text IDs, created by the admin. The initial list contains all 20 chapters of The Path of Emancipation.
- **Favourite** — separately save individual suttas/chants and whole collections on this device.

The reader hides the library tabs and displays one passage at a time. Tap a word to reveal its dictionary meaning, headword and grammatical information, tap it again to close, tap the page count to jump, or use arrows/swipe to turn a page. The sutta header shows both Pāli and English titles. English passage headings appear above the translation when available. English translation is off by default. The translation switch and dark appearance switch in Reading options take effect immediately, stay open while editing, and save the choice across texts and visits. Text size is also in Reading options. In a collection, the next page after the last passage opens the next text at its first passage; previous page at the beginning opens the previous text at its last passage. When site-wide audio is enabled and a valid recording exists, a compact chanting player appears automatically below the page navigation, paused until the reader presses Play. Start and end buttons jump to the beginning or end of the entire recording (and the corresponding first or last recorded passage when Follow is enabled). Going to the end pauses playback. Playback speed, follow and section repeat are available directly on the player; use its progress slider to seek. Alternative chanting recordings can be selected when available. Split MP3s play in sequence automatically; use reading page navigation to move between files, without a part selector. Playback position drives automatic page turns using the recording's markers.

There is no public audio upload, recording studio, microphone recording, content editor or admin login in this application. Browser storage is used solely for reader preferences, favourites and reading progress. No existing local audio database is read or modified.

## Run locally

```sh
node scripts/build-index.mjs
node --test scripts/sync.test.mjs
python -m http.server 8000
```

Open `http://localhost:8000/`. No packages or backend service are required. GitHub Actions regenerates the index after each commit and deploys to GitHub Pages.

## Pages CMS administration

Open [Pages CMS](https://app.pagescms.org/), sign in with GitHub and select this repository and branch `main`. The `.pages.yml` configuration exposes site settings, the chanting book, Dhammapada, other canonical suttas, curated collections, integrated passage audio fields and editable word guide. Repository write access is required. Public visitors have no CMS or editing controls in the reader.

Texts live under `content/chanting`, `content/dhammapada`, and `content/suttas` with unique stable text IDs and numbered `sections`. Keep section IDs unchanged when editing translations. Set `canonical` (Nikāya, book, reference) to link a text into the Sutta navigation. Dhammapada defaults to KN / Dhammapada. Chanting chapters are also available via Chants.

Collections under `content/collections` contain an ordered list of existing `textId` values. Reuse the original ID instead of duplicating a text. Set `draft: false` to display a collection.

### Edit chanting audio and timestamps in the text itself (admin only)

In Pages CMS open **Chanting book**, **Dhammapada** or **Other canonical suttas**, then open the text.

1. Under **Chanting recording**, enter an optional title and chanter. No per-text publish switch is needed.
2. Expand the passage where the first MP3 begins. In **Start a new audio file**, upload or select that MP3 from the media library.
3. Enter the passage start time in **Start time in current audio**, in minutes:seconds (e.g. `1:41`), hours:minutes:seconds, or seconds. Decimal seconds are accepted. The optional new file duration is in seconds.
4. Expand each following passage and enter its start time beside the Pāli and English. Leave the file field empty to continue the previous file. Leave the timestamp blank if not timed. No section IDs or separate recording entry are needed.
5. For a long text split across MP3s, select the next file in the passage where it starts, then restart timestamps relative to that file. The reader automatically loads the correct file when navigating between parts and plays the next part at the end.
6. Save. Assigning a valid audio file automatically enables the player for that text when site audio is enabled. The workflow verifies audio paths and supplied markers; missing audio assets are skipped with a warning. Playback is available even with no timestamps; automatic page changes occur at supplied markers, or at the start of the next audio part when following is enabled.

To hide audio everywhere, go to **Site settings** and turn off **Enable audio across the site**, then save. The next deployment hides every player (including legacy recordings) without deleting files or timestamps. Turn the setting on again to restore audio. This setting hides the app players, not public MP3 URLs.

Recordings are now managed exclusively within the text entries in Pages CMS. The archived legacy recording files remain in the repository for backward compatibility and backup; the archived Atthavisati entry remains a draft. Preserve existing text and section IDs when editing.

GitHub is public: committed content, including audio and draft JSON, is visible to anyone who visits the repository, although drafts do not appear in the reader index. Confirm recording rights before committing. For large collections of audio, use an HTTPS audio hosting service and set the recording's audio URL accordingly via the JSON source. Valid assigned recordings appear automatically when site audio is enabled. After the final audio part finishes naturally in a collection, the reader opens the next sutta and plays its recording if available; it does not skip unrecorded texts. The horizontal repeat icon cycles directly through Off (default, muted), Repeat current page (highlighted with 1), and Repeat current Sutta (highlighted, all parts). Untimed pages skip the page-repeat mode. Repeat takes precedence over collection autoplay. Follow along with audio (auto-turn page) is enabled by default in Reading options and the reader remembers the preference; the app opens Collections by default. The Options menu on the library and reader provides Download for offline use and Reload app. Inside a collection, Download saves that collection's hosted audio; from the library it saves all hosted recordings. Reading text, translations and dictionary are cached automatically. Downloads share a single cache, survive app updates, and support audio seeking offline. External streams require internet. Browser storage may be cleared by the device or user; open Options to check availability and refresh or remove downloaded audio.



Each passage has an editable `passageName` used for its collapsed Pages CMS label and the reader's Jump to section menu. Existing names were prefilled from the first non-empty Pāli line. Keep the stable passage ID and number even when changing the name. When creating a new passage in Pages CMS, enter a name; the public reader falls back to the first Pāli line if the name is left empty.

## Sources and attribution

*The Path of Emancipation*, compiled by Ven. M. M. Mahaweera Nayaka Thera (late founder of Mangala Vihara Buddhist Temple, Singapore); original translation by Ven. Narada Maha Thera and original English edited by Ven. B. Kassapa Thera. The user-supplied modern devotional adaptation comprises 20 chapters and 149 numbered passages; Pāli and English match the supplied print edition. The book's cover, blanks and pronunciation appendix are not counted as chant chapters.

[Dhammapada, Bhikkhu Sujato](https://suttacentral.net/edition/dhp/pli/ms) and the Mahāsaṅgīti Pāli root text, sourced from [SuttaCentral Bilara data, published branch](https://github.com/suttacentral/bilara-data/tree/published), imported 22 Dec 2026. The English translation is dedicated to the public domain by [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). All 26 chapters and 423 verses are included, with original colophons preserved separately. The canonical locations of the three paritta suttas use the Khuddakapāṭha and Suttanipāta references; the reader reuses the chanting-book transcription, not a second edition.

The dictionary covers all 3,319 distinct Pāli word forms in the initial two books (excluding English editorial directions). 3,078 forms have DPD dictionary entries, including inflected and spelling-normalized forms; 241 joined or variant forms have contextual draft glosses. Ambiguous words offer additional dictionary senses rather than claiming the first sense fits every passage. Existing editable Pages CMS word-guide entries take precedence, and contextual glosses are reviewable. The dictionary is independent of the English translation; no English word matching or highlighting is performed.

The generated dictionary subset is adapted from [Digital Pāḷi Dictionary](https://www.dpdict.net/) (Bodhirasa Bhikkhu and contributors), mobile database release [v0.4.20261124](https://github.com/digitalpalidictionary/dpd-db/releases/tag/v0.4.20261124). The DPD-derived content is licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Pali Sutta is a free, non-commercial project. See [dictionary attribution](content/word-guide/DPD-LICENSE.md) for data details.

When adding new Pāli texts, regenerate the dictionary subset with `python scripts/import-dpd.py /path/to/dpd-mobile.db` after downloading the official release database. The script lists any unresolved forms that need contextual notes. The `contextual.tsv` file contains independent draft glosses, and `words.json` remains the CMS-editable word guide for overrides. The app caches the generated dictionary files for offline reading.
