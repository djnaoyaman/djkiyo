"""Offline checks for the published HTML. Optional --paths supplements a sparse checkout."""
import argparse
import base64
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import re
import sys
from collections import Counter, defaultdict
from urllib.parse import urljoin, urlsplit, unquote
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
CONFIG = json.loads((ROOT / "launch-config.json").read_text(encoding="utf-8"))
SITE = CONFIG["site_url"]
BASE = urlsplit(SITE).path
TAG = "https://www.googletagmanager.com/gtm.js?id=" + CONFIG["gtm_container_id"]


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.meta, self.links = defaultdict(list), defaultdict(list)
        self.head, self.capture = False, None
        self.scripts, self.anchors, self.ids, self.titles = [], [], [], []
        self.pictures, self.picture_links = [], set()
        self.review_images = []
        self.in_work = True
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get("id") == "related":
            self.in_work = False
        if self.in_work and tag == "img":
            src = a.get("src") or a.get("data-store-photo", "")
            if "data-review-art" in a:
                self.review_images.append((urljoin(SITE, src), a.get("alt", "")))
            elif "/assets/brand/" not in src and a.get("aria-hidden") != "true":
                self.pictures.append((urljoin(SITE, src), a.get("alt", "")))
        if self.in_work and tag == "a" and a.get("href", "").startswith(BASE + "assets/"):
            self.picture_links.add(urljoin(SITE, a["href"]))
        if tag == "head":
            self.head = True
        if tag == "script":
            self.capture = []
            self.scripts.append((a, self.head, self.capture))
        if self.head:
            if tag == "title":
                self.capture = []
                self.titles.append(self.capture)
            if tag == "meta":
                self.meta[a.get("name") or a.get("property") or a.get("http-equiv")].append(a.get("content", ""))
            if tag == "link":
                self.links[a.get("rel")].append(a.get("href", ""))
        if tag == "a" and "#track-" in a.get("href", ""):
            self.anchors.append(a["href"])
        if a.get("id", "").startswith("track-"):
            self.ids.append(a["id"])

    def handle_endtag(self, tag):
        if tag == "head":
            self.head = False
        if tag in ("script", "title"):
            self.capture = None

    def handle_data(self, data):
        if self.capture is not None:
            self.capture.append(data)


