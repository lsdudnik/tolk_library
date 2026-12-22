#!/usr/bin/env python3
"""Check local links and fragment targets in this static HTML site."""

from __future__ import annotations

import json
import re
import struct
import subprocess
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
# Generated tooling output and unpublished drafts are not site pages.
SKIP_DIRS = {".git", ".github", "graphify-out", "in_process"}
CSS_URL = re.compile(r"url\(\s*(['\"]?)(.*?)\1\s*\)", re.IGNORECASE)
SITE_ORIGIN = "https://tolk.ldudnik.ru/"
SITEMAP_NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9"}
SITEMAP_PATH = ROOT / "sitemap.xml"
VERIFICATION_PAGE = "yandex_837d3a0fd6101d19.html"
LASTMOD_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.links: list[str] = []
        self.stylesheets: list[str] = []
        self.icon_hrefs: list[str] = []
        self.ids: set[str] = set()
        self.id_list: list[str] = []
        self.html_lang = ""
        self.meta_names: set[str] = set()
        self.meta_content: dict[str, str] = {}
        self.has_site_header = False
        self.has_site_footer = False
        self.has_apple_touch_icon = False
        self.has_favicon_preload = False
        self.has_catalog_preload = False
        self.font_preloads: set[str] = set()
        self.is_catalog_page = False
        self.embed_workspaces = 0
        self.canonical_href = ""

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        if "data-embed-workspace" in values:
            self.embed_workspaces += 1
        classes = (values.get("class") or "").split()
        if tag == "link" and "stylesheet" in (values.get("rel") or "").split():
            self.stylesheets.append(values.get("href") or "")
        if any(name.startswith("data-catalog-") for name in values):
            self.is_catalog_page = True
        if tag == "link" and "apple-touch-icon" in (values.get("rel") or "").split():
            if values.get("href") == "/assets/images/apple-touch-icon.png":
                self.has_apple_touch_icon = True
        if tag == "link" and "icon" in (values.get("rel") or "").split():
            if values.get("href"):
                self.icon_hrefs.append(values["href"] or "")
        if tag == "link" and "canonical" in (values.get("rel") or "").split():
            self.canonical_href = values.get("href") or ""
        if (
            tag == "link"
            and values.get("rel") == "preload"
            and values.get("as") == "image"
            and values.get("href") == "/assets/images/favicon.svg"
        ):
            self.has_favicon_preload = True
        if (
            tag == "link"
            and values.get("rel") == "preload"
            and values.get("as") == "fetch"
            and values.get("href") == "/data/catalog.json"
        ):
            self.has_catalog_preload = True
        if (
            tag == "link"
            and values.get("rel") == "preload"
            and values.get("as") == "font"
            and values.get("href")
        ):
            self.font_preloads.add(values["href"] or "")
        if tag == "html":
            self.html_lang = values.get("lang") or ""
        if tag == "meta":
            if values.get("charset"):
                self.meta_names.add("charset")
            name = values.get("name") or values.get("property")
            if name:
                key = name.lower()
                self.meta_names.add(key)
                self.meta_content[key] = values.get("content") or ""
        if tag == "header" and ("site-header" in classes or values.get("id") == "site-header"):
            self.has_site_header = True
        if tag == "footer" and ("site-footer" in classes or values.get("id") == "site-footer"):
            self.has_site_footer = True
        if values.get("id"):
            self.ids.add(values["id"] or "")
            self.id_list.append(values["id"] or "")
        if tag == "a" and values.get("href"):
            self.links.append(values["href"] or "")
        if tag in {"script", "img", "iframe", "source", "audio", "video", "link"}:
            key = "href" if tag == "link" else "src"
            if values.get(key):
                self.links.append(values[key] or "")


def html_files() -> list[Path]:
    return sorted(
        path
        for path in ROOT.rglob("*.html")
        if not any(part in SKIP_DIRS for part in path.relative_to(ROOT).parts)
    )


def css_files() -> list[Path]:
    return sorted(
        path
        for path in ROOT.rglob("*.css")
        if not any(part in SKIP_DIRS for part in path.relative_to(ROOT).parts)
    )


