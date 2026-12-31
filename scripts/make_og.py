#!/usr/bin/env python3
"""Regenerate the link preview card (1200x630) from the live site: public/og.png, the Home
page (/); About and Contact use it too.

    ~/dev/dw3-lock scripts/terrain/.venv/bin/python scripts/make_og.py [--port 5321]

Heavy (dev server + headless WebGL): always run it through the machine lock.
Steps:
  1. scripts/serve.sh start PORT (a Vite dev server of this checkout)
  2. node scripts/make-og.mjs: photographs Home's first screen at 2400x1260 (the name and
     "stablecoins @tempo" in the night sky over the globe's curve)
  3. scripts/serve.sh stop PORT
  4. scales the capture to 1200x630 and writes it under BUDGET: lossless when it fits,
     else every channel rounded to a step of 2 or 3 (max error 1 level, invisible; the
     painted relief compresses ~20% better), never palette quantization (it flattens
     the relief)
  5. stamps provenance (impeccable embed-prompt) when the launcher is installed
Only PIL is needed (scripts/terrain/.venv has it).
"""
import argparse
import io
import os
import subprocess
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUDGET = 400 * 1024
# provenance stamp: the impeccable launcher (`impeccable embed-prompt <image> --prompt <text>`)
EMBED = os.environ.get("IMPECCABLE_BIN") or os.path.expanduser("~/.claude/skills/impeccable/scripts/impeccable")
CARDS = {
    "home": (
        os.path.join(ROOT, "public", "og.png"),
        "Link preview card for the Home page of Jason Li's site: a night sky, near-black blue "
        "#050810 deepening to #0b1630 at the foot; 'Jason Li' in Young Serif and 'stablecoins "
        "@tempo' in Schibsted Grotesk, paper white, at the upper left; the curve of the site's "
        "own painted globe (public/horizon.avif, a real render) rising from the foot of the card "
        "with a thin rim of blue air. Photographed by scripts/make-og.mjs from the live page's "
        "first screen (no redraw).",
    ),
}


def encode(im: Image.Image) -> bytes:
    for step in (1, 2, 3):
        q = im if step == 1 else im.point([min(255, round(v / step) * step) for v in range(256)] * 3)
        buf = io.BytesIO()
        q.save(buf, "PNG", optimize=True)
        if len(buf.getvalue()) <= BUDGET or step == 3:
            print(f"make_og: channel step {step}: {len(buf.getvalue()) / 1024:.0f} KB")
            return buf.getvalue()
    raise AssertionError("unreachable")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", default="5321")
    a = ap.parse_args()
    pages = list(CARDS)
    url = f"http://localhost:{a.port}"
    serve = os.path.join(ROOT, "scripts", "serve.sh")
    raws = {page: os.path.join(ROOT, "scripts", ".cache", "og", f"og-{page}-raw.png") for page in pages}
    if subprocess.run([serve, "start", a.port], cwd=ROOT).returncode != 0:
        return 1
    try:
        for page in pages:
            r = subprocess.run(
                ["node", os.path.join(ROOT, "scripts", "make-og.mjs"), "--url", url, "--out", raws[page]],
                cwd=ROOT,
            )
            if r.returncode != 0:
                return r.returncode
    finally:
        subprocess.run([serve, "stop", a.port], cwd=ROOT)

    for page in pages:
        out, prompt = CARDS[page]
        im = Image.open(raws[page]).convert("RGB")
        if abs(im.size[0] / im.size[1] - 1200 / 630) > 0.005 or im.size[0] < 1200:
            print(f"make_og: {page}: unexpected size {im.size}", file=sys.stderr)
            return 1
        im = im.resize((1200, 630), Image.LANCZOS)
        data = encode(im)
        with open(out, "wb") as f:
            f.write(data)
        print(f"make_og: wrote {out} ({len(data) / 1024:.0f} KB)")

        if os.path.exists(EMBED):
            subprocess.run([EMBED, "embed-prompt", out, "--prompt", prompt], cwd=ROOT, check=False)
        else:
            print("make_og: impeccable launcher not installed; provenance not stamped")
    return 0


if __name__ == "__main__":
    sys.exit(main())
