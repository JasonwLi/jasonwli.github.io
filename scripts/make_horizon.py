#!/usr/bin/env python3
"""The still of the globe at the foot of every page (Home, About, Contact):
public/horizon.avif and public/horizon.webp, a 3000x1800 picture of Home's own live globe in
the horizon view (src/theme/choreography.ts HORIZON), cut out of its ground so the pages'
night sky shows around it. On Home the live globe comes up over this picture in the same
view, so the two must be the same object.

    ~/dev/dw3-lock scripts/terrain/.venv/bin/python scripts/make_horizon.py [--port 5321] [--season YYYY-MM-DD]

Heavy (dev server + headless WebGL): always run it through the machine lock. Run it again
whenever the globe's look changes (its paint, its monuments, its pins), so the still and
the live globe stay the same object.
Steps:
  1. scripts/serve.sh start PORT (a Vite dev server of this checkout)
  2. node scripts/make-horizon.mjs: photographs the globe alone on a black ground and on a
     white one
  3. scripts/serve.sh stop PORT
  4. true alpha from the pair, a = 1 - mean(white - black) / 255, and the colour
     un-premultiplied from the black capture: soft edges, cloud wisps and all, with no
     keying and no drawn mask
  5. writes the AVIF and the WebP, each under BUDGET
  6. stamps provenance (impeccable embed-prompt) when the launcher is installed
PIL and numpy are needed (scripts/terrain/.venv has both).
"""
import argparse
import os
import subprocess
import sys

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIZE = (3000, 1800)  # vite.config.ts STILL names the same numbers
BUDGET = 320 * 1024
EMBED = os.environ.get("IMPECCABLE_BIN") or os.path.expanduser("~/.claude/skills/impeccable/scripts/impeccable")
PROMPT = (
    "The globe at the foot of the pages of Jason Li's site: a real 3000x1800 render of the "
    "site's own painted terrain globe (its relief, seasonal snow, pins, route lines, monuments and "
    "map lettering), seen over the eastern Mediterranean from far out and tilted so the limb "
    "crosses the frame as one low curve cresting right of centre; cut out of its ground with a "
    "true alpha taken from a black-ground and a white-ground capture of the same frame. "
    "Photographed by scripts/make-horizon.mjs from the live globe on the home page (no redraw, no "
    "generated imagery)."
)


def cut_out(black: str, white: str) -> Image.Image:
    k = np.asarray(Image.open(black).convert("RGB")).astype(np.float32)
    w = np.asarray(Image.open(white).convert("RGB")).astype(np.float32)
    a = np.clip(1.0 - (w - k).mean(axis=2) / 255.0, 0.0, 1.0)
    rgb = np.where(a[..., None] > 0.004, k / np.maximum(a[..., None], 0.004), 0.0)
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype(np.uint8), "RGBA")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--port", default="5321")
    ap.add_argument("--season", default="2026-01-01")
    a = ap.parse_args()
    serve = os.path.join(ROOT, "scripts", "serve.sh")
    raw = os.path.join(ROOT, "scripts", ".cache", "horizon", "raw")
    if subprocess.run([serve, "start", a.port], cwd=ROOT).returncode != 0:
        return 1
    try:
        r = subprocess.run(
            ["node", os.path.join(ROOT, "scripts", "make-horizon.mjs"), "--url", f"http://localhost:{a.port}", "--out", raw, "--season", a.season],
            cwd=ROOT,
        )
        if r.returncode != 0:
            return r.returncode
    finally:
        subprocess.run([serve, "stop", a.port], cwd=ROOT)

    im = cut_out(f"{raw}-k.png", f"{raw}-w.png")
    if im.size != SIZE:
        print(f"make_horizon: unexpected size {im.size}", file=sys.stderr)
        return 1
    alpha = np.asarray(im)[..., 3] / 255.0
    limb = [int(np.argmax(alpha[:, min(SIZE[0] - 1, int(SIZE[0] * f))] > 0.5)) for f in (0, 0.25, 0.5, 0.75, 1)]
    print(f"make_horizon: alpha mean {alpha.mean():.3f}; limb y at 0/25/50/75/100% of the width: {limb}")
    # the pages' layout counts on the sky above the curve: the crest near the top, the left edge low
    if not (60 <= min(limb) <= 320 and limb[0] >= 1300):
        print("make_horizon: the limb is not where the pages expect it", file=sys.stderr)
        return 1

    for name, kw in (("horizon.avif", {"quality": 62}), ("horizon.webp", {"quality": 84, "method": 6})):
        out = os.path.join(ROOT, "public", name)
        q = dict(kw)
        while True:
            im.save(out, **q)
            size = os.path.getsize(out)
            if size <= BUDGET or q["quality"] <= 40:
                break
            q["quality"] -= 4
        print(f"make_horizon: wrote {out} ({size / 1024:.0f} KB, quality {q['quality']})")
        if size > BUDGET:
            print(f"make_horizon: {name} is over the {BUDGET // 1024} KB budget", file=sys.stderr)
            return 1
        if os.path.exists(EMBED):
            subprocess.run([EMBED, "embed-prompt", out, "--prompt", PROMPT], cwd=ROOT, check=False)
        else:
            print("make_horizon: impeccable launcher not installed; provenance not stamped")
    return 0


if __name__ == "__main__":
    sys.exit(main())
