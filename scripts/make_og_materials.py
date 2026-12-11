#!/usr/bin/env python3
"""Превью (OG) для материалов из data/catalog.json.

Запускать из корня репозитория:
    pip install playwright && playwright install chromium
    python3 scripts/make_og_materials.py              # все материалы
    python3 scripts/make_og_materials.py server-log   # только указанные id
Результат: assets/images/og/<id>.png, 1200x630.
"""
import base64
import json
import mimetypes
import sys
from pathlib import Path

from playwright.sync_api import Error, sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/images/og"
BASE = "http://og.local/"

PAGE = r"""<!doctype html>
<meta charset="utf-8">
<link rel="stylesheet" href="/assets/css/fonts.css">
<canvas width="1200" height="630"></canvas>
<script>
const canvas = document.querySelector('canvas'), c = canvas.getContext('2d');
const HEAD = 'Unbounded', TEXT = '"Zen Maru Gothic"', MONO = '"Anonymous Pro"';
const WIDTH = 668;
const DESC_FONT = `500 24px ${TEXT}`;
const DESC_STEP = 34;

function box(x, y, w, h, r, color) {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = color; c.fill();
}
function text(str, x, y, font, color) {
  c.font = font; c.fillStyle = color; c.fillText(str, x, y);
}
function wrap(str, font) {
  c.font = font;
  const rows = [];
  for (const p of str.trim().split(/\n+/)) {
    let row = '';
    for (const word of p.split(/ +/)) {
      const next = row ? row + ' ' + word : word;
      if (row && c.measureText(next).width > WIDTH) { rows.push(row); row = word; }
      else row = next;
    }
    rows.push(row);
  }
  return rows;
}

// Делим текст на предложения, сохраняя знаки конца предложения.
function sentences(str) {
  return (str.match(/[^.!?…]+(?:[.!?…]+["»”)]*|$)/g) || [])
    .map(s => s.trim()).filter(Boolean);
}

// Оставляем столько целых предложений, сколько влезает в отведённые строки.
function fitDescription(value, maxRows) {
  const full = value.trim();
  if (!full) return { text: '', cut: false };
  if (wrap(full, DESC_FONT).length <= maxRows) return { text: full, cut: false };

  let kept = '';
  for (const sentence of sentences(full)) {
    const candidate = kept ? kept + ' ' + sentence : sentence;
    if (wrap(candidate, DESC_FONT).length <= maxRows) kept = candidate;
    else break;
  }
  if (kept) return { text: kept, cut: true };

  // Ни одно предложение целиком не влезло — обрезаем по словам.
  const rows = wrap(full, DESC_FONT).slice(0, maxRows);
  let last = rows[rows.length - 1];
  while (last && c.measureText(last + '…').width > WIDTH) last = last.slice(0, -1);
  rows[rows.length - 1] = last.replace(/[\s,.;:–—-]+$/, '') + '…';
  return { text: rows.join(' '), cut: true };
}

window.draw = async ({ subject, title, description }) => {
  // грузим нужные начертания и подмножества именно для этого текста
  const all = subject.toUpperCase() + title + description + 'ТОЛКОВАЯ МЕТОДИЧКА 0123456789…—';
  await Promise.all([`600 40px ${HEAD}`, `500 24px ${TEXT}`, `700 24px ${MONO}`, `500 21px ${HEAD}`]
    .map(f => document.fonts.load(f, all)));

  // favicon как в шапке сайта; задаём размер, чтобы SVG не получил поля
  const svg = (await (await fetch('/assets/images/favicon.svg')).text())
    .replace('<svg ', '<svg width="72" height="72" ');
  const logo = new Image();
  logo.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await logo.decode().catch(() => {});
  c.textBaseline = 'middle';

  c.fillStyle = '#F5F5F5'; c.fillRect(0, 0, 1200, 630);
  c.strokeStyle = 'rgba(216,214,201,.55)'; c.lineWidth = 1;
  c.beginPath();
  for (let x = 30; x < 1200; x += 40) { c.moveTo(x, 0); c.lineTo(x, 630); }
  for (let y = 35; y < 630; y += 40) { c.moveTo(0, y); c.lineTo(1200, y); }
  c.stroke();
  box(52, 52, 740, 526, 28, '#fff');
  box(52, 100, 7, 350, 3, '#E85416');

  [[836, 124, '#303236', '#F68352'], [936, 164, '#E85416', '#F5F5F5'], [1036, 88, '#D8D6C9', '#303236']]
    .forEach(([x, y, fill, mark], i) => {
      c.save();
      c.shadowColor = 'rgba(48,50,54,.16)'; c.shadowBlur = 18; c.shadowOffsetY = 8;
      box(x, y, 88, 540 - y, 16, fill);
      c.restore();
      box(x + 22, y + 28, 44, 7, 3, mark);
      box(x + 22, y + 46, 44, 7, 3, mark);
      text('0' + (i + 1), x + 31, 506, `700 22px ${MONO}`, mark);
    });
  box(820, 540, 320, 10, 5, '#6F7378');

  // подпись как в шапке: круглое лого и название в две строки
  c.save();
  c.beginPath(); c.arc(128, 520, 36, 0, Math.PI * 2); c.clip();
  c.drawImage(logo, 92, 484, 72, 72);
  c.restore();
  c.letterSpacing = '-0.04em';
  text('ТОЛКОВАЯ', 184, 507, `500 21px ${HEAD}`, '#303236');
  text('МЕТОДИЧКА', 184, 535, `500 21px ${HEAD}`, '#303236');
  c.letterSpacing = '0px';

  text(subject.toUpperCase(), 92, 112, `700 26px ${MONO}`, '#E85416');

  let size = 54, rows;
  for (; size >= 30; size -= 2) {
    rows = wrap(title, `600 ${size}px ${HEAD}`);
    if (rows.length <= 3 && rows.every(r => c.measureText(r).width <= WIDTH)) break;
  }
  if (size < 30) throw new Error('Название не помещается: ' + title);
  let y = 146 + size * .6;
  rows.forEach(r => { text(r, 90, y, `600 ${size}px ${HEAD}`, '#303236'); y += size * 1.2; });

  y += 8;
  const max = Math.max(0, Math.min(4, Math.floor((456 - y) / DESC_STEP) + 1));
  const fitted = fitDescription(description, max);
  wrap(fitted.text, DESC_FONT).slice(0, max)
    .forEach(r => { text(r, 92, y, DESC_FONT, '#52555A'); y += DESC_STEP; });

  return { png: canvas.toDataURL('image/png').split(',')[1], cut: fitted.cut };
};
</script>"""


