#!/usr/bin/env python3
"""Build deterministic social cards from the approved brand and local artwork.

Run from any directory with Python 3, Pillow, Inkscape, fontconfig, Inter, and
Noto Sans CJK JP installed. No network access or generative images are used.

    python scripts/generate_og.py
    python scripts/generate_og.py --only home unbelievable --proof /tmp/og.jpg

Public paths are /assets/og/{home,archive,series,tracks,about}.jpg and
/assets/og/{mix.slug}.jpg. All cards are RGB JPEGs at 1200 x 630 pixels.
"""

from __future__ import annotations

import argparse
import json
import math
from functools import lru_cache
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

from PIL import Image, ImageDraw, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "docs"
BRAND = DIST / "assets/brand"
OUT = DIST / "assets/og"
WIDTH, HEIGHT = 1200, 630
SCALE = 2
BG = "#080808"
FG = "#FFFFFF"
MUTED = "#BBBBBB"
RULE = "#3B3B3B"
SITE_TITLE = "DJ KIYO MIXTAPE ARCHIVE"
CURATOR = "CURATED BY DJ NAOYAMAN"


@lru_cache(maxsize=None)
def font_location(cjk: bool, bold: bool) -> tuple[str, int]:
    family = "Noto Sans CJK JP" if cjk else "Inter"
    weight = "Bold" if bold else "Regular"
    raw = subprocess.check_output(
        ["fc-match", "-f", "%{file}\n%{index}\n", f"{family}:style={weight}"],
        text=True,
    ).strip().splitlines()
    if not raw or not Path(raw[0]).is_file():
        raise RuntimeError(f"Required font is unavailable: {family} {weight}")
    if cjk and "CJK" not in raw[0]:
        raise RuntimeError("Noto Sans CJK JP is required for Japanese text.")
    return raw[0], int(raw[1] or 0)


def needs_cjk(text: str) -> bool:
    return any(ord(char) >= 0x2E80 for char in text)


@lru_cache(maxsize=256)
def load_font(size: int, cjk: bool = False, bold: bool = False):
    path, index = font_location(cjk, bold)
    return ImageFont.truetype(path, size * SCALE, index=index)


def text_width(text: str, size: int, bold: bool = False) -> float:
    return load_font(size, needs_cjk(text), bold).getlength(text) / SCALE


def put_text(canvas: Image.Image, xy, text: str, size: int, *, bold=False, fill=FG):
    x, y = xy
    font = load_font(size, needs_cjk(text), bold)
    draw = ImageDraw.Draw(canvas)
    box = draw.textbbox((x * SCALE, y * SCALE), text, font=font, anchor="lt")
    if box[0] < 0 or box[1] < 0 or box[2] > WIDTH * SCALE or box[3] > HEIGHT * SCALE:
        raise ValueError(f"Text is outside the card: {text!r} at {box}")
    draw.text((x * SCALE, y * SCALE), text, font=font, fill=fill, anchor="lt")
    return tuple(value / SCALE for value in box)


def wrap_text(text: str, size: int, width: int) -> list[str]:
    """Wrap at spaces; only split a token when the token itself is too wide."""
    tokens = text.split()
    pieces = []
    for token in tokens:
        if text_width(token, size, True) <= width:
            pieces.append(token)
            continue
        part = ""
        for char in token:
            if part and text_width(part + char, size, True) > width:
                pieces.append(part)
                part = char
            else:
                part += char
        if part:
            pieces.append(part)
    lines = []
    line = ""
    for piece in pieces:
        trial = (line + " " + piece).strip()
        if line and text_width(trial, size, True) > width:
            lines.append(line)
            line = piece
        else:
            line = trial
    if line:
        lines.append(line)
    return lines


