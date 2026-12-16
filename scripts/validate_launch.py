#!/usr/bin/env python3
"""Validate the generated launch files without fetching or changing live services.

Run after build.py. Uses Python's standard library; Node is used only for an
isolated GA initialization check. Writes launch-report.json and exits nonzero
if any assertion fails. This is a local artifact audit, not a deployment test.
"""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import date, datetime, timezone
from html.parser import HTMLParser
import json
import hashlib
from pathlib import Path
import re
import shutil
import subprocess
import sys
from urllib.parse import parse_qs, unquote, urljoin, urlsplit
import xml.etree.ElementTree as ET


ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
REPORT = ROOT / "launch-report.json"
LEGACY_HOSTS = ("dj-kiyo-mix-archives-naoyaman.mossyelf3.chatgpt.site",)
SITE_PAGES = ("", "archive", "series", "tracks", "about")
IMAGE_SIZE = (1200, 630)


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.meta = defaultdict(list)
        self.links = []
        self.scripts = []
        self.references = []
        self.titles = []
        self._title = None
        self._script = None
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "meta":
            self.meta[attrs.get("property") or attrs.get("name", "")].append(attrs.get("content", ""))
        elif tag == "link":
            self.links.append(attrs)
        elif tag == "title":
            self._title = []
        elif tag == "script":
            self._script = {"attrs": attrs, "text": ""}
            self.scripts.append(self._script)
        for attribute in ("href", "src", "poster"):
            if attrs.get(attribute):
                self.references.append((tag, attribute, attrs[attribute]))
        if attrs.get("srcset"):
            for entry in attrs["srcset"].split(","):
                if entry.strip():
                    self.references.append((tag, "srcset", entry.strip().split()[0]))

    def handle_endtag(self, tag):
        if tag == "title" and self._title is not None:
            self.titles.append("".join(self._title))
            self._title = None
        elif tag == "script":
            self._script = None

    def handle_data(self, data):
        if self._title is not None:
            self._title.append(data)
        if self._script is not None:
            self._script["text"] += data


class Audit:
    def __init__(self):
        self.groups = defaultdict(Counter)
        self.failures = []
        self.pages = []
        self.assets = set()
        self.images = {}
        self.internal_references = 0

    def check(self, group, condition, location, message, **details):
        self.groups[group]["passed" if condition else "failed"] += 1
        if not condition:
            self.failures.append({
                "group": group, "location": str(location), "message": message, **details
            })
        return bool(condition)

    def equal(self, group, actual, expected, location, message):
        return self.check(group, actual == expected, location, message,
                          expected=expected, actual=actual)


def raster_info(path):
    """Read real PNG/JPEG frame dimensions; do not trust filenames or metadata."""
    data = path.read_bytes()
    if data[:8] == b"\x89PNG\r\n\x1a\n" and data[12:16] == b"IHDR":
        if len(data) < 33:
            raise ValueError("Truncated PNG header")
        return "image/png", (int.from_bytes(data[16:20], "big"), int.from_bytes(data[20:24], "big"))
    if data[:2] != b"\xff\xd8":
        raise ValueError("Expected a PNG or JPEG file")
    offset = 2
    frame_markers = {0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7,
                     0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF}
    while offset < len(data):
        if data[offset] != 0xFF:
            raise ValueError("Invalid JPEG marker")
        while offset < len(data) and data[offset] == 0xFF:
            offset += 1
        if offset >= len(data):
            break
        marker = data[offset]
        offset += 1
        if marker in (0xDA, 0xD9):
            break
        if marker in {0x01, 0xD8, *range(0xD0, 0xD8)}:
            continue
        size = int.from_bytes(data[offset:offset + 2], "big")
        if size < 2 or offset + size > len(data):
            raise ValueError("Truncated JPEG segment")
        if marker in frame_markers:
            if size < 8:
                raise ValueError("Invalid JPEG frame")
            height = int.from_bytes(data[offset + 3:offset + 5], "big")
            width = int.from_bytes(data[offset + 5:offset + 7], "big")
            return "image/jpeg", (width, height)
        offset += size
    raise ValueError("No JPEG frame dimensions found")


