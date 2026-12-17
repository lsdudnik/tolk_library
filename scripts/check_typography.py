"""Check rendered material typography: python3 scripts/check_typography.py shelves/...html [styles.css ...].

Uses the same Playwright Chromium installation as make_og_materials.py.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path
from urllib.parse import urlsplit

from check_site import ROOT, SITE_ORIGIN, PageParser, material_stylesheets, resolve_target


def affected_pages(changed: set[Path]) -> list[Path]:
    catalog = json.loads((ROOT / "data/catalog.json").read_text(encoding="utf-8"))
    pages = []
    for item in catalog["materials"]:
        page, _ = resolve_target(ROOT / "index.html", item["url"])
        if not page or not page.is_file():
            continue
        if page in changed:
            pages.append(page)
        elif any(path.suffix == ".css" for path in changed):
            parser = PageParser()
            parser.feed(page.read_text(encoding="utf-8"))
            if changed.intersection(material_stylesheets(page, parser)):
                pages.append(page)
    return pages


def serve(route):
    url = route.request.url
    if not url.startswith(SITE_ORIGIN):
        return route.abort()
    path, _ = resolve_target(ROOT / "index.html", urlsplit(url).path)
    if path and path.is_file():
        return route.fulfill(path=path)
    return route.fulfill(status=404)


MEASURE = """async () => {
  await document.fonts.ready;
  const visible = el => el.offsetHeight > 1 && el.offsetWidth > 1 &&
    getComputedStyle(el).visibility === 'visible' && !el.closest('.visually-hidden, [hidden]');
  const first = selector => Array.from(document.querySelectorAll(selector)).find(visible);
  const title = first('h1') || first('h2');
  // Custom layouts: allow only their specific display and control sizes.
  const path = location.pathname;
  const scale = /^\\/shelves\\/score-scales\\/scoring_scale(?:_[a-z_]+)?\\.html$/.test(path);
  const divisors = path === '/shelves/informatics/widget/divisors-widget.html';
  const verbs = path === '/shelves/foreign-languages/reference/verbos-espanoles.html';
  const titleMax = scale || divisors ? 48 : verbs ? 38 : 28;
  const errors = [];
  function check(el, role, minSize, maxSize, family, min, max) {
    const css = getComputedStyle(el), size = parseFloat(css.fontSize);
    const line = parseFloat(css.lineHeight) / size;
    const primary = css.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    if (size < minSize || size > maxSize || primary !== family ||
        !Number.isFinite(line) || line < min || line > max)
      errors.push(`${role}: ${css.fontSize}/${css.lineHeight} ${css.fontFamily}`);
  }
  if (!title) errors.push('no visible heading');
  else {
    const zauchka = (location.pathname.endsWith('/trainer/zauchka/index.html') ||
      location.pathname === '/shelves/history/trainer/zauchka-world/index.html') &&
      title.matches('h1') && title.textContent.trim().startsWith('Заучка.');
    // The shared compact header can shrink the title in short windows.
    check(title, 'title', zauchka && innerHeight > 800 ? 46 : 16,
          zauchka ? 46 : titleMax, 'Unbounded', 1.1, 1.21);
  }
  for (const el of document.querySelectorAll('h2, h3')) {
    if (el === title || !visible(el) || el.closest('#site-header, #site-footer, #tolk-cookie-banner')) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size > 28) errors.push(`${el.tagName} ${el.innerText.slice(0,32)}: ${size}px`);
  }
  const leads = new Set(document.querySelectorAll('.material-lead, .lead, .left > p'));
  for (const el of leads) {
    if (visible(el)) check(el, 'lead', 16, 16, 'Zen Maru Gothic', 1.54, 1.66);
  }
  for (const el of document.querySelectorAll('p, button, input, select, textarea, figcaption, pre, code')) {
    if (leads.has(el) || !visible(el) || el.closest('#site-header, #site-footer, #tolk-cookie-banner, svg')) continue;
    if (el.matches('input:not([type=text],[type=number],[type=search],[type=email])')) continue;
    if (el.matches('button') && !/[\\p{L}\\p{N}]/u.test(el.innerText)) continue;
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (scale && el.matches('input#inpPrim, input#inpTest, input#inpGrade') && size >= 24 && size <= 38) continue;
    if (divisors && el.matches('p.tool-lede') && size === 18) continue;
    if (verbs && el.matches('button.btn-pill') && size === 13) continue;
    if (verbs && el.matches('button.b-head') && Math.abs(size - 13.3333) < 0.01) continue;
    if (![12,14,16].includes(size)) errors.push(`${el.tagName} ${el.innerText.slice(0,32)}: ${size}px`);
  }
  return [...new Set(errors)];
}"""


def main(args: list[str]) -> int:
    pages = affected_pages({Path(arg).resolve() for arg in args})
    if not pages:
        print("No affected materials.")
        return 0
    from playwright.sync_api import sync_playwright

    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(reduced_motion="reduce", service_workers="block")
        page.route("**/*", serve)
        for path in pages:
            label = path.relative_to(ROOT).as_posix()
            for width, height in ((1440, 900), (1366, 768), (1024, 600), (768, 900),
                                  (480, 900), (390, 900), (320, 900)):
                page.set_viewport_size({"width": width, "height": height})
                page.goto(SITE_ORIGIN + label)
                errors.extend(f"{label} ({width}x{height}): {msg}" for msg in page.evaluate(MEASURE))
        browser.close()
    for error in errors:
        print(error)
    print(f"Typography: {len(pages)} materials, {len(errors)} errors.")
    return int(bool(errors))


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
