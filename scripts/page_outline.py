"""Print HTML dependencies, headings and inline JS symbols with original line numbers."""
import hashlib
import subprocess
import sys
import tempfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.entries = []
        self.inline = False
        self.blocks = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        line = self.getpos()[0]
        if tag == "script":
            kind = attrs.get("type", "").lower().split(";")[0]
            self.inline = "src" not in attrs and kind in (
                "", "module", "text/javascript", "application/javascript"
            )
            if attrs.get("src"):
                self.entries.append((line, attrs["src"]))
        if tag == "link" and attrs.get("rel") == "stylesheet" and attrs.get("href"):
            self.entries.append((line, attrs["href"]))
        if tag in ("h1", "h2", "h3"):
            self.entries.append((line, tag + " " + attrs.get("id", "")))

    def handle_endtag(self, tag):
        if tag == "script":
            self.inline = False

    def handle_data(self, data):
        if self.inline:
            self.blocks.append((self.getpos()[0], data))


def symbols(blocks):
    if not blocks:
        return []
    lines = []
    for start, code in blocks:
        while len(lines) < start:
            lines.append("")
        parts = code.split("\n")
        lines[-1] += ";" + parts[0]
        lines.extend(parts[1:])
    # An isolated scan keeps drafts out of the shared graph and its exports.
    with tempfile.TemporaryDirectory() as work:
        Path(work, "page.js").write_text("\n".join(lines), encoding="utf-8")
        subprocess.run(["graphify", "update", "."], cwd=work, check=True,
                       stdout=subprocess.DEVNULL)
        result = subprocess.run(["graphify", "outline", "page.js"], cwd=work,
                                check=True, text=True, stdout=subprocess.PIPE)
    entries = []
    for row in result.stdout.splitlines():
        if row.startswith("page.js:"):
            number, label = row[8:].split(maxsplit=1)
            entries.append((int(number), label))
    return entries


def main(path):
    path = path.resolve()
    name = path.relative_to(ROOT).as_posix()
    if path.suffix.lower() != ".html":
        raise SystemExit("Expected an HTML page")
    source = path.read_bytes()
    cache = ROOT / "graphify-out/cache/pages"
    cache.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha256(Path(__file__).read_bytes() + source).hexdigest()
    output = cache / (key + ".txt")
    if not output.exists():
        page = Page()
        page.feed(source.decode("utf-8"))
        page.close()
        entries = sorted(page.entries + symbols(page.blocks))
        output.write_text("".join(f"{n}  {label}\n" for n, label in entries), encoding="utf-8")
    for row in output.read_text(encoding="utf-8").splitlines():
        print(f"{name}:{row}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 scripts/page_outline.py FILE.html")
    main(Path(sys.argv[1]))
