"""D1b: our own climate zones (lib/climate.py), one class per master pixel.

Output: scripts/data/bake/physical/fill/zone.u8.npy (or .../physical/quick/fill/ with --quick),
the raster bake_physical (snow), bake_splats (biomes, trees) and bake_season (seasons) read.
Inputs: the masters elev_m, land, and the land cover with its gaps filled
(bake/paint/fill/igbp_filled, written here if bake_splats has not written it yet).
Quicklook: scripts/.cache/quicklook/zone.png (and zone_tw.png / zone_tc.png: the modelled
warm- and cold-month temperatures, also saved 2700 wide beside the raster as zone_tw_ql /
zone_tc_ql.f32.npy).

Run: ~/dev/dw3-lock scripts/terrain/.venv/bin/python scripts/terrain/bake_climate.py --check
     (--quick for the small masters; the full ones are read in bands)
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from lib import climate  # noqa: E402
from lib.io import load_master, save_png_rgb  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
QL = ROOT / "scripts" / ".cache" / "quicklook"

# quicklook colours, one per zone class (0 unused)
_HEX = ["#16223a", "#2f7a55", "#4a8a5e", "#6a9a6c", "#b08f58", "#9a8a6c", "#a8744a", "#9a8064", "#9c914b", "#8b8548",
        "#79794a", "#7fa05a", "#6f9358", "#5f8556", "#5fa46a", "#4f9670", "#458874", "#8f86a8", "#80789a", "#716b8c",
        "#625e7e", "#7f9cc0", "#6f8db4", "#607ea8", "#51709c", "#6aa7c4", "#5a98b8", "#4b89ac", "#3d7aa0", "#b9c4cc",
        "#eef2f6"]
LUT = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for h in _HEX], np.uint8)


def igbp_filled(quick: bool):
    from bake_splats import Cfg, igbp_filled as fill  # reads the fill, or writes it on first use

    return fill(Cfg(quick), load_master("land.u8", quick), load_master("lakes.u8", quick))


def temp_png(t: np.ndarray) -> np.ndarray:
    """-40..+35 C as a blue-white-red ramp."""
    x = np.clip((t + 40.0) / 75.0, 0, 1)[..., None]
    cold, mid, hot = np.array([30, 60, 150.0]), np.array([240, 240, 235.0]), np.array([190, 40, 30.0])
    c = np.where(x < 0.533, cold + (mid - cold) * (x / 0.533), mid + (hot - mid) * ((x - 0.533) / 0.467))
    return np.clip(np.rint(c), 0, 255).astype(np.uint8)


def checks(z: np.ndarray, land: np.ndarray) -> bool:
    """Places whose zone anyone can look up in an atlas: the model must land in the right family."""
    H, W = z.shape
    probes = [
        ("Amazon 3S 62W", -3, -62, "A"), ("Congo 0N 22E", 0, 22, "A"), ("Borneo 1N 114E", 1, 114, "A"),
        ("Sahara 24N 12E", 24, 12, "BW"), ("Arabia 22N 48E", 22, 48, "BW"), ("Gobi 43N 105E", 43, 105, "B"),
        ("Central Australia 25S 133E", -25, 133, "B"), ("Sahel 14N 2E", 14, 2, "B"), ("Mongolia 47N 104E", 47, 104, "BD"),
        ("Andalusia 37.5N 5W", 37.5, -5, "CB"), ("Paris 48.8N 2.5E", 48.8, 2.5, "C"), ("Ireland 53N 8W", 53, -8, "C"),
        ("Georgia US 33N 83W", 33, -83, "C"), ("Pampas 34S 61W", -34, -61, "C"), ("New Zealand 39S 176E", -39, 176, "C"),
        ("Moscow 55.7N 37.6E", 55.7, 37.6, "D"), ("Minnesota 46N 94W", 46, -94, "D"), ("Yakutia 62N 130E", 62, 130, "D"),
        ("Manchuria 46N 126E", 46, 126, "D"), ("Quebec 52N 72W", 52, -72, "D"), ("Finland 63N 27E", 63, 27, "D"),
        ("Taimyr 74N 100E", 74, 100, "E"), ("Boothia 70N 94W", 70, -94, "E"), ("Tibet 33N 88E", 33, 88, "E"),
        ("Greenland 72N 40W", 72, -40, "E"), ("Antarctica 80S 60E", -80, 60, "E"), ("Lhasa valley 29.7N 91.1E", 29.7, 91.1, "CDBE"),
        ("N India 27N 80E", 27, 80, "CB"), ("Central India 20N 79E", 20, 79, "AB"), ("Kenya highlands 0.5S 36.5E", -0.5, 36.5, "CA"),
    ]
    ok_all = True
    for nm, la, lo, want in probes:
        j0, i0 = int((90 - la) / 180 * H), int((lo + 180) / 360 * W)
        r = max(1, H // 1350)
        win = z[max(0, j0 - r):j0 + r + 1, max(0, i0 - r):i0 + r + 1]
        lw = land[max(0, j0 - r):j0 + r + 1, max(0, i0 - r):i0 + r + 1] >= 128
        v = win[lw] if lw.any() else win.ravel()
        k = int(np.bincount(v.ravel(), minlength=31).argmax())
        code = climate.CODES[k]
        ok = code.startswith("BW") if want == "BW" else code[0] in want
        ok_all &= ok
        print(f"  [{'PASS' if ok else 'FAIL'}] {nm:28s} {code:4s} (want {want})")
    return ok_all


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--quick", action="store_true")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    t0 = time.time()
    elev, land = load_master("elev_m.i16", a.quick), load_master("land.u8", a.quick)
    igbp = igbp_filled(a.quick)
    glacier, shelf = load_master("glacier.u8", a.quick), load_master("iceshelf.u8", a.quick)
    fields = climate.model(climate.reduce_to_grid(elev, land, igbp))
    H, W = igbp.shape
    s = max(1, W // 2700)  # the quicklooks and the saved temperatures are 2700 wide
    z = np.empty((H, W), np.uint8)
    tw, tc = (np.empty((H // s, W // s), np.float32) for _ in range(2))
    share = np.zeros(31)
    band = 432  # a multiple of s
    for r0 in range(0, H, band):  # in bands: the full masters never sit in memory as floats
        r1 = min(H, r0 + band)
        ice = np.maximum(np.asarray(glacier[r0:r1]), np.asarray(shelf[r0:r1]))
        k, w_, c_ = climate.classify_rows(fields, elev, igbp, r0, r1, ice, ice_rows=True)
        z[r0:r1] = k
        tw[r0 // s:r1 // s], tc[r0 // s:r1 // s] = w_[::s, ::s], c_[::s, ::s]
        wt = np.cos(np.radians(90.0 - (np.arange(r0, r1) + 0.5) * 180.0 / H))[:, None] * (np.asarray(land[r0:r1]) >= 128)
        share += np.bincount(k.ravel(), weights=wt.ravel(), minlength=31)[:31]
    share /= share.sum()
    out = ROOT / "scripts/data/bake/physical" / ("quick/fill" if a.quick else "fill") / "zone.u8.npy"
    out.parent.mkdir(parents=True, exist_ok=True)
    np.save(out, z)
    np.save(out.with_name("zone_tw_ql.f32.npy"), tw)
    np.save(out.with_name("zone_tc_ql.f32.npy"), tc)
    tag = "zone_quick" if a.quick else "zone"
    lm = np.asarray(land[::s, ::s]) >= 128
    img = LUT[z[::s, ::s]]
    img[~lm] = LUT[0]
    save_png_rgb(img, QL / f"{tag}.png")
    for nm, t in (("tw", tw), ("tc", tc)):
        im = temp_png(t)
        im[~lm] = LUT[0]
        save_png_rgb(im, QL / f"{tag}_{nm}.png")
    print("  land share by family: " + ", ".join(
        f"{fam} {100 * sum(share[k] for k in range(1, 31) if climate.CODES[k][0] == fam):.1f}%" for fam in "ABCDE"))
    ok = checks(z, land) if a.check else True
    print(f"bake_climate {'quick' if a.quick else 'full'}: {out.relative_to(ROOT)} {time.time() - t0:.0f}s "
          f"{'OK' if ok else 'CHECKS FAILED'}")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
