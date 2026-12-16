# DJ KIYO MIXTAPE ARCHIVE

DJ Naoyaman's independent DJ KIYO collection archive. GitHub Pages deployment files are committed under `docs/`.

## Current publishing workflow

The December 16 catalog has 206 distinct works and five collection pages. The 404 page stays out of the index. The deployed data and edition overrides in `docs/` drive both the interactive site and the HTML renderer. See `CATALOG-MAINTENANCE.md` for inputs, per-edition decisions and publication steps.

Run `python -B scripts/build.py` and `python -B scripts/validate_launch.py` with Node.js available. The catalog renderer refreshes the pages, song anchors, feed, sitemap and text indexes. Keep the supplied and restored artwork credits distinct. Check the live Pages deployment after publishing.

## Original collection coverage

The 2026-12-12 collection edition includes **194 individual catalog pages** plus the homepage, archive, series, track index and about pages.

- All **192 distinct album labels** in the supplied collection list (所蔵リスト) are represented one-to-one.
- All **3,862 source rows** appear exactly once: **3,785 track entries** and **77 recording-file entries**. These are catalog entries, not a claim of 3,862 identified songs.
- The 192 source records comprise 181 provisional mix records and 11 related-work records. Two previously researched releases absent from the workbook are retained, for 183 mix records and 11 related-work records in total.
- All eight previous page IDs and researched content remain. The six source aliases were attached to their existing pages; similar source album labels were not silently merged.
- 149 pages have real source-attributed artwork. The remaining 45 pages show a clearly labeled typography placeholder.
- 3,016 named artist/title entries are eligible for the track index and WhoSampled search. Unknown tracks, structural entries and whole-mix files remain visible on their individual pages.

## Original source and import

- `content/mixes.json` is the original collection import including tracklists, recording logs, editorial notes, source rows and attribution.
- `content/catalog-provenance.json` contains original workbook identity and coverage audit records. The workbook itself and its unrelated personal metadata are not shipped.
- `content/researched-mixes.json` preserves the original eight-record researched baseline.
- `content/early-mix-sources.json`, `content/artwork-sources.json` and `content/expanded-artwork-sources.json` retain public research and artwork provenance.
- `content/artwork-refresh-sources.json` records the 2026-12-12 artwork refresh, including exact source pages, image assets, editions, hashes, image dimensions, and unresolved items.
- `src/shell.html` is the page shell.
- `docs/app.js` and `docs/styles.css` implement navigation, search, record types, pagination and details.
- `docs/gallery.js` and `docs/gallery.css` implement the scrolling title/rotating-jacket homepage.
- `scripts/build.py` builds all routes and the data bundle, validates unique source-row coverage, track anchors and image existence, and emits per-page metadata, breadcrumbs, a sitemap and a no-JavaScript reading fallback.

Run `python scripts/build.py` after editing the catalog or shell. No dependency installation, external API, database or secret is required. The committed catalog and artwork are sufficient to rebuild.

The one-time `scripts/import_catalog.py <normalized-source-json>` importer consumes the normalized source catalog and retains the existing researched baseline. Re-running it replaces later catalog enrichment, so use it deliberately. `scripts/enrich_artwork.py --official <json> --classic <json>` attaches verified downloaded source images from metadata files containing `localImagePath`. Routine editing does not require either import step.

## Editorial distinctions

The source's year column is personal catalog metadata, not automatically an official release year. `yearBasis` distinguishes researched year information from catalog years and missing years. A dated artwork edition does not automatically establish the date or format of the user's own recording.

Track order imported from the workbook is labeled as source-list order. Whole-side, full-mix, part, remaster and GAINED files are kept separately under Recording Log. Numeric artist values such as 213, 112 and 1982 are preserved as strings; ambiguous or corrupt cells remain marked for checking. Unknown times, versions, durations, release dates and physical formats are not inferred from Excel time values or the genre value `Mix Tape`.