def fit_title(text: str, width=620, max_height=244, max_size=68):
    if len(text.split()) == 1:
        # Keep compact Japanese/Latin titles such as シシュウブギウギMIX intact.
        for size in range(max_size, 33, -2):
            if text_width(text, size, True) <= width:
                return size, math.ceil(size * 1.18), [text]
    for size in range(max_size, 33, -2):
        lines = wrap_text(text, size, width)
        line_height = math.ceil(size * 1.18)
        height = (len(lines) - 1) * line_height + size
        if height <= max_height and len(lines) <= 5:
            return size, line_height, lines
    raise ValueError(f"Title cannot fit without truncation: {text}")


def put_title(canvas: Image.Image, text: str, xy=(56, 224), **kwargs):
    size, step, lines = fit_title(text, **kwargs)
    boxes = [
        put_text(canvas, (xy[0], xy[1] + index * step), line, size, bold=True)
        for index, line in enumerate(lines)
    ]
    return {"fontSize": size, "lines": lines, "bounds": boxes}


def line(canvas: Image.Image, y: int, x1=56, x2=1144):
    ImageDraw.Draw(canvas).line(
        (x1 * SCALE, y * SCALE, x2 * SCALE, y * SCALE), fill=RULE, width=SCALE
    )


@lru_cache(maxsize=1)
def logo() -> Image.Image:
    """Render the approved path-based SVG once, retaining exact proportions."""
    source = BRAND / "kiyo-horizontal-white-transparent.svg"
    if not source.is_file():
        raise FileNotFoundError(source)
    inkscape = shutil.which("inkscape")
    if not inkscape:
        raise RuntimeError("Inkscape is required to render the approved native SVG.")
    with tempfile.TemporaryDirectory(prefix="kiyo-og-") as directory:
        target = Path(directory) / "logo.png"
        subprocess.run(
            [inkscape, str(source), "--export-type=png", "--export-width=3000",
             f"--export-filename={target}"],
            check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        )
        rendered = Image.open(target).convert("RGBA")
        return rendered.crop(rendered.getchannel("A").getbbox())


def place_logo(canvas: Image.Image, xy=(56, 48), width=430):
    original = logo()
    width_px = width * SCALE
    image = original.resize(
        (width_px, round(original.height * width_px / original.width)),
        Image.Resampling.LANCZOS,
    )
    canvas.paste(image, (xy[0] * SCALE, xy[1] * SCALE), image)


@lru_cache(maxsize=1)
def reel() -> Image.Image:
    source = Image.open(BRAND / "icon-512.png").convert("RGB")
    # Extract only the existing native reel from the icon, without redrawing it.
    mask = source.convert("L").point(lambda value: 255 if value > 32 else 0)
    return source.crop(mask.getbbox())


def place_reel(canvas: Image.Image, xy, width: int):
    original = reel()
    width_px = width * SCALE
    image = original.resize(
        (width_px, round(original.height * width_px / original.width)),
        Image.Resampling.LANCZOS,
    )
    canvas.paste(image, (round(xy[0] * SCALE), round(xy[1] * SCALE)))


def cover_path(mix: dict) -> Path | None:
    relative = mix.get("cover")
    if not relative:
        return None
    path = (DIST / relative.lstrip("/")).resolve()
    if not path.is_relative_to((DIST / "assets").resolve()) or not path.is_file():
        raise ValueError(f"Artwork must be an existing local asset: {relative}")
    return path


def place_cover(canvas: Image.Image, mix: dict, box):
    """Contain the real jacket without cropping, recoloring, or generated fill."""
    path = cover_path(mix)
    if path is None:
        raise ValueError(f"No jacket exists for {mix['slug']}")
    x, y, width, height = box
    with Image.open(path) as source:
        source = ImageOps.exif_transpose(source).convert("RGBA")
        image = ImageOps.contain(
            source, (width * SCALE, height * SCALE), Image.Resampling.LANCZOS
        )
    left = round(x * SCALE + (width * SCALE - image.width) / 2)
    top = round(y * SCALE + (height * SCALE - image.height) / 2)
    canvas.paste(image, (left, top), image)