def resolve_target(page: Path, raw_url: str) -> tuple[Path | None, str]:
    parsed = urlsplit(raw_url.strip())
    if parsed.scheme or parsed.netloc or raw_url.startswith(("//", "#")):
        return (page if raw_url.startswith("#") else None), unquote(parsed.fragment)
    if not parsed.path:
        return page, unquote(parsed.fragment)
    path = unquote(parsed.path)
    target = (ROOT / path.lstrip("/")) if path.startswith("/") else (page.parent / path)
    target = target.resolve()
    try:
        target.relative_to(ROOT.resolve())
    except ValueError:
        return None, ""
    if target.is_dir():
        target /= "index.html"
    return target, unquote(parsed.fragment)


def check_shelf_pages(parsed_pages: dict[Path, PageParser], errors: list[str]) -> None:
    shared_links = {
        "/assets/css/fonts.css": "fonts.css",
        "/assets/js/metrika.js": "metrika.js",
    }
    for page, parser in parsed_pages.items():
        relative = page.relative_to(ROOT)
        if relative.parts[0] != "shelves":
            continue
        label = relative.as_posix()

        for meta_name in ("charset", "viewport"):
            if meta_name not in parser.meta_names:
                errors.append(f"{label}: missing meta {meta_name}")

        favicon_count = parser.icon_hrefs.count("/assets/images/favicon.svg")
        if favicon_count == 0:
            errors.append(f"{label}: missing favicon")
        elif favicon_count > 1:
            errors.append(f"{label}: favicon included more than once")

        for link, name in shared_links.items():
            count = parser.links.count(link)
            if count == 0:
                errors.append(f"{label}: missing {name}")
            elif count > 1:
                errors.append(f"{label}: {name} included more than once")

        for meta_name in ("og:type", "og:title", "og:description", "og:url", "og:image", "twitter:card", "twitter:image"):
            if meta_name not in parser.meta_names:
                errors.append(f"{label}: missing meta {meta_name}")

        if parser.is_catalog_page:
            continue
        chrome_count = parser.links.count("/assets/js/site-chrome.js")
        if chrome_count == 0:
            errors.append(f"{label}: missing site-chrome.js")
        elif chrome_count > 1:
            errors.append(f"{label}: site-chrome.js included more than once")
        if parser.has_site_header or parser.has_site_footer:
            errors.append(f"{label}: do not copy site header/footer; site-chrome.js adds them")


def check_bookmark_icons(parsed_pages: dict[Path, PageParser], errors: list[str]) -> None:
    for page, parser in parsed_pages.items():
        if page.relative_to(ROOT).as_posix() == "yandex_837d3a0fd6101d19.html":
            continue
        if parser.has_apple_touch_icon:
            continue
        label = page.relative_to(ROOT).as_posix()
        errors.append(f"{label}: missing apple-touch-icon link to /assets/images/apple-touch-icon.png")


def check_site_chrome(parsed_pages: dict[Path, PageParser], errors: list[str]) -> None:
    chrome_js = "/assets/js/site-chrome.js"
    chrome_css = "/assets/css/site-chrome.css"
    for page, parser in parsed_pages.items():
        if chrome_js not in parser.links:
            continue
        label = page.relative_to(ROOT).as_posix()
        if not parser.has_favicon_preload:
            errors.append(f"{label}: missing favicon.svg preload for the shared header logo")
        css_count = parser.links.count(chrome_css)
        if css_count == 0:
            errors.append(f"{label}: missing {chrome_css} in <head>")
            continue
        if css_count > 1:
            errors.append(f"{label}: {chrome_css} included more than once")
        if parser.links.index(chrome_css) > parser.links.index(chrome_js):
            errors.append(f"{label}: {chrome_css} must come before {chrome_js}")


CRITICAL_FONTS = {
    "/assets/fonts/unbounded-cyrillic-variable.woff2",
    "/assets/fonts/zen-maru-gothic-cyrillic-400.woff2",
}
LEGACY_FONT_REFERENCE = re.compile(r"\.(?:ttf|otf|woff)(?!2)\b", re.IGNORECASE)