def serve(route):
    """Отдаёт шаблон и файлы репозитория (шрифты, favicon)."""
    path = route.request.url.removeprefix(BASE).split("?")[0]
    if not path:
        return route.fulfill(body=PAGE, content_type="text/html")
    file = ROOT / path
    if not file.is_file():
        return route.fulfill(status=404)
    route.fulfill(path=file, content_type=mimetypes.guess_type(file.name)[0] or "font/woff2")


def main(ids):
    catalog = json.loads((ROOT / "data/catalog.json").read_text(encoding="utf-8"))
    subjects = {s["id"]: s["name"] for s in catalog["subjects"]}
    visible = {s["id"] for s in catalog["publicationStatuses"] if s["discoverable"]}
    materials = [m for m in catalog["materials"] if m["status"] in visible]
    if unknown := set(ids) - {m["id"] for m in materials}:
        sys.exit(f"Нет таких материалов: {', '.join(sorted(unknown))}")
    if ids:
        materials = [m for m in materials if m["id"] in ids]

    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.route(BASE + "**", serve)
        page.goto(BASE)
        failed = []
        for m in materials:
            try:
                result = page.evaluate("data => window.draw(data)", {
                    "subject": subjects.get(m["subjectId"], ""),
                    "title": m["title"],
                    "description": m.get("description", ""),
                })
            except Error as error:
                failed.append(m["id"])
                print(f"{m['id']}: не создано. {error.message.splitlines()[0]}")
                continue
            (OUT / f"{m['id']}.png").write_bytes(base64.b64decode(result["png"]))
            note = "  (описание обрезано по концу предложения)" if result["cut"] else ""
            print(f"{m['id']}.png{note}")
        browser.close()
    print(f"Готово: {len(materials) - len(failed)} шт. в {OUT.relative_to(ROOT)}")
    if failed:
        sys.exit(f"Сократите название и запустите ещё раз: {' '.join(failed)}")


if __name__ == "__main__":
    main(sys.argv[1:])