def base_canvas(*, header=True):
    canvas = Image.new("RGB", (WIDTH * SCALE, HEIGHT * SCALE), BG)
    if header:
        place_logo(canvas)
        line(canvas, 157)
    line(canvas, 568)
    put_text(canvas, (56, 590), CURATOR, 17, bold=True)
    right_text = "INDEPENDENT MUSIC ARCHIVE"
    put_text(canvas, (1144 - text_width(right_text, 15), 591), right_text, 15, fill=MUTED)
    return canvas


def metadata(mix: dict) -> str:
    year = str(mix.get("yearDisplay") or "").strip()
    if year and mix.get("yearBasis") == "catalog":
        year += " 所蔵記録"
    format_text = " / ".join(mix.get("formats") or [])
    return "  ·  ".join(part for part in [year, format_text] if part)


def work_card(mix: dict):
    canvas = base_canvas()
    label = str(mix.get("series") or "ARCHIVE RECORD").upper()
    label_size = 18
    while text_width(label, label_size, True) > 620:
        label_size -= 1
    put_text(canvas, (56, 188), label, label_size, bold=True, fill=MUTED)
    report = put_title(canvas, mix["title"])
    details = metadata(mix)
    size = 21
    while details and text_width(details, size) > 620:
        size -= 1
    if details:
        put_text(canvas, (56, 519), details, size, fill=MUTED)
    if cover_path(mix):
        place_cover(canvas, mix, (784, 195, 360, 360))
    else:
        place_reel(canvas, (810, 318), 310)
        text = "ARCHIVE RECORD"
        put_text(canvas, (964 - text_width(text, 18) / 2, 447), text, 18, fill=MUTED)
    return canvas, report


def representative_covers(mixes: list[dict]) -> list[dict]:
    # All four are real jacket files already used by the archive.
    preferred = ["unbelievable", "neo-comfort-14", "neo-comfort-13-8"]
    picked = [next(m for m in mixes if m["slug"] == slug) for slug in preferred]
    fourth = next(
        (m for m in mixes if m.get("cover") and "spring-madness" in m["slug"]),
        next(m for m in mixes if m.get("cover") and m not in picked),
    )
    picked.append(fourth)
    return picked


def cover_grid(canvas: Image.Image, covers: list[dict]):
    for mix, box in zip(covers, [(784, 191, 170, 170), (974, 191, 170, 170),
                                  (784, 381, 170, 170), (974, 381, 170, 170)]):
        place_cover(canvas, mix, box)


def home_card(mixes: list[dict], covers: list[dict]):
    canvas = base_canvas(header=False)
    place_logo(canvas, (56, 68), 1088)
    line(canvas, 311)
    put_text(canvas, (56, 361), "選曲の向こう側まで、", 34, bold=True)
    put_text(canvas, (56, 410), "聴く。", 34, bold=True)
    put_text(canvas, (56, 496), f"{len(mixes)} CATALOG PAGES", 22, fill=MUTED)
    for index, mix in enumerate(covers):
        place_cover(canvas, mix, (600 + index * 140, 370, 124, 124))
    return canvas


def section_card(name: str, mixes: list[dict], covers: list[dict]):
    settings = {
        "archive": ("THE COLLECTION", "MIX ARCHIVE", "一枚ずつ、聴き直すための棚。"),
        "series": ("SERIES & LABELS", "SERIES", "シリーズを辿って、次の一枚へ。"),
        "tracks": ("TRACKS & ARTISTS", "TRACK INDEX", "曲名とアーティストから探す。"),
        "about": ("CURATED BY DJ NAOYAMAN", "ABOUT THE ARCHIVE", "一枚のミックスを、何度でも。"),
    }
    eyebrow, title, subtitle = settings[name]
    canvas = base_canvas()
    put_text(canvas, (56, 188), eyebrow, 18, bold=True, fill=MUTED)
    put_title(canvas, title, max_size=78, max_height=224)
    put_text(canvas, (56, 515), subtitle, 24, fill=MUTED)
    if name == "about":
        place_reel(canvas, (810, 301), 310)
        put_text(canvas, (837, 438), "DJ NAOYAMAN", 28, bold=True)
    else:
        cover_grid(canvas, covers)
    return canvas