def check_critical_preloads(parsed_pages: dict[Path, PageParser], errors: list[str]) -> None:
    for page, parser in parsed_pages.items():
        label = page.relative_to(ROOT).as_posix()
        if "/assets/css/fonts.css" in parser.links:
            for font in sorted(CRITICAL_FONTS - parser.font_preloads):
                errors.append(f"{label}: missing preload for {font}")
        if "/assets/js/catalog.js" in parser.links and not parser.has_catalog_preload:
            errors.append(f"{label}: missing /data/catalog.json preload")


def check_canonicals(parsed_pages: dict[Path, PageParser], errors: list[str]) -> None:
    for page, parser in parsed_pages.items():
        relative = page.relative_to(ROOT)
        if relative.as_posix() == "yandex_837d3a0fd6101d19.html":
            continue
        if relative.parts[0] == "docs":
            continue
        if relative.as_posix() == "index.html":
            expected = "https://tolk.ldudnik.ru/"
        elif relative.as_posix().endswith("/index.html"):
            expected = "https://tolk.ldudnik.ru/" + relative.as_posix()[: -len("index.html")]
        else:
            expected = "https://tolk.ldudnik.ru/" + relative.as_posix()
        if not parser.canonical_href:
            errors.append(f"{relative.as_posix()}: missing canonical link")
        elif parser.canonical_href != expected:
            errors.append(f"{relative.as_posix()}: canonical must be {expected}")


def check_font_formats(errors: list[str]) -> None:
    font_dir = ROOT / "assets" / "fonts"
    if font_dir.is_dir():
        for font in sorted(font_dir.iterdir()):
            if font.is_file() and font.suffix.lower() != ".woff2":
                errors.append(f"{font.relative_to(ROOT).as_posix()}: fonts must use .woff2")
    fonts_css = ROOT / "assets" / "css" / "fonts.css"
    if fonts_css.is_file():
        content = fonts_css.read_text(encoding="utf-8")
        if LEGACY_FONT_REFERENCE.search(content):
            errors.append(f"{fonts_css.relative_to(ROOT).as_posix()}: reference fonts only as .woff2")


FS_SIZES = {
    "--fs-title": (28,), "--fs-body": (16,), "--fs-hint": (14,),
    "--fs-code": (14,), "--fs-meta": (12,), "--fs-hero": (32, 36),
}


def material_stylesheets(page: Path, parser: PageParser) -> list[Path]:
    styles = []
    for href in parser.stylesheets:
        target, _ = resolve_target(page, href)
        if target and target.suffix == ".css" and target.is_file():
            styles.append(target)
    return styles


def check_material_typography(parsed_pages: dict[Path, PageParser], errors: list[str]) -> None:
    for page, parser in parsed_pages.items():
        relative = page.relative_to(ROOT)
        # A trainer can also be named index.html; only subject indexes are shelves.
        if relative.parts[0] != "shelves" or (len(relative.parts) == 3 and page.name == "index.html"):
            continue
        html = page.read_text(encoding="utf-8")
        styles = re.findall(r"<style\b[^>]*>(.*?)</style>", html, re.I | re.S)
        styles.extend(path.read_text(encoding="utf-8") for path in material_stylesheets(page, parser))
        content = re.sub(r"/\*.*?\*/", "", "\n".join(styles), flags=re.S)
        roots = ";\n".join(re.findall(r":root\s*\{([^{}]*)\}", content))
        for token, allowed in FS_SIZES.items():
            values = re.findall(rf"{token}\s*:\s*([^;}}]+)", roots)
            if not values:
                errors.append(f"{relative}: material :root is missing {token}")
            for value in values:
                size = re.fullmatch(r"(\d*\.?\d+)(px|rem)", value.strip())
                if not size or float(size[1]) * (16 if size[2] == "rem" else 1) not in allowed:
                    expected = " or ".join(f"{px}px" for px in allowed)
                    errors.append(f"{relative}: expected {token} = {expected}, found {value.strip()}")
        if "--fs-ui" in content:
            errors.append(f"{relative}: use --fs-hint (14px) and --fs-meta (12px) instead of legacy --fs-ui")