def main():
    audit = Audit()
    config = json.loads((ROOT / "launch-config.json").read_text(encoding="utf-8"))
    if config.get("renderer") == "catalog":
        import runpy
        return runpy.run_path(str(ROOT / "scripts/check-pages.py"))["main"]()
    base_mixes = json.loads((ROOT / "content/mixes.json").read_text(encoding="utf-8"))
    editions = json.loads((DOCS / "collection-editions.json").read_text(encoding="utf-8"))
    cassette = json.loads((DOCS / "cassette-editions.json").read_text(encoding="utf-8"))
    supplemental = [entry['work'] for entry in (*cassette.values(), *editions.values()) if entry.get('work')]
    mixes = base_mixes + supplemental
    release_dates = json.loads((ROOT / 'content/release-dates.json').read_text())
    public_release_dates = (DOCS / 'release-dates.js').read_text().strip()
    audit.equal('release_dates', json.loads(public_release_dates.splitlines()[0].removeprefix('window.KIYO_RELEASE_DATES=').removesuffix(';')), release_dates, 'docs/release-dates.js', 'One verified date catalog')
    known_date_notes = json.loads((ROOT / 'content/release-date-notes.json').read_text())
    audit.equal('release_dates', json.loads(public_release_dates.splitlines()[1].removeprefix('window.KIYO_RELEASE_DATE_NOTES=').removesuffix(';')), known_date_notes, 'docs/release-dates.js', 'Unresolved date notes match the sources')
    for work_id, item in known_date_notes.items():
        audit.check('release_dates', work_id not in release_dates and all(urlsplit(u).scheme == 'https' for u in item['sources'].values()), work_id, 'Do not promote a disputed date to a release date')
    audit.check('release_dates', set(release_dates) <= {m['id'] for m in mixes}, 'content/release-dates.json', 'All dates have known work IDs')
    for key, entry in release_dates.items():
        val = entry.get('date')
        if val:
            audit.check('release_dates', bool(re.fullmatch(r'[0-9]{4}-[0-9]{2}(?:-[0-9]{2})?', val)), key, 'ISO date with evidence precision')
            date.fromisoformat(val if len(val) == 10 else val + '-01')
        audit.check('release_dates', urlsplit(entry['source']).scheme == 'https' and bool(entry['edition']), key, 'Edition and HTTPS source required')

    def release_key(m):
        entry = release_dates.get(m['id'], {})
        year = entry.get('year', m.get('releaseYear'))
        return entry.get('date', '') or (str(year) if isinstance(year, int) else '')

    newest = sorted(mixes, key=release_key, reverse=True)
    data = (DOCS / "artwork-hires.js").read_text(encoding="utf-8").strip()
    hi = json.loads(data.removeprefix("window.KIYO_ARTWORK=").removesuffix(";"))
    for name, art in hi.items():
        f = DOCS / art['cover'].lstrip('/')
        audit.equal("artwork_hires", hashlib.sha256(f.read_bytes()).hexdigest(), art["sha256"], name, "Published master hash")
        if art.get("exactUserReference"):
            audit.check("artwork_hires", art["kind"] == "original" and art["inputPixels"] == [art["width"], art["height"]] and bool(art.get("referencePhoto")), name, "Owner-supplied exact image takes precedence over size; retain the earlier photo")
        else:
            audit.check("artwork_hires", art["width"] >= art["previousPixels"][0] and art["height"] >= art["previousPixels"][1], name, "Better resolution on both axes")
        html = (DOCS / "mixes" / name / "index.html").read_text()
        if art['kind'] == 'reconstruction':
            audit.check("artwork_hires", 'AIで再現' not in html and 'AI再現' not in html and '元の写真を見る' in html and art['referencePhoto'] in html, name, "No visible treatment label; source photo preserved")
        else:
            audit.check("artwork_hires", art['sourceUrl'] in html, name, "No-JavaScript source credit")
    site_url = config["site_url"].rstrip("/") + "/"
    site_parts = urlsplit(site_url)
    site_origin = (site_parts.scheme, site_parts.netloc)
    base = site_parts.path
    parent_url = config["parent_url"].rstrip("/") + "/"
    measurement_id = config["ga4_measurement_id"]
    by_route = {"mixes/" + mix["id"]: mix for mix in mixes}
    routes = [*SITE_PAGES, *by_route]
    expected_urls = {site_url + (route + "/" if route else "") for route in routes}
    expected_files = {(route + "/" if route else "") + "index.html" for route in routes} | {"404.html"}
    expected_images = {str(Path("assets/og") / ((mix["slug"] if mix else route or "home") + ".jpg"))
                       for route in routes for mix in [by_route.get(route)]}

    audit.equal("inventory", len(base_mixes), 194, "content/mixes.json", "Original record count")
    audit.equal("inventory", len({m['id'] for m in mixes}), len(mixes), "docs/collection-editions.json", "All work IDs must be distinct")
    audit.equal("inventory", len(routes), 199 + len(supplemental), "docs", "Indexable route count")
    audit.equal("inventory", len(expected_urls), 199 + len(supplemental), "docs", "Distinct canonical routes")
    audit.equal("inventory", sorted(str(path.relative_to(DOCS)) for path in DOCS.rglob("*.html")),
                sorted(expected_files), "docs", "HTML output must contain exactly the expected routes and 404")
    audit.check("configuration", site_parts.scheme == "https" and base == "/djkiyo/",
                "launch-config.json", "Production URL must use HTTPS and the /djkiyo/ base")

    def internal(value, context, location, *, allow_parent=False):
        resolved = urlsplit(urljoin(context, value))
        if (resolved.scheme, resolved.netloc) != site_origin:
            return None
        if allow_parent and urljoin(context, value).split("#")[0].split("?")[0].rstrip("/") + "/" == parent_url:
            return None
        audit.internal_references += 1
        if not audit.check("internal_references", resolved.path.startswith(base), location,
                           "Same-origin URL must remain under the app base", url=value):
            return None
        relative = unquote(resolved.path[len(base):])
        target = (DOCS / relative).resolve()
        if not audit.check("internal_references", target.is_relative_to(DOCS.resolve()), location,
                           "Resolved file must remain inside docs", url=value):
            return None
        if target.is_dir() or resolved.path.endswith("/"):
            target /= "index.html"
        if not audit.check("internal_references", target.is_file(), location,
                           "Internal URL must resolve to a generated file", url=value,
                           target=str(target.relative_to(DOCS.resolve()))):
            return None
        audit.assets.add(str(target.relative_to(DOCS.resolve())))
        revisions = parse_qs(resolved.query).get("v")
        if revisions and target.suffix in (".js", ".css"):
            import hashlib
            audit.equal("asset_revisions", revisions, [hashlib.sha256(target.read_bytes()).hexdigest()[:12]],
                        location, "Cached asset revision must match the generated file")
        return target

    def inspect_image(value, context, location, expected_size, expected_type):
        target = internal(value, context, location)
        if target is None:
            return
        try:
            if str(target) not in audit.images:
                audit.images[str(target)] = raster_info(target)
            mime, dimensions = audit.images[str(target)]
            audit.equal("image_dimensions", list(dimensions), list(expected_size), location,
                        "Real image dimensions must match their declaration")
            audit.equal("image_dimensions", mime, expected_type, location, "Real image format")
        except (OSError, ValueError) as error:
            audit.check("image_dimensions", False, location, str(error))

    canonical_values = []
    title_values = []
    for route in [*routes, "404.html"]:
        is_404 = route == "404.html"
        relative = route if is_404 else (route + "/" if route else "") + "index.html"
        canonical = site_url + (route if is_404 else route + "/" if route else "")
        path = DOCS / relative
        if not path.is_file():
            continue
        before = len(audit.failures)
        text = path.read_text(encoding="utf-8")
        page = Page(text)
        mix = by_route.get(route)

        def meta(key):
            values = page.meta.get(key, [])
            audit.equal("metadata", len(values), 1, relative, "Exactly one " + key)
            return values[0] if values else ""

        canonical_links = [link.get("href", "") for link in page.links if link.get("rel") == "canonical"]
        audit.equal("canonical", canonical_links, [canonical], relative, "Canonical must equal the production route")
        audit.equal("metadata", len(page.titles), 1, relative, "Exactly one page title")
        title = page.titles[0] if page.titles else ""
        description = meta("description")
        audit.check("metadata", bool(title and description), relative, "Title and description must be populated")
        audit.check("metadata", "{{APP_BASE}}" not in text, relative, "No unresolved base placeholder")
        robots = meta("robots").split(",")
        if is_404:
            audit.check("not_found", "noindex" in robots and "follow" in robots, relative,
                        "404 must be noindex,follow")
        else:
            audit.equal("metadata", meta("app-base"), base, relative, "Runtime base must match the production path")
            audit.check("metadata", "index" in robots and "noindex" not in robots, relative,
                        "Catalog routes must remain indexable")
            canonical_values.append(canonical_links[0] if canonical_links else "")
            title_values.append(title)
        for tag, attribute, value in page.references:
            internal(value, canonical, relative + " " + tag + "[" + attribute + "]",
                     allow_parent=tag == "a")

        loaders = [script for script in page.scripts
                   if urlsplit(script["attrs"].get("src", "")).netloc == "www.googletagmanager.com"]
        analytics = [script for script in page.scripts
                     if urlsplit(script["attrs"].get("src", "")).path == base + "analytics.js"]
        audit.equal("analytics_tags", len(loaders), 1, relative, "One Google tag loader per page")
        audit.equal("analytics_tags", len(analytics), 1, relative, "One local analytics bundle per page")
        audit.equal("analytics_tags", text.count(measurement_id), 1, relative, "Measurement ID occurs once in HTML")
        if loaders:
            attrs = loaders[0]["attrs"]
            parsed = urlsplit(attrs.get("src", ""))
            audit.equal("analytics_tags", parsed.path, "/gtag/js", relative, "Expected GA loader endpoint")
            audit.equal("analytics_tags", parse_qs(parsed.query).get("id"), [measurement_id], relative, "GA measurement ID")
            audit.check("analytics_tags", "async" in attrs and "data-mina-ga" in attrs, relative,
                        "GA loader must be async and marked for initialization")
        if analytics:
            audit.check("analytics_tags", "defer" in analytics[0]["attrs"], relative, "Analytics bundle must defer")
        json_documents = []
        for script in page.scripts:
            if script["attrs"].get("type") == "application/ld+json":
                try:
                    json_documents.append(json.loads(script["text"]))
                except json.JSONDecodeError as error:
                    audit.check("json_ld", False, relative, "Invalid JSON-LD: " + str(error))

        if not is_404:
            image_path = "assets/og/" + (mix["slug"] if mix else route or "home") + ".jpg"
            og_image = site_url + image_path
            for key, expected in {
                "og:site_name": config["site_name"], "og:type": "website", "og:locale": "ja_JP",
                "og:title": title, "og:description": description, "og:url": canonical,
                "og:image": og_image, "og:image:secure_url": og_image,
                "og:image:type": "image/jpeg", "og:image:width": "1200", "og:image:height": "630",
                "twitter:card": "summary_large_image", "twitter:title": title,
                "twitter:description": description, "twitter:image": og_image,
            }.items():
                audit.equal("social_metadata", meta(key), expected, relative, key + " must match the page")
            image_alt = meta("og:image:alt")
            audit.check("social_metadata", bool(image_alt.strip()), relative, "Social image must have alt text")
            audit.equal("social_metadata", meta("twitter:image:alt"), image_alt, relative, "X and OGP image alt must agree")
            inspect_image(og_image, canonical, relative + " social image", IMAGE_SIZE, "image/jpeg")
            audit.equal("json_ld", len(json_documents), 2 if mix else 1, relative, "Expected JSON-LD document count")
            graphs = [document.get("@graph") for document in json_documents if isinstance(document, dict) and "@graph" in document]
            audit.equal("json_ld", len(graphs), 1, relative, "Exactly one structured-data graph")
            for document in json_documents:
                audit.equal("json_ld", document.get("@context"), "https://schema.org", relative, "JSON-LD context")
            if graphs and isinstance(graphs[0], list):
                graph = graphs[0]
                nodes = {node.get("@id"): node for node in graph if isinstance(node, dict)}
                audit.equal("json_ld", len(nodes), len(graph), relative, "Graph node IDs must be unique")
                website = nodes.get(site_url + "#website", {})
                webpage = nodes.get(canonical + "#webpage", {})
                for key, expected in {"@type": "WebSite", "url": site_url, "name": config["site_name"]}.items():
                    audit.equal("json_ld", website.get(key), expected, relative, "WebSite " + key)
                audit.equal("json_ld", website.get("creator", {}).get("url"), config["parent_url"],
                            relative, "Creator URL must match MINA")
                for key, expected in {
                    "@type": "WebPage" if mix else "CollectionPage", "url": canonical, "name": title,
                    "description": description, "inLanguage": "ja", "dateModified": config["updated_date"],
                    "isPartOf": {"@id": site_url + "#website"},
                    "primaryImageOfPage": {"@type": "ImageObject", "url": og_image, "width": 1200, "height": 630},
                }.items():
                    audit.equal("json_ld", webpage.get(key), expected, relative, "Page JSON-LD " + key)
                if mix:
                    work = nodes.get(canonical + "#work", {})
                    for key, expected in {
                        "@type": "CreativeWork" if mix.get("recordType") == "related" else "MusicPlaylist",
                        "name": mix["title"], "url": canonical, "description": editions.get(mix["id"], {}).get("release", {}).get("synopsis") or mix["synopsis"],
                    }.items():
                        audit.equal("json_ld", work.get(key), expected, relative, "Work JSON-LD " + key)
                    audit.equal("json_ld", webpage.get("mainEntity"), {"@id": canonical + "#work"},
                                relative, "Page must reference its work")
                    if mix.get("artworkReferenceOnly"):
                        audit.check("json_ld", "image" not in work, relative, "Do not present a reference jacket as a definitive image")
                    if mix.get("cover") and not mix.get("artworkReferenceOnly"):
                        upgrade = hi.get(mix["id"])
                        cover = upgrade["cover"] if upgrade and upgrade["kind"] != "reconstruction" else mix["cover"]
                        cover_url = site_url + cover.lstrip("/")
                        audit.equal("json_ld", work.get("image"), cover_url, relative, "Work image must match local jacket")
                        internal(cover_url, canonical, relative + " JSON-LD jacket")
                    breadcrumb = next((doc for doc in json_documents if doc.get("@type") == "BreadcrumbList"), {})
                    items = breadcrumb.get("itemListElement", [])
                    audit.equal("json_ld", [item.get("item") for item in items],
                                [site_url, site_url + "archive/", canonical], relative, "Breadcrumb URLs")
                    audit.equal("json_ld", [item.get("position") for item in items], [1, 2, 3], relative, "Breadcrumb positions")
                elif route in ("", "archive"):
                    item_list = webpage.get("mainEntity", {})
                    items = item_list.get("itemListElement", [])
                    audit.equal("json_ld", item_list.get("numberOfItems"), len(mixes), relative, "Collection item count")
                    audit.equal("json_ld", [(item.get("position"), item.get("name"), item.get("url")) for item in items],
                                [(i + 1, m["title"], site_url + "mixes/" + m["id"] + "/") for i, m in enumerate(newest)],
                                relative, "Collection JSON-LD must preserve every record in release date order")
        else:
            audit.check("not_found", not json_documents, relative, "Standalone 404 has no catalog JSON-LD")
            audit.check("not_found", not any(key.startswith(("og:", "twitter:")) for key in page.meta), relative,
                        "Standalone 404 must not inherit another page's social metadata")

        audit.pages.append({"file": relative, "url": canonical, "indexable": not is_404,
                            "json_ld_documents": len(json_documents), "ga_loaders": len(loaders),
                            "analytics_bundles": len(analytics),
                            "status": "passed" if before == len(audit.failures) else "failed"})

    audit.equal("canonical", len(set(canonical_values)), len(routes), "docs", "Canonical URLs must be unique")
    audit.equal("metadata", len(set(title_values)), len(routes), "docs", "Indexable page titles must be unique")
    audit.equal("images", sorted(str(path.relative_to(DOCS)) for path in (DOCS / "assets/og").glob("*.jpg")),
                sorted(expected_images), "docs/assets/og", "One social image per expected page")

    for css in DOCS.glob("*.css"):
        css_url = site_url + css.name
        for value in re.findall(r"url\(\s*['\"]?([^'\"\s)]+)", css.read_text(encoding="utf-8")):
            internal(value, css_url, str(css.relative_to(ROOT)) + " url()")

    try:
        sitemap = ET.parse(DOCS / "sitemap.xml").getroot()
        namespace = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
        locations = [node.findtext(namespace + "loc") for node in sitemap.findall(namespace + "url")]
        audit.equal("sitemap", sitemap.tag, namespace + "urlset", "sitemap.xml", "Sitemap namespace")
        audit.equal("sitemap", Counter(locations), Counter(expected_urls), "sitemap.xml",
                    "Sitemap must exactly match all canonical routes, without duplicates or 404")
        for node in sitemap.findall(namespace + "url"):
            audit.equal("sitemap", node.findtext(namespace + "lastmod"), config["updated_date"],
                        node.findtext(namespace + "loc"), "Sitemap lastmod")
    except (OSError, ET.ParseError) as error:
        audit.check("sitemap", False, "sitemap.xml", str(error))

    try:
        manifest = json.loads((DOCS / "site.webmanifest").read_text(encoding="utf-8"))
        manifest_url = site_url + "site.webmanifest"
        for key in ("start_url", "scope"):
            audit.equal("manifest", urljoin(manifest_url, manifest.get(key, "")), site_url,
                        "site.webmanifest", key + " must resolve to the app root")
        purposes = set()
        sizes = set()
        for icon in manifest.get("icons", []):
            purposes.update(icon.get("purpose", "any").split())
            dimensions = icon.get("sizes", "").split("x")
            if audit.check("manifest", len(dimensions) == 2 and all(x.isdigit() for x in dimensions),
                           "site.webmanifest", "Manifest icon sizes must be explicit", icon=icon.get("src")):
                size = tuple(map(int, dimensions))
                sizes.add(size)
                inspect_image(icon["src"], manifest_url, "manifest " + icon["src"], size, icon.get("type"))
        audit.check("manifest", {(192, 192), (512, 512)} <= sizes, "site.webmanifest", "Required install icon sizes")
        audit.check("manifest", {"any", "maskable"} <= purposes, "site.webmanifest", "Regular and maskable icons")
    except (OSError, ValueError, KeyError) as error:
        audit.check("manifest", False, "site.webmanifest", str(error))

    try:
        rss = ET.parse(DOCS / "feed.xml").getroot()
        channel = rss.find("channel")
        audit.equal("discovery", channel.findtext("link"), site_url, "feed.xml", "RSS site URL")
        items = channel.findall("item")
        mix_urls = [site_url + route + "/" for route in by_route]
        audit.equal("discovery", Counter(item.findtext("link") for item in items), Counter(mix_urls),
                    "feed.xml", "RSS must include each catalog record once")
        audit.check("discovery", all(item.findtext("guid") == item.findtext("link") for item in items),
                    "feed.xml", "RSS GUIDs must match canonical work URLs")
        robots = (DOCS / "robots.txt").read_text(encoding="utf-8")
        audit.check("discovery", "Allow: " + base in robots and "Sitemap: " + site_url + "sitemap.xml" in robots,
                    "robots.txt", "Robots policy and sitemap must use the production base")
        for name in ("llms.txt", "llms-full.txt"):
            value = (DOCS / name).read_text(encoding="utf-8")
            audit.check("discovery", all(site_url + (route + "/" if route else "") in value for route in SITE_PAGES),
                        name, "LLM guide must link to all main routes")
            if name == "llms-full.txt":
                audit.check("discovery", all(url in value for url in mix_urls), name,
                            "Full LLM guide must link to every catalog record")
        audit.check("discovery", (DOCS / ".nojekyll").is_file(), ".nojekyll", "GitHub Pages static marker")
    except (OSError, ET.ParseError, AttributeError) as error:
        audit.check("discovery", False, "discovery files", str(error))

    text_extensions = {".html", ".js", ".css", ".json", ".webmanifest", ".xml", ".txt", ".svg"}
    scanned = 0
    for path in DOCS.rglob("*"):
        if path.is_file() and path.suffix in text_extensions:
            value = path.read_text(encoding="utf-8")
            scanned += 1
            audit.check("legacy_urls", not any(host in value for host in LEGACY_HOSTS),
                        path.relative_to(ROOT), "Legacy deployment host must not remain in shipped text")

    node = shutil.which("node")
    if audit.check("analytics_initialization", bool(node), "node", "Node is available for the isolated GA smoke check"):
        script = r"""
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[1],'utf8');
const config=JSON.parse(process.argv[2]), id=config.ga4_measurement_id;
function run(hostname,disabled=false) {
  const window={};window['ga-disable-'+id]=disabled;
  const document={title:'Validation',referrer:'https://example.com/source?private=value#hash',
    querySelector:q=>q==='script[data-mina-ga]'?{}:q==='link[rel="canonical"]'?{href:config.site_url}:null,
    addEventListener:()=>{}};
  const location={hostname,origin:'https://'+hostname,href:config.site_url};
  const context=vm.createContext({window,document,location,URL});
  vm.runInContext(source,context);vm.runInContext(source,context);
  return (window.dataLayer||[]).map(args=>Array.from(args));
}
const production=run(new URL(config.site_url).hostname), configs=production.filter(row=>row[0]==='config');
const views=production.filter(row=>row[0]==='event'&&row[1]==='page_view');
assert.equal(configs.length,1);assert.equal(views.length,1);
assert.equal(configs[0][1],id);assert.equal(configs[0][2].send_page_view,false);
assert.equal(views[0][2].page_location,config.site_url);
assert.equal(views[0][2].page_referrer,'https://example.com/source');
assert.equal(run('localhost').length,0);assert.equal(run(new URL(config.site_url).hostname,true).length,0);
process.stdout.write(JSON.stringify({singlePageViewAfterTwoLoads:true,canonicalLocation:true,
  referrerQueryRemoved:true,localPreviewSuppressed:true,optOutSuppressed:true}));
"""
        result = subprocess.run([node, "-e", script, str(DOCS / "analytics.js"), json.dumps(config)],
                                text=True, capture_output=True, timeout=20)
        audit.check("analytics_initialization", result.returncode == 0, "docs/analytics.js",
                    "GA initialization, duplicate guard, canonical location and preview/opt-out guards",
                    output=result.stdout.strip(), error=result.stderr.strip())

    passed = sum(values["passed"] for values in audit.groups.values())
    failed = sum(values["failed"] for values in audit.groups.values())
    report = {
        "schema_version": 1,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "status": "passed" if failed == 0 else "failed",
        "scope": {"mode": "local_generated_artifacts", "site_url": site_url, "output_directory": "docs",
                  "expected_indexable_pages": len(routes), "expected_total_html_pages": len(routes) + 1, "network_checks": False},
        "summary": {"assertions_passed": passed, "assertions_failed": failed,
                    "pages_checked": len(audit.pages), "internal_references_checked": audit.internal_references,
                    "distinct_referenced_files": len(audit.assets), "raster_images_inspected": len(audit.images),
                    "social_images_expected": len(expected_images), "text_files_scanned_for_legacy_hosts": scanned},
        "checks": [{"name": name, "passed": counts["passed"], "failed": counts["failed"]}
                   for name, counts in sorted(audit.groups.items())],
        "pages": audit.pages,
        "failures": audit.failures,
        "not_verified": [
            "Live GitHub Pages availability, HTTP status codes, redirects and cache behavior.",
            "GA4 server receipt or reporting; only local tag wiring and isolated initialization are checked.",
            "Social-network crawler fetches, image rendering and cache refresh.",
            "Search Console submission or indexing.",
            "Interactive browser behavior, visual layout and native share/clipboard permission prompts.",
            "External source-link reachability and content.",
        ],
    }
    REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"status": report["status"], **report["summary"], "report": str(REPORT)}, ensure_ascii=False))
    for failure in audit.failures[:12]:
        print(f"FAIL {failure['group']} {failure['location']}: {failure['message']}", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