def save_card(canvas: Image.Image, slug: str) -> Path:
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", slug):
        raise ValueError(f"Unsafe image slug: {slug!r}")
    final = canvas.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS)
    target = OUT / f"{slug}.jpg"
    final.save(target, "JPEG", quality=92, subsampling=0, optimize=True, progressive=True)
    with Image.open(target) as check:
        assert check.size == (WIDTH, HEIGHT) and check.mode == "RGB"
    return target


def maskable_icon():
    source = Image.open(BRAND / "icon-512.png").convert("RGB")
    target = Image.new("RGB", (512, 512), BG)
    target.paste(source.resize((384, 384), Image.Resampling.LANCZOS), (64, 64))
    pixels = target.load()
    max_radius = max(
        math.hypot(x - 255.5, y - 255.5)
        for y in range(512) for x in range(512) if max(pixels[x, y]) > 48
    )
    # The maskable safe zone is the centered circle with radius 40% of width.
    assert max_radius < 512 * 0.4, max_radius
    target.save(BRAND / "maskable-512.png", optimize=True)
    return round(max_radius, 2)


def make_proof(paths: list[Path], target: Path):
    columns = 3
    cell_w, cell_h = 400, 235
    proof = Image.new("RGB", (columns * cell_w, math.ceil(len(paths) / columns) * cell_h), "#E5E5E5")
    draw = ImageDraw.Draw(proof)
    font = ImageFont.truetype(font_location(False, False)[0], size=12)
    for index, path in enumerate(paths):
        x, y = index % columns * cell_w, index // columns * cell_h
        image = Image.open(path).resize((400, 210), Image.Resampling.LANCZOS)
        proof.paste(image, (x, y))
        draw.text((x + 7, y + 215), path.stem[:52], fill="#080808", font=font)
    target.parent.mkdir(parents=True, exist_ok=True)
    proof.save(target, quality=90)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--only", nargs="+", help="Generate selected slugs only")
    parser.add_argument("--proof", type=Path, help="Optional local contact sheet")
    args = parser.parse_args()
    mixes = json.loads((ROOT / "content/mixes.json").read_text())
    editions = json.loads((ROOT / "docs/collection-editions.json").read_text())
    cassette = json.loads((ROOT / "docs/cassette-editions.json").read_text())
    mixes += [entry['work'] for entry in (*editions.values(), *cassette.values()) if entry.get('work')]
    selected = set(args.only or [])
    known = {m["slug"] for m in mixes} | {"home", "archive", "series", "tracks", "about"}
    if selected - known:
        raise ValueError(f"Unknown card slugs: {sorted(selected - known)}")
    OUT.mkdir(parents=True, exist_ok=True)
    covers = representative_covers(mixes)
    made = []
    reports = {}
    for name in ["home", "archive", "series", "tracks", "about"]:
        if selected and name not in selected:
            continue
        card = home_card(mixes, covers) if name == "home" else section_card(name, mixes, covers)
        made.append(save_card(card, name))
    for mix in mixes:
        if selected and mix["slug"] not in selected:
            continue
        card, report = work_card(mix)
        made.append(save_card(card, mix["slug"]))
        reports[mix["slug"]] = report
    radius = maskable_icon()
    if args.proof:
        make_proof(made[:18], args.proof)
    print(json.dumps({
        "generated": len(made), "size": [WIDTH, HEIGHT],
        "workCards": len(reports), "withJackets": sum(bool(m.get("cover")) for m in mixes),
        "smallestTitleFont": min((r["fontSize"] for r in reports.values()), default=None),
        "maxTitleLines": max((len(r["lines"]) for r in reports.values()), default=None),
        "maskableForegroundRadius": radius, "maskableSafeRadius": 204.8,
        "output": str(OUT),
    }, indent=2))


if __name__ == "__main__":
    main()