def check_page_structure(parsed_pages: dict[Path, PageParser], errors: list[str]) -> None:
    for page, parser in parsed_pages.items():
        relative = page.relative_to(ROOT)
        if relative.as_posix() == VERIFICATION_PAGE:
            continue
        label = relative.as_posix()
        if not parser.html_lang:
            errors.append(f"{label}: <html> needs a lang attribute")
        seen: set[str] = set()
        duplicates: set[str] = set()
        for item_id in parser.id_list:
            if item_id in seen:
                duplicates.add(item_id)
            seen.add(item_id)
        if duplicates:
            errors.append(f"{label}: duplicate id attributes: {', '.join(sorted(duplicates))}")


def read_sitemap(errors: list[str]) -> list[tuple[str, str]]:
    if not SITEMAP_PATH.is_file():
        errors.append("sitemap.xml: file is missing")
        return []
    try:
        root = ET.parse(SITEMAP_PATH).getroot()
    except (OSError, ET.ParseError) as error:
        errors.append(f"sitemap.xml: cannot read valid XML ({error})")
        return []
    entries: list[tuple[str, str]] = []
    for url in root.findall("s:url", SITEMAP_NS):
        loc = (url.findtext("s:loc", default="", namespaces=SITEMAP_NS) or "").strip()
        lastmod = (url.findtext("s:lastmod", default="", namespaces=SITEMAP_NS) or "").strip()
        entries.append((loc, lastmod))
    if root.tag != f"{{{SITEMAP_NS['s']}}}urlset" or not entries:
        errors.append("sitemap.xml: expected a non-empty sitemap urlset")
    return entries


def sitemap_target(loc: str) -> tuple[Path | None, str]:
    if not loc.startswith(SITE_ORIGIN):
        return None, ""
    relative = loc[len(SITE_ORIGIN):]
    parsed = urlsplit(relative)
    if parsed.query or parsed.fragment:
        return None, ""
    path = unquote(parsed.path)
    if not path or path.endswith("/"):
        path += "index.html"
    target = (ROOT / path).resolve()
    try:
        target.relative_to(ROOT.resolve())
    except ValueError:
        return None, path
    return target, path


def check_sitemap(
    entries: list[tuple[str, str]],
    parsed_pages: dict[Path, PageParser],
    catalog: dict,
    errors: list[str],
) -> None:
    if not entries:
        return
    seen: set[str] = set()
    sitemap_paths: set[str] = set()
    today = datetime.now(timezone(timedelta(hours=7))).date()
    for loc, lastmod in entries:
        if not loc:
            errors.append("sitemap.xml: <url> is missing <loc>")
            continue
        if loc in seen:
            errors.append(f"sitemap.xml: duplicate URL {loc}")
            continue
        seen.add(loc)
        if not loc.startswith(SITE_ORIGIN):
            errors.append(f"sitemap.xml: {loc} must start with {SITE_ORIGIN}")
            continue
        target, path = sitemap_target(loc)
        if target is None:
            errors.append(f"sitemap.xml: {loc} must not contain a query or fragment")
            continue
        if not target.is_file():
            errors.append(f"sitemap.xml: {loc} points to missing local file {path}")
        elif target not in parsed_pages or parsed_pages[target].canonical_href != loc:
            errors.append(f"sitemap.xml: {loc} must be a canonical HTML page")
        sitemap_paths.add(path)
        if not lastmod:
            errors.append(f"sitemap.xml: {loc} is missing lastmod")
            continue
        if not LASTMOD_PATTERN.match(lastmod):
            errors.append(f"sitemap.xml: {loc} has invalid lastmod {lastmod!r}")
            continue
        try:
            changed = date.fromisoformat(lastmod)
        except ValueError:
            errors.append(f"sitemap.xml: {loc} has invalid lastmod {lastmod!r}")
            continue
        if changed > today:
            errors.append(f"sitemap.xml: {loc} has future lastmod {lastmod}")
        page = parsed_pages.get(target)
        if page is not None and "noindex" in page.meta_content.get("robots", "").lower():
            errors.append(f"sitemap.xml: {loc} is marked noindex")

    materials = catalog.get("materials", []) if isinstance(catalog, dict) else []
    if not isinstance(materials, list):
        return
    for item in materials:
        if not isinstance(item, dict) or item.get("status") != "published":
            continue
        url = item.get("url")
        if not isinstance(url, str):
            continue
        path = url.lstrip("/")
        if path.endswith("/"):
            path += "index.html"
        if path not in sitemap_paths:
            errors.append(f"sitemap.xml: missing published material {url}")


