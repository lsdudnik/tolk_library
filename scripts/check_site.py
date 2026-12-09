#!/usr/bin/env python3
"""Check local links and fragment targets in this static HTML site."""

from __future__ import annotations

import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parents[1]
SKIP_DIRS = {".git", ".github"}
CSS_URL = re.compile(r"url\(\s*(['\"]?)(.*?)\1\s*\)", re.IGNORECASE)


class PageParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.links: list[str] = []
        self.icon_hrefs: list[str] = []
        self.ids: set[str] = set()
        self.html_lang = ""
        self.meta_names: set[str] = set()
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
                self.meta_names.add(name.lower())
        if tag == "header" and ("site-header" in classes or values.get("id") == "site-header"):
            self.has_site_header = True
        if tag == "footer" and ("site-footer" in classes or values.get("id") == "site-footer"):
            self.has_site_footer = True
        if values.get("id"):
            self.ids.add(values["id"] or "")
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

        if not parser.html_lang:
            errors.append(f"{label}: <html> needs a lang attribute")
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


FS_TOKENS = ("--fs-title", "--fs-body", "--fs-hint", "--fs-code", "--fs-meta", "--fs-hero")
FS_HERO_ALLOWED = {"36px", "32px"}


def check_material_typography(parsed_pages: dict[Path, PageParser], errors: list[str]) -> None:
    for page in parsed_pages:
        relative = page.relative_to(ROOT)
        if relative.parts[0] != "shelves":
            continue
        # Site-like shelf pages (catalog indexes) are not materials.
        if relative.name == "index.html":
            continue
        try:
            content = page.read_text(encoding="utf-8")
        except (OSError, UnicodeError):
            continue
        uses_fs = any(token + ":" in content or token + " :" in content for token in FS_TOKENS)
        if not uses_fs:
            continue
        label = relative.as_posix()
        for token in FS_TOKENS:
            if not re.search(rf"{re.escape(token)}\s*:", content):
                errors.append(f"{label}: material typography scale is missing {token}")
        hero_match = re.search(r"--fs-hero\s*:\s*(\d+px)", content)
        if hero_match and hero_match.group(1) not in FS_HERO_ALLOWED:
            errors.append(f"{label}: --fs-hero must be 36px or 32px (found {hero_match.group(1)})")
        if "--fs-ui" in content:
            errors.append(f"{label}: use --fs-hint (14px) and --fs-meta (12px) instead of legacy --fs-ui")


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

    print(f"Checked {len(parsed_pages)} HTML pages, critical preloads, woff2 fonts, bookmark icons, shared chrome, local CSS files, catalog records, subject-format folders, and material typography scale.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