The two early-release essays adapt DJ Naoyaman's existing note articles. Six researched release introductions remain attributed to their published product pages. New collection notes describe what is actually present in the source list; they do not claim new listening or invented track identifications. For researched editions supplemented with workbook tracks, the relationship between the two versions is explicitly marked as awaiting comparison.

WhoSampled direct URLs and verified sample references from the previous edition remain intact. Search links are generated only for sufficiently identified artist/title records, and are not claims of a confirmed sampling relationship. WhoSampled target page contents were not accessible during the initial research. Original sample claims retain separate public reference links.

Artwork is copied without editing. The displayed edition, reissue differences and image source are recorded on the relevant pages. Barlow Condensed is distributed under the SIL Open Font License in `docs/assets/FONT-LICENSE.txt`.

The artwork refresh replaces 67 existing images and adds 73 images, covering 140 catalog pages. Diskunion and WENOD provide 119 of the selected images; official label/designer sources and matching collector photographs supply the remainder. Clean original artwork is preferred over a larger but darker, signed, or otherwise less representative photograph. White areas intrinsic to a cover or paper sleeve are preserved. Nine existing images remain pending a verified replacement, and 45 records still lack a confirmed cover. No release dates, formats, tracklists, or recording metadata were changed by this refresh.

Real artwork now reaches the edges of its display frame in archive cards, series listings, and detail pages. Native image proportions are retained. Browser review confirmed the new local assets load in the horizontal gallery and that a 390px mobile detail view has no added image-frame padding, with its source credit visible.

## Brand assets

The approved C / Editorial logo uses outlined Inter letterforms in self-contained SVGs under `docs/assets/brand/`. The header and footer use the horizontal lockup at 280 CSS pixels, the compact lockup at 240 pixels on viewports up to 760 pixels, and the wordmark at 180 pixels up to 360 pixels. White assets are used on the dark gallery and black assets on the light reading pages. Favicons, Apple Touch Icon and manifest icons use the same approved mark.

## Interaction and validation

The homepage follows the supplied visual reference with a black field, quiet vertical rules, and a compact, left-aligned title/date index. At a 390px viewport titles are 17px, the secondary date line is 12px, and records are spaced at 70px. Verified release years, uncertain source-year disagreements and personal catalog years retain distinct labels. No month/day is invented where the canonical date is missing.

Seven reusable jacket sleeves form one horizontal row. Scroll position drives only horizontal/depth translation and Y-axis rotation; there is no vertical displacement or diagonal spin. The list supports native vertical scrolling, free-area horizontal dragging/swiping, horizontal wheel input, directional keys, Home/End and motion pause. The initial NEO COMFORT 14 selection shows the neighboring sleeve as well as the featured cover. Titles link directly to detail pages. Reduced motion preserves the horizontal layout with immediate selection changes.

Browser QA verified desktop and 390px/320px mobile layouts, the title/date alignment, no horizontal page overflow, menu navigation, horizontal dragging, all visible sleeve centers at the same height, and paused navigation to record 183.

Archive pages show 40 records at a time. The track index shows 60 artist/title combinations at a time. Search includes album labels, mix artist, track names, artists and recording filenames. Filters, sorting and pagination are reflected in the URL.

Validation completed for 192/192 source album labels and 3,862/3,862 rows, all 194 detail routes, unique track anchors, and every referenced local artwork asset. Browser review covered archive pagination through the final page, recording-credit search, track-index deep links and WhoSampled controls, gallery endpoints and pause, 390-pixel mobile layouts and long-title fit. The later horizontal-gallery revision has its separate checks described above. 

## Initial launch package (historical)

Published site: https://djnaoyaman.github.io/djkiyo/

GitHub Pages uses `main` / `docs`; `.nojekyll` keeps the committed pages and files intact. The owner approved public source visibility on 2026-12-12, and the repository and site are public. The initial deployment completed successfully at commit `0ab4292537c340e3a529e8906ff2c7077e9c49a7`.