def check_catalog_descriptions(
    parsed_pages: dict[Path, PageParser],
    catalog: dict,
    errors: list[str],
) -> None:
    if not isinstance(catalog, dict):
        return
    materials = catalog.get("materials", [])
    if not isinstance(materials, list):
        return
    for item in materials:
        if not isinstance(item, dict):
            continue
        url = item.get("url")
        if not isinstance(url, str):
            continue
        target, _ = resolve_target(ROOT / "index.html", url)
        if target is None or target not in parsed_pages:
            continue
        if not isinstance(item.get("description"), str):
            continue
        expected = item["description"].strip()
        actual = parsed_pages[target].meta_content.get("description", "").strip()
        if actual != expected:
            errors.append(f"{url}: meta description must match data/catalog.json")


def local_asset_target(raw: str) -> Path | None:
    parsed = urlsplit(raw)
    if parsed.scheme or parsed.netloc:
        if f"{parsed.scheme}://{parsed.netloc}/" != SITE_ORIGIN:
            return None
        path = parsed.path
    else:
        path = parsed.path
    if not path.startswith("/"):
        return None
    target = (ROOT / unquote(path).lstrip("/")).resolve()
    try:
        target.relative_to(ROOT.resolve())
    except ValueError:
        return None
    return target


def png_size(path: Path) -> tuple[int, int] | None:
    try:
        with path.open("rb") as file:
            header = file.read(24)
    except OSError:
        return None
    if len(header) < 24 or header[:8] != b"\x89PNG\r\n\x1a\n" or header[12:16] != b"IHDR":
        return None
    return struct.unpack(">II", header[16:24])


def check_og_images(parsed_pages: dict[Path, PageParser], errors: list[str]) -> None:
    for page, parser in parsed_pages.items():
        relative = page.relative_to(ROOT)
        if relative.parts[0] == "docs":
            continue
        label = relative.as_posix()
        og_image = parser.meta_content.get("og:image", "").strip()
        if "og:image" not in parser.meta_content:
            continue
        if not og_image:
            errors.append(f"{label}: empty og:image")
        for key in ("og:image:width", "og:image:height", "og:image:alt"):
            if not parser.meta_content.get(key, "").strip():
                errors.append(f"{label}: missing meta {key}")
        width = parser.meta_content.get("og:image:width", "").strip()
        height = parser.meta_content.get("og:image:height", "").strip()
        if width and width != "1200":
            errors.append(f"{label}: og:image:width must be 1200 (found {width})")
        if height and height != "630":
            errors.append(f"{label}: og:image:height must be 630 (found {height})")
        twitter_image = parser.meta_content.get("twitter:image", "").strip()
        if not twitter_image:
            errors.append(f"{label}: missing meta twitter:image")
        for key, raw in (("og:image", og_image), ("twitter:image", twitter_image)):
            if not raw:
                continue
            target = local_asset_target(raw)
            if target is None or not raw.startswith(SITE_ORIGIN):
                errors.append(f"{label}: {key} must use an absolute site URL")
                continue
            if not target.is_file():
                errors.append(f"{label}: {key} points to missing file {raw}")
                continue
            if target.suffix.lower() == ".png":
                size = png_size(target)
                if size != (1200, 630):
                    errors.append(f"{label}: {key} must be a 1200×630 PNG (found {size})")