def jpeg_size(file):
    """Read the SOF segment from a local JPEG, including progressive JPEGs."""
    raw = file.read_bytes()
    if raw[:2] != b"\xff\xd8":
        return
    pos = 2
    while pos + 9 <= len(raw) and raw[pos] == 255:
        marker = raw[pos + 1]
        if marker in (0xC0, 0xC1, 0xC2):
            return int.from_bytes(raw[pos+7:pos+9], "big"), int.from_bytes(raw[pos+5:pos+7], "big")
        if marker in (0xDA, 0xD9):
            return
        pos += 2 + int.from_bytes(raw[pos+2:pos+4], "big")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--paths", type=Path, help="One repository-relative docs/... path per line")
    args = parser.parse_args()
    extra = set(args.paths.read_text(encoding="utf-8").splitlines()) if args.paths else set()
    errors, index_links, schema_links = [], [], []
    titles, descriptions, images, track_ids, pages, works = {}, {}, {}, set(), set(), set()
    checked_images = 0
    image_pages = {}
    image_text = json.loads((DOCS / "image-descriptions.json").read_text(encoding="utf-8"))
    described = {site_path for group in image_text.values() for site_path, label in group.items() if label.strip()}

    def check(ok, message):
        if not ok:
            errors.append(f"{route}: {message}")

    def asset(src):
        u = urlsplit(urljoin(SITE, src))
        name = unquote(u.path[len(BASE):])
        if not u.path.startswith(BASE) or u.netloc != urlsplit(SITE).netloc or ".." in Path(name).parts:
            errors.append(f"{route}: expected local asset {src}")
            return None
        f = DOCS / name
        check(f.is_file() or "docs/" + name in extra, "missing asset " + name)
        return f if f.is_file() else None

    def unique(table, value, kind):
        check(value and value not in table, f"empty or duplicate {kind} (also {table.get(value)})")
        table[value] = route

    for file in sorted(DOCS.rglob("*.html")):
        route = file.relative_to(DOCS).as_posix()
        url = SITE + route.removesuffix("index.html")
        html = file.read_text(encoding="utf-8")
        p = Page(html)
        m = p.meta
        loaders = [(a, head) for a, head, _ in p.scripts if "googletagmanager.com" in a.get("src", "")]
        check(not loaders, "No Google tag before consent")
        js = [(head, "".join(parts)) for a, head, parts in p.scripts if not a.get("src") and a.get("type") != "application/ld+json"]
        check(not any(re.search(r"gtag\s*\(|dataLayer",source) for _,source in js), "No inline GA bootstrap")
        check(not re.search(r"G-S4MXG0VK42|G-PT03XG7KQR|GTM-KVMVTK4K|G-H8FLV1B8H1|GTM-5C8NB8QH", html), "No direct or legacy analytics ID in HTML")
        csp = ";".join(m["Content-Security-Policy"])
        policy = next((x.split() for x in csp.split(";") if x.strip().startswith("script-src ")), [])
        check("https://www.googletagmanager.com" in policy and "'unsafe-inline'" not in policy and "'unsafe-eval'" not in policy, "Scoped Google script CSP")
        runtime=[(a,h) for a,h,_ in p.scripts if urlsplit(a.get("src","")).path == BASE+"analytics.js"]
        check(len(runtime)==(0 if route=="404.html" else 1), "One deferred local consent loader, except 404")
        if runtime:
            check(runtime[0][1] and "defer" in runtime[0][0], "Deferred consent loader in head")
            check(runtime[0][0]["src"]==BASE+"analytics.js?v="+hashlib.sha256((DOCS/"analytics.js").read_bytes()).hexdigest()[:12], "Consent loader asset revision")
        check(html.count(" data-mina-consent ")== (0 if route=="404.html" else 1), "Consent affordance on public pages only")
        for _, source in js:
            digest = base64.b64encode(hashlib.sha256(source.encode()).digest()).decode()
            check(f"'sha256-{digest}'" in policy, "inline script blocked by CSP")
        for rel in ("icon", "apple-touch-icon", "manifest"):
            check(p.links[rel], "missing " + rel)
            for src in p.links[rel]:
                asset(src)
        robots = ",".join(m["robots"]).lower()
        check(("noindex" in robots) == (route == "404.html"), "robots policy")
        if route == "404.html":
            continue
        pages.add(url)
        check(p.links["canonical"] == [url], "canonical URL")
        check(len(p.titles) == 1, "one title")
        unique(titles, "".join(p.titles[0]).strip() if p.titles else "", "title")
        for key in ("description", "og:type", "og:site_name", "og:title", "og:description", "og:image", "og:image:alt",
                    "twitter:title", "twitter:description", "twitter:image", "twitter:image:alt"):
            check(len(m[key]) == 1 and m[key][0].strip(), "missing or duplicate " + key)
        unique(descriptions, " ".join(m["description"]).strip(), "description")
        check(m["og:url"] == [url], "og:url")
        check(m["twitter:card"] == ["summary_large_image"] and m["twitter:image"] == m["og:image"], "X card")
        check(m["og:image:width"] == ["1200"] and m["og:image:height"] == ["630"], "OG dimensions")
        if m["og:image"]:
            src = m["og:image"][0]
            check(src.startswith(SITE), "absolute OG URL")
            unique(images, urlsplit(src).path, "social card")
            f = asset(src)
            if f:
                check(jpeg_size(f) == (1200, 630), f"invalid social image {f.name}")
                checked_images += 1
        nodes = []
        for a, head, parts in p.scripts:
            if a.get("type") != "application/ld+json":
                continue
            try:
                obj = json.loads("".join(parts))
                check(obj.get("@context") == "https://schema.org", "JSON-LD context")
                nodes.extend(obj.get("@graph", [obj]))
            except (ValueError, AttributeError) as e:
                check(False, f"invalid JSON-LD {e}")
        check(any(n.get("url") == url and n.get("@type") in ("WebPage", "CollectionPage", "AboutPage", "ProfilePage", "ItemPage", "SearchResultsPage") for n in nodes), "canonical page JSON-LD")
        if route.startswith("mixes/"):
            works.add(url)
            check(len(set(p.ids)) == len(p.ids), "duplicate track IDs")
            track_ids.update(url + "#" + i for i in p.ids)
            work = next((n for n in nodes if n.get("@id") == url + "#work"), None)
            check(work and work.get("name"), "work schema")
            title = (work or {}).get("name", "")
            def matches(value):
                return title in value and "dj kiyo" in value.casefold()
            page = next((n for n in nodes if n.get("@id") == url + "#webpage"), {})
            primary = page.get("primaryImageOfPage", {})
            pictures = [primary] + [i for i in page.get("image", []) if i.get("contentUrl")] if primary else []
            sources = [i.get("contentUrl", "") for i in pictures]
            actual = {src for src, _ in p.pictures if src.startswith(SITE)} | p.picture_links
            # A personal illustration lives beside the article, never among release images.
            for src, alt in p.review_images:
                check(src.startswith(url) and matches(alt) and "非公式" in alt, "uncredited review illustration")
                check(src not in sources and src not in m["og:image"], "review illustration used as cover")
                asset(src)
            check(Counter(sources) == Counter(actual), "published files and structured images differ")
            check(all(matches(alt) for _, alt in p.pictures), "missing image title or credit")
            check(all(matches(i.get("caption", "")) for i in pictures), "image caption lacks title or credit")
            check(m["og:image:alt"] == m["twitter:image:alt"] and all(matches(t) for t in m["og:image:alt"]), "social description")
            if primary:
                check(p.pictures and p.pictures[0] == (primary["contentUrl"], primary["caption"]), "wrong main picture")
                check(m["og:image:alt"] == [primary["caption"]], "social description differs from cover")
                if "参考復元" in primary["caption"]:
                    check(not work.get("image"), "reconstruction used as authentic work image")
            for src in actual:
                asset(src)
                check(urlsplit(src).path[len(BASE)-1:] in described, "missing visual description " + src)
            image_pages[url] = actual
            for label in ("track", "hasPart"):
                for item in (work or {}).get(label, []):
                    if not isinstance(item, dict):
                        continue
                    ref = item.get("url") or item.get("@id", "")
                    if "#track-" in ref:
                        schema_links.append(unquote(urljoin(url, ref)))
        elif route == "tracks/index.html":
            index_links.extend(unquote(urljoin(url, a)) for a in p.anchors)

    route = "tracks"
    check(index_links, "missing artist / track directory")
    for kind, links in [("artist directory", index_links), ("recording schema", schema_links)]:
        bad = set(links) - track_ids
        check(not bad, f"{kind}: {len(bad)} missing targets {sorted(bad)[:3]}")
    route = "sitemap.xml"
    entries = ET.parse(DOCS / route).findall("{*}url")
    check(Counter(x.findtext("{*}loc") for x in entries) == Counter(pages), "URL set must match all indexable pages once")
    image_ns = "{http://www.google.com/schemas/sitemap-image/1.1}"
    for entry in entries:
        url = entry.findtext("{*}loc")
        images_in_map = [item.findtext(image_ns + "loc") for item in entry.findall(image_ns + "image")]
        check(Counter(images_in_map) == Counter(image_pages.get(url, set())), f"image sitemap mismatch {url}")
    route = "robots.txt"
    robots = (DOCS / route).read_text(encoding="utf-8")
    check("Sitemap: " + SITE + "sitemap.xml" in robots and "Allow: " + BASE in robots, "project sitemap/allow rule")
    route = "feed.xml"
    items = ET.parse(DOCS / route).findall("channel/item")
    check(Counter(x.findtext("link") for x in items) == Counter(works), "one RSS item per work")
    route = "site.webmanifest"
    manifest = json.loads((DOCS / route).read_text(encoding="utf-8"))
    check(all(urljoin(SITE, manifest[key]) == SITE for key in ("start_url", "scope")), "manifest scope")
    for icon in manifest["icons"]:
        asset(icon["src"])
    for item in manifest.get("shortcuts", []):
        check(urljoin(SITE, item["url"]) in pages, "missing manifest shortcut")
    check((DOCS / "404.html").is_file(), "missing 404")
    route = "analytics.js"
    events = (DOCS / route).read_text(encoding="utf-8")
    check(CONFIG["ga4_measurement_id"] == "G-H8FLV1B8H1" and CONFIG["gtm_container_id"] == "GTM-5C8NB8QH", "Common MINA target")
    check(CONFIG["ga4_measurement_id"] in events and CONFIG["gtm_container_id"] in events and "send_page_view:false" in events, "Explicit consent-only PV target")
    check("G-S4MXG0VK42" in events and "ga-disable-G-S4MXG0VK42" in events, "Old opt-out key preserved")
    check("gtm.js?id=" in events and "gtag/js?id=" not in events, "No legacy direct loader")
    print(json.dumps(dict(indexable=len(pages), works=len(works), directory_links=len(index_links),
                          schema_links=len(schema_links), local_social_images=checked_images, image_pages=sum(map(bool, image_pages.values())),
                          sitemap_images=sum(map(len, image_pages.values())), errors=len(errors))))
    if errors:
        print("\n".join(errors[:25]), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