The live launch audit checked 578 URLs against the committed source with no mismatches: 199 indexable HTML pages, the custom 404 page, 199 social images, 178 referenced assets and one intentionally missing URL. The missing URL returned a real HTTP 404 with the custom page. Search-to-track navigation was also checked in the live browser. This verifies the archive and its own assets; external search indexing and analytics receipt are separate checks.

The header's DJ Naoyaman credit, the homepage and mobile menus, reading-page footers and no-JavaScript content link back to MINA. The MINA project listing is recorded in [integration PR #32](https://github.com/djnaoyaman/djnaoyaman.github.io/pull/32). The original preparation patch under `integration/mina/` is retained as a historical record and must not be reapplied to the current MINA source.

- Every indexable page has a unique title, description, canonical URL, OGP/X Card and JSON-LD.
- The 199 initial social cards were 1200×630 JPEGs. Their legacy generator is `scripts/generate_og.py`; this optional asset task uses Pillow, Inkscape, Inter and Noto Sans CJK JP.
- SVG/ICO favicons, Apple Touch Icon, Android and maskable icons, and a scoped manifest use the approved C identity.
- Safari pinned tabs use the approved transparent monochrome symbol. The manifest includes a description, and About offers a brief bookmark/home-screen guide.
- Every HTML page, including 404, declares CSP and a referrer policy. Local assets and the required Google Analytics endpoints are allowed; viewport and safe-area spacing cover reading pages and gallery controls.
- `sitemap.xml`, `robots.txt`, `feed.xml`, `llms.txt`, `llms-full.txt` and an independent `noindex,follow` 404 page are included.
- The archive now uses the dedicated Google tag `G-S4MXG0VK42` in the shared head. The custom interaction events use canonical URLs and omit search input. Verify receipt in the corresponding GA4 property separately.
- Individual works offer native sharing with a copy-link fallback. Sharing occurs only when a visitor clicks the button.
- Runtime routes, static links, CSS fonts and metadata support the `/djkiyo/` subpath.
- Search Console submission and social-network card cache retrieval have not been performed.

`launch-config.json` holds the target URL and update date. Run `python scripts/build.py` and `python scripts/validate_launch.py` before committing an update. The content is an independent archive; source attribution and uncertainty labels must be retained.

### Verified cassette editions

`docs/cassette-editions.json` records independently reviewed cassette editions and track positions, keyed by existing work ID. Do not substitute a CD, an unspecified edition, an incomplete side, or an audio-file inventory. The source `content/mixes.json` is not overwritten. Preserve the collection's source rows, original notes, and artwork attribution. Only use the star for a published complete list, with a link to the exact Discogs release. Initial review: `Primitivism`, Royalty ROYALTY007, A19 + B13, Discogs r10245084. Existing cassette reissues remain unverified until the exact release is confirmed.

### Owned digital tracklist records

`docs/collection-editions.json` keeps owner-provided numbered tracklists separate from the Discogs cassette lane. Completeness of provided item numbering does not justify a star when release tracklists differ. NEO COMFORT 14 has 27 entries (26 and 27 share a title, with differing durations). No private library timestamps, upload state or audio is published.

### High-resolution artwork

Original, edition-matched labels or publisher photographs take priority. The high-resolution source and edition metadata are recorded separately in `docs/artwork-hires.js`. Originals are kept at source pixel dimensions (WebP copies where appropriate); smaller displays may load a 640-pixel rendition. Each detail page offers its full-size version. Two photo-based reference jackets retain links to their source photographs; artwork provenance remains in the source ledger. They are not used as original jackets in structured metadata. The previous files and the track and recording data are preserved.

`CLUTTER PACK Vol.2 '26 Summer Edition` is a supplemental work keyed by its own stable ID, with 27 entries in the order of the owner's provided table. The CD RYTMC-087 and download RCMD-075 are separate official editions. An external CD listing differs at entry 18; the supplied title is kept and no completion star is shown. The original `content/mixes.json` and its generated data bundle remain unchanged.