def check_metadata_files(errors: list[str]) -> None:
    if not (ROOT / ".git").exists():
        return
    # Finder can recreate ignored files at any time. Only flag tracked files.
    tracked = subprocess.check_output(
        ["git", "ls-files", "-z", ":(glob)**/.DS_Store", ":(glob)**/Thumbs.db"],
        cwd=ROOT, text=True,
    )
    for path in tracked.split("\0"):
        if path:
            errors.append(f"{path}: remove metadata file from Git")


def main() -> int:
    pages = html_files()
    parsed_pages: dict[Path, PageParser] = {}
    errors: list[str] = []

    for page in pages:
        parser = PageParser()
        try:
            parser.feed(page.read_text(encoding="utf-8"))
        except (OSError, UnicodeError) as error:
            errors.append(f"{page.relative_to(ROOT)}: cannot read HTML ({error})")
            continue
        parsed_pages[page.resolve()] = parser

    for page, parser in parsed_pages.items():
        for raw_url in parser.links:
            target, fragment = resolve_target(page, raw_url)
            if target is None:
                continue
            label = f"{page.relative_to(ROOT)}: {raw_url}"
            if not target.is_file():
                errors.append(f"{label} -> missing file {target.relative_to(ROOT)}")
                continue
            if fragment and target.suffix.lower() == ".html":
                destination = parsed_pages.get(target.resolve())
                if destination is None:
                    continue
                if fragment not in destination.ids:
                    errors.append(f"{label} -> missing fragment #{fragment}")

    for stylesheet in css_files():
        try:
            content = stylesheet.read_text(encoding="utf-8")
        except (OSError, UnicodeError) as error:
            errors.append(f"{stylesheet.relative_to(ROOT)}: cannot read CSS ({error})")
            continue
        for raw_url in CSS_URL.findall(content):
            target, _ = resolve_target(stylesheet, raw_url[1].strip())
            if target is not None and not target.is_file():
                errors.append(f"{stylesheet.relative_to(ROOT)}: {raw_url[1]} -> missing file {target.relative_to(ROOT)}")

    linked_css: set[Path] = set()
    for page, parser in parsed_pages.items():
        for raw_url in parser.links:
            target, _ = resolve_target(page, raw_url)
            if target is not None and target.suffix.lower() == ".css":
                linked_css.add(target)
    for stylesheet in css_files():
        relative = stylesheet.relative_to(ROOT)
        if relative.parts[0] != "shelves":
            continue
        if stylesheet.resolve() not in linked_css:
            errors.append(f"{relative.as_posix()}: local stylesheet is not linked by any page")

    catalog_path = ROOT / "data" / "catalog.json"
    try:
        catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    except (OSError, UnicodeError, json.JSONDecodeError) as error:
        errors.append(f"data/catalog.json: cannot read valid JSON ({error})")
        catalog = {}

    if catalog:
        dictionaries = {
            name: {entry.get("id") for entry in catalog.get(name, []) if isinstance(entry, dict)}
            for name in ("subjects", "sections", "formats", "exams", "publicationStatuses")
        }
        for name, ids in dictionaries.items():
            entries = catalog.get(name, [])
            if not isinstance(entries, list) or any(not isinstance(entry, dict) for entry in entries):
                errors.append(f"data/catalog.json: {name} must be a list of objects")
                continue
            if None in ids or len(ids) != len(entries):
                errors.append(f"data/catalog.json: {name} IDs must be present and unique")

        formats = catalog.get("formats", [])
        subjects = catalog.get("subjects", [])
        shared_formats: dict[str, str] = {}
        if isinstance(formats, list):
            for item_format in formats:
                if not isinstance(item_format, dict) or not isinstance(item_format.get("id"), str):
                    continue
                if not item_format.get("shared"):
                    continue
                shared_shelf = item_format.get("sharedShelf")
                if not isinstance(shared_shelf, str) or not shared_shelf:
                    errors.append(f"data/catalog.json: shared format {item_format['id']!r} needs sharedShelf")
                    continue
                shared_formats[item_format["id"]] = shared_shelf
                shared_dir = ROOT / "shelves" / shared_shelf
                if not shared_dir.is_dir():
                    errors.append(f"shelves/{shared_shelf}: shared format folder is required")

        if isinstance(formats, list) and isinstance(subjects, list):
            for subject in subjects:
                if not isinstance(subject, dict) or not isinstance(subject.get("id"), str):
                    continue
                subject_root = ROOT / "shelves" / subject["id"]
                for item_format in formats:
                    if not isinstance(item_format, dict) or not isinstance(item_format.get("id"), str):
                        continue
                    if item_format["id"] in shared_formats:
                        continue
                    folder = subject_root / item_format["id"]
                    if not folder.is_dir() or not (folder / ".gitkeep").is_file():
                        errors.append(f"shelves/{subject['id']}/{item_format['id']}: format folder and .gitkeep are required")

        materials = catalog.get("materials", [])
        if not isinstance(materials, list):
            errors.append("data/catalog.json: materials must be a list")
            materials = []
        material_ids = [item.get("id") for item in materials if isinstance(item, dict)]
        if len(material_ids) != len(materials) or any(not item_id for item_id in material_ids) or len(set(material_ids)) != len(material_ids):
            errors.append("data/catalog.json: material IDs must be present and unique")

        for item in materials:
            if not isinstance(item, dict):
                continue
            item_id = item.get("id", "<without id>")
            for field in ("title", "description", "url"):
                if not isinstance(item.get(field), str) or not item[field].strip():
                    errors.append(f"data/catalog.json: {item_id} needs a non-empty {field}")
            for field, dictionary in (("subjectId", "subjects"), ("sectionId", "sections"),
                                      ("formatId", "formats"), ("status", "publicationStatuses")):
                if item.get(field) not in dictionaries[dictionary]:
                    errors.append(f"data/catalog.json: {item_id} has unknown {field} {item.get(field)!r}")
            if item.get("examId") is not None and item["examId"] not in dictionaries["exams"]:
                errors.append(f"data/catalog.json: {item_id} has unknown examId {item['examId']!r}")
            if not isinstance(item.get("keywords"), list) or any(not isinstance(word, str) for word in item["keywords"]):
                errors.append(f"data/catalog.json: {item_id} keywords must be a list of strings")
            if not isinstance(item.get("showOnHome"), bool):
                errors.append(f"data/catalog.json: {item_id} showOnHome must be a boolean")
            if item.get("showOnHome") and item.get("status") != "published":
                errors.append(f"data/catalog.json: {item_id} cannot be featured unless published")
            if isinstance(item.get("url"), str):
                target, _ = resolve_target(ROOT / "index.html", item["url"])
                if target is None or not target.is_file():
                    errors.append(f"data/catalog.json: {item_id} points to missing local page {item['url']}")
                elif target in parsed_pages and parsed_pages[target].embed_workspaces != 1:
                    errors.append(f"{item['url']}: expected exactly one data-embed-workspace")
                shared_shelf = shared_formats.get(item.get("formatId"))
                if shared_shelf and not item["url"].startswith(f"shelves/{shared_shelf}/"):
                    errors.append(f"data/catalog.json: {item_id} must live in shelves/{shared_shelf}/")

    check_page_structure(parsed_pages, errors)
    check_sitemap(read_sitemap(errors), parsed_pages, catalog, errors)
    check_catalog_descriptions(parsed_pages, catalog, errors)
    check_og_images(parsed_pages, errors)
    check_metadata_files(errors)

    check_shelf_pages(parsed_pages, errors)
    check_bookmark_icons(parsed_pages, errors)
    check_site_chrome(parsed_pages, errors)
    check_critical_preloads(parsed_pages, errors)
    check_canonicals(parsed_pages, errors)
    check_font_formats(errors)
    check_material_typography(parsed_pages, errors)

    if errors:
        print("Static site checks failed:")
        for error in errors:
            print(f"- {error}")
        return 1

    print(f"Checked {len(parsed_pages)} HTML pages, static IDs, links, assets, shared chrome, "
          "catalog descriptions, sitemap, OG images, tracked metadata, folders and typography.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
