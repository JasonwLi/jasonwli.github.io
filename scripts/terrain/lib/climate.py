"""Our own climate zones, from nothing but the globe's own inputs.

The paint needs to know, for every piece of land, whether it is tropical, dry, cold in
winter, too cold for trees, and when its dry season falls. There is no climate dataset in
this bake: this module works those out from latitude, elevation (ETOPO), the shape of
land, sea and ice (Natural Earth) and the land cover (MODIS IGBP), all of which the bake
already has. It is a model, written here, not a measurement.

How it reasons, in order:

  1. Temperature. A warm-month and a cold-month temperature at sea level come from
     tables by latitude, for the open coast and for the heart of a continent (wet or dry),
     mixed by CONTINENTALITY. Sea air is carried inland on the west winds and wears off over
     land (faster over mountains); it comes back over open water, a wide ocean wholly, a
     narrow sea hardly. In the tropics it comes from both sides. Seas that freeze in winter
     (those whose shores are very cold) stop counting as sea for the winter and chill their
     shores in summer, as an ice cap chills the land round it. Winters are harder still at
     the far end of the greatest continent.
     Height then cools the air: the local relief at the free-air rate, a broad plateau by
     less (high ground heats the air above it).
  2. Dryness. Plants are the rain gauge: the land cover within a couple of hundred km
     says how wet a region is (forest wet, open shrub and bare ground dry), as long as it is
     warm enough that openness means drought and not cold. Cool places and winter-rain
     places need less rain to count as moist, as in the zone scheme itself.
  3. Tundra. Where the warmest month stays under 10 C, the scheme's own line; standing
     forest overrules the tables (trees mean the summer reaches 10 C).
  4. Seasons of rain. Winter-dry where the tropics' summer rains hold: near the equator
     everywhere, and further from it the deeper inland from the eastern ocean a place lies,
     or the higher its plateau stands; and on the monsoon side of Asia: a hot summer, a
     great width of land to the west and open ocean not too far to the east (further is
     allowed towards the tropics), but not the ocean's own shore, which has rain or snow
     in every season. Open ocean is water with mostly water round it, so island arcs and
     narrow seas do not count as its shore. No limit here is a parallel of latitude: each
     is bent by distance from the sea or by height, so the map has no ruled edges.
     Summer-dry on the west sides of the continents at 30-45 degrees, as far inland as
     the air of a great ocean to the west reaches (the Mediterranean carries it east),
     and less far from the equator inland; otherwise no dry season. A
     small island far out at sea has none. In the tropics the share of evergreen forest
     around a place says how long the dry season is, and less of it is asked for close to
     the equator, which the rain belt crosses twice a year.

The result is written as a class per pixel in the classic climate-zone scheme (the scheme
of Köppen and Geiger: 30 classes, numbered below), because every table downstream is
keyed by it: bake_physical (snow), lib/paint (biomes, trees), bake_season (seasons).
"""
from __future__ import annotations

import numpy as np
from scipy import ndimage

# the working grid for the smooth fields: 16 arc-min cells
CW, CH = 1350, 675
KM_PER_DEG = 111.195
CELL_DEG = 360.0 / CW

# ---- class numbers (the zone scheme's usual order)
AF, AM, AW, BWH, BWK, BSH, BSK = 1, 2, 3, 4, 5, 6, 7
CSA, CWA, CFA, DSA, DWA, DFA, ET, EF = 8, 11, 14, 17, 21, 25, 29, 30
CODES = ["--", "Af", "Am", "Aw", "BWh", "BWk", "BSh", "BSk", "Csa", "Csb", "Csc", "Cwa", "Cwb", "Cwc", "Cfa", "Cfb",
         "Cfc", "Dsa", "Dsb", "Dsc", "Dsd", "Dwa", "Dwb", "Dwc", "Dwd", "Dfa", "Dfb", "Dfc", "Dfd", "ET", "EF"]

# ---- temperature tables by |latitude| (deg C at sea level), (north, south). The south is its
# own table past 30 degrees: a ring of cold ocean with almost no land in it, round an ice cap
_LAT = np.array([0, 10, 20, 30, 40, 50, 60, 70, 80, 90], np.float64)
# warmest month: on the open coast; deep in a continent under forest (cloud, wet ground);
# deep in a continent over dry ground
TW_SEA = (np.array([27.0, 27.5, 27.5, 25.5, 22.0, 17.5, 14.5, 11.0, 5.0, -1.0]),
          np.array([27.0, 27.0, 26.5, 23.5, 18.5, 11.0, 4.0, -1.0, -8.0, -12.0]))
TW_WET = (np.array([27.0, 28.5, 29.5, 28.5, 25.5, 21.5, 18.5, 14.5, 5.0, -1.0]),
          np.array([27.0, 28.5, 29.0, 26.5, 21.5, 14.0, 6.0, -1.0, -8.0, -12.0]))
TW_DRY = (np.array([27.0, 33.0, 36.0, 37.0, 31.0, 24.0, 19.5, 14.5, 5.0, -1.0]),
          np.array([27.0, 30.5, 33.5, 32.5, 25.5, 15.5, 6.0, -1.0, -8.0, -12.0]))
# annual range (warmest month minus coldest): open coast / heart of a continent
RG_SEA = (np.array([1.0, 2.0, 5.0, 9.0, 11.0, 12.0, 13.5, 15.0, 20.0, 26.0]),
          np.array([1.0, 2.0, 5.0, 7.0, 7.0, 6.0, 7.0, 15.0, 24.0, 30.0]))
RG_LAND = (np.array([2.0, 8.0, 15.0, 23.0, 29.0, 37.0, 43.0, 44.0, 40.0, 38.0]),
           np.array([2.0, 6.0, 13.0, 16.0, 16.0, 13.0, 12.0, 20.0, 30.0, 32.0]))
RANGE_POW = 1.6  # the range grows slowly at first with distance from the sea, then fast
FAR_RANGE_C = 9.0  # more again at the far end of the greatest continent: winter air that has
FAR_KM = (4000.0, 9000.0)  # crossed this much land since the ocean (east Asia's winters),
FAR_LAT, FAR_SOUTH_KM, FAR_WALL_M = 36.0, 1800.0, 1500.0  # and drains south from there until mountains stop it

# ---- how sea air travels
L_LAND_KM = 2000.0  # sea air wears off over this much lowland
L_SEA_KM = 1100.0  # and comes back over open water this wide; a narrow sea gives little back (the cube of its width)
BARRIER_M = 900.0  # ground this high wears it off twice as fast (quadratic above)
COAST_KM = 220.0  # any shore tempers the land beside it, whatever the wind:
COAST_SHARE = (0.7, 0.28)  # much in the tropics, little in the westerlies (east coasts take the land's air)
FREEZE_C = -9.0  # a sea freezes where its winter air (the ocean's own, as far as ocean air reaches it; its shores' otherwise) is colder
ICE_CHILL_C, ICE_CHILL_KM = 7.0, 300.0  # its ice lingers into summer and chills the shores this much, this far; an ice cap does the same to the land round it
ICE_SUMMER_FLOOR_C = 4.0  # but not below this at sea level: the ice is melting, and the land beside it is bare

# ---- lapse rates, C per km: free air over local relief, less over a broad plateau
LAPSE_W, LAPSE_W_PLATEAU = 6.0, 4.5
LAPSE_C, LAPSE_C_PLATEAU = 5.5, 3.0  # winter: a high plateau sits in the sun above the cold pooled below
PLATEAU_KM = 150.0
DRY_HEAT_FADE_M = (2000.0, 4500.0)  # the extra heat of dry ground is a lowland thing: gone on the highest plateaus

# ---- land cover (MODIS IGBP 1..17) as a rain gauge: wetness 0..1; -1 says nothing
WET = np.full(256, -1.0, np.float32)
for _c, _v in ((1, .85), (2, 1.0), (3, .8), (4, .9), (5, .9), (6, .40), (7, .12), (8, .72), (9, .58), (10, .40),
               (11, .90), (12, .60), (14, .70), (16, .0)):
    WET[_c] = _v
TREES = np.zeros(256, bool)  # trees stand here: the summer reaches 10 C whatever the tables say
TREES[[1, 2, 3, 4, 5, 8]] = True
EVERGREEN_BROADLEAF = 2
LAND_ICE = 15
BARREN = 16
MOIST_KM = 180.0
LOCAL_SHARE = 0.35  # how much a pixel's own cover counts against its region's
DRY_DESERT, DRY_STEPPE, DRY_DESERT_BARE = 0.78, 0.55, 0.70
DRY_COOL = 0.0015  # added to both thresholds per degree the year averages under 24 C: cool air needs less rain
DRY_WINTER_RAIN = (0.12, 0.08)  # added (steppe, desert) where the rain comes in winter: it is worth more
# the tropics' dry season, read off the evergreen broadleaf forest within ~100 km: rain all year where
# its share is over the first number, a short dry season over the second. The rain belt crosses the
# equator twice a year, so the dry season there is short whatever has been cleared: each share
# falls by (its second number) at the equator, fading out between EQ_LAT degrees
EBF_ALL_YEAR, EBF_SHORT_DRY, EQ_LAT = (0.6, 0.3), (0.3, 0.2), (4.0, 9.0)
OCEANIC_EBF, OCEANIC_LAND = 0.65, (0.03, 0.15)  # an island counts as that much forest where land is this small a share of the 300 km round it

# ---- the rain's season
SUMMER_DRY_INLAND = 10.0  # degrees the summer-dry belt's far edge falls back by where no ocean air from the west arrives
WINTER_DRY_LAT = (21.0, 30.0)  # the tropics' summer rains reach the first latitude on an eastern shore, the second deep inland:
WINTER_DRY_EAST_KM, WINTER_DRY_PLATEAU_M = (300.0, 1800.0), (600.0, 1400.0)  # this much land since the open ocean to the east, or a plateau this high
EAST_SPREAD_KM, EAST_BLUR_KM = 150.0, 100.0  # that distance takes the shortest way within the first, and is smoothed over the second
# monsoon Asia: this much land to the west, an ocean this near to the east, fading out by this latitude
# (the ocean here is open sea: water with at least this share of water within OPEN_SEA_KM of it);
OPEN_SEA, OPEN_SEA_KM = (0.6, 0.8), 1000.0
MONSOON_WEST_KM, MONSOON_EAST_KM, MONSOON_LAT = (5000.0, 7000.0), (1800.0, 3200.0), (58.0, 68.0)
# not on the open ocean's own shore in the north, which has rain or snow in every season: a strip that
# opens out of the tropics (over SHORE_FROM_LAT), this wide in the warm south (fading in over the two
# distances) and narrow north of MONSOON_SHORE_LAT
MONSOON_SHORE_KM, MONSOON_SHORE_LAT, SHORE_FROM_LAT = ((500.0, 1100.0), (80.0, 200.0)), (31.0, 35.0), (22.0, 27.0)
MONSOON_WARM_C = (13.0, 17.0)  # and only under a hot summer: the monsoon is drawn in by the land's heat
MONSOON_SOUTH_EXTRA_KM, MONSOON_SOUTH_LAT = 2400.0, (28.0, 36.0)  # it goes this much further from the eastern ocean south of the first latitude, no further north of the second
SHORE_MIN_KM = 30.0  # the strip counts from this far inland, so it opens from the coast as a wedge


def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, np.float32) - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def _tab(tab, lat):
    """A (north, south) pair of tables read at signed latitudes (degrees)."""
    lat = np.asarray(lat, np.float64)
    a = np.abs(lat)
    return np.where(lat >= 0, np.interp(a, _LAT, tab[0]), np.interp(a, _LAT, tab[1])).astype(np.float32)


def _row_lat(h):
    return 90.0 - (np.arange(h) + 0.5) * 180.0 / h


def blur(a: np.ndarray, km: float) -> np.ndarray:
    """Gaussian of about `km` on the working grid: true distance east-west at every latitude."""
    a = np.asarray(a, np.float32)
    sy = km / (KM_PER_DEG * CELL_DEG)
    out = ndimage.gaussian_filter1d(a, sy, axis=0, mode="nearest")
    cos = np.maximum(np.cos(np.radians(_row_lat(CH))), 0.02)
    for j in range(CH):
        out[j] = ndimage.gaussian_filter1d(out[j], min(sy / cos[j], CW / 5.0), mode="wrap")
    return out


def blur_ratio(num, den, km, fallback=0.5, floor=1e-3):
    n, d = blur(num, km), blur(den, km)
    return np.where(d > floor, n / np.maximum(d, floor), fallback).astype(np.float32)


def reduce_to_grid(elev, land, igbp, rows_per_band: int = 34) -> dict:
    """Block-average the master rasters (any size that is a multiple of the working grid)."""
    H, W = land.shape
    F = W // CW
    assert W == CW * F and H == CH * F, (W, H)
    names = ("land", "elev", "wet", "wetw", "ebf", "ice")
    out = {k: np.zeros((CH, CW), np.float32) for k in names}

    def red(a):
        return a.reshape(-1, F, CW, F).mean(axis=(1, 3), dtype=np.float64).astype(np.float32)

    for j0 in range(0, CH, rows_per_band):
        j1 = min(CH, j0 + rows_per_band)
        sl = slice(j0 * F, j1 * F)
        la = np.asarray(land[sl], np.float32) / 255.0
        g = np.asarray(igbp[sl]).astype(np.int64)
        wet = WET[g]
        ok = (wet >= 0).astype(np.float32) * la
        out["land"][j0:j1] = red(la)
        out["elev"][j0:j1] = red(np.maximum(np.asarray(elev[sl], np.float32), 0) * la)
        out["wet"][j0:j1] = red(np.maximum(wet, 0) * ok)
        out["wetw"][j0:j1] = red(ok)
        out["ebf"][j0:j1] = red((g == EVERGREEN_BROADLEAF) * la)
        out["ice"][j0:j1] = red((g == LAND_ICE) * la)
    out["elev"] = np.where(out["land"] > 1e-3, out["elev"] / np.maximum(out["land"], 1e-3), 0).astype(np.float32)
    return out


def _march(landf, elev, frozen, east_to_west: bool = False, poleward: bool = False) -> np.ndarray:
    """Sea air carried along each row by the wind: 1 over open ocean, wearing off over land.
    poleward: the wind also climbs a row's worth of distance toward the pole for every one it
    goes along (the south-westerlies of the high latitudes; north-westerlies in the south)."""
    cos = np.maximum(np.cos(np.radians(_row_lat(CH))), 0.02)
    step = 1.41421 if poleward else 1.0
    dx = (CELL_DEG * KM_PER_DEG * cos * step).astype(np.float32)
    water = (landf < 0.5) & ~frozen
    wear = np.exp(-dx[:, None] * (1.0 + (np.where(frozen, 0, elev) / BARRIER_M) ** 2) / L_LAND_KM).astype(np.float32)
    rows = np.arange(CH, dtype=np.float64)
    # the row the air was in one column ago: nearer the equator by cos(lat) rows
    src = np.clip(rows + np.where(_row_lat(CH) >= 0, cos, -cos), 0, CH - 1) if poleward else None
    m = np.ones(CH, np.float32)
    left = np.ones(CH, np.float32)  # what the air carried when it left the last shore
    run = np.full(CH, 9000.0, np.float32)  # unbroken water behind, km
    out = np.empty((CH, CW), np.float32)
    cols = range(CW - 1, -1, -1) if east_to_west else range(CW)
    for lap in range(2):  # the second lap starts from what the first carried round the world
        for i in cols:
            if poleward:
                m, left, run = (np.interp(src, rows, v).astype(np.float32) for v in (m, left, run))
            s = water[:, i]
            run = np.where(s, run + dx, 0.0)
            over_land = m * wear[:, i]
            left = np.where(s, left, over_land)
            m = np.where(s, 1.0 - (1.0 - left) * np.exp(-(run / L_SEA_KM) ** 3), over_land)
            if lap:
                out[:, i] = m
    return out


def _great_ocean(landf, elev, east_to_west: bool = False, open_sea=None):
    """(air of a great ocean upwind 0..1, km of land crossed since that ocean) along each row.
    A great ocean is a long unbroken run of water along the row; or, with open_sea (0..1 per
    cell), water with mostly water for a long way round it, which island chains do not break."""
    dx = (CELL_DEG * KM_PER_DEG * np.maximum(np.cos(np.radians(_row_lat(CH))), 0.02)).astype(np.float32)
    wear = np.exp(-dx[:, None] * (1.0 + (elev / BARRIER_M) ** 2) / 2500.0).astype(np.float32)
    sea = landf < 0.5
    run = np.zeros(CH, np.float32)  # unbroken water behind, km
    m = np.zeros(CH, np.float32)
    dist = np.full(CH, 9000.0, np.float32)
    om = np.empty((CH, CW), np.float32)
    od = np.empty((CH, CW), np.float32)
    cols = range(CW - 1, -1, -1) if east_to_west else range(CW)
    for lap in range(2):
        for i in cols:
            s = sea[:, i]
            run = np.where(s, run + dx, 0.0)
            great = smoothstep(1500.0, 3500.0, run) if open_sea is None else open_sea[:, i]
            m = np.where(s, np.maximum(m, great), m * wear[:, i])
            dist = np.where(s, np.where(great > 0.5, 0.0, dist), dist + dx)
            if lap:
                om[:, i] = m
                od[:, i] = dist
    return om, od


def model(g: dict) -> dict:
    """The smooth fields on the working grid, from the block-averaged inputs."""
    landf, elev = g["land"], g["elev"]
    lat = _row_lat(CH)[:, None].astype(np.float32)
    alat = np.abs(lat)
    sea = landf < 0.5
    none = np.zeros_like(sea)
    hsm = ndimage.gaussian_filter(elev, 1.0, mode=("nearest", "wrap"))  # the march reads ranges, not peaks
    trop = 1.0 - smoothstep(12.0, 26.0, alat)  # in the tropics sea air comes from both sides
    high = smoothstep(45.0, 60.0, alat)  # in the high latitudes it also comes up from the south-west
    share = COAST_SHARE[1] + (COAST_SHARE[0] - COAST_SHARE[1]) * trop

    def sea_air(frozen):
        w = _march(landf, hsm, frozen)
        e = _march(landf, hsm, frozen, east_to_west=True)
        p = _march(landf, hsm, frozen, poleward=True)
        return np.clip(np.maximum(w * (1 - trop) + np.maximum(w, e) * trop, p * high), 0, 1)

    def continentality(air, frozen):
        sh = share * np.clip(2.0 * blur((sea & ~frozen).astype(np.float32), COAST_KM), 0, 1)
        return (1.0 - np.maximum(air, sh)).astype(np.float32)

    plateau = blur_ratio(elev * landf, landf, PLATEAU_KM, fallback=0.0)
    relief = elev - plateau
    ocean_w, dist_w = _great_ocean(landf, hsm)
    # for the monsoon: land crossed since open ocean on either side, island arcs and narrow seas not counting
    open_sea = smoothstep(OPEN_SEA[0], OPEN_SEA[1], blur(sea.astype(np.float32), OPEN_SEA_KM))
    _, land_w = _great_ocean(landf, hsm, open_sea=open_sea)
    _, land_e = _great_ocean(landf, hsm, east_to_west=True, open_sea=open_sea)
    # each row was marched on its own: take the shortest way within EAST_SPREAD_KM to the north or
    # south as well (a long island lying east-west is all shore), and smooth the rows together
    rows = int(round(EAST_SPREAD_KM / (KM_PER_DEG * CELL_DEG)))
    land_e = blur(ndimage.minimum_filter1d(land_e, 2 * rows + 1, axis=0, mode="nearest"), EAST_BLUR_KM)
    land_w = blur(land_w, EAST_BLUR_KM)

    # summer: every sea is open; the land is as hot as it is dry
    wet0 = blur_ratio(g["wet"], g["wetw"], MOIST_KM)
    air_s = sea_air(none)
    cont_s = continentality(air_s, none)
    tw_land = _tab(TW_WET, lat) + (_tab(TW_DRY, lat) - _tab(TW_WET, lat)) * (1.0 - wet0) \
        * (1.0 - smoothstep(DRY_HEAT_FADE_M[0], DRY_HEAT_FADE_M[1], plateau))
    tw_sl = _tab(TW_SEA, lat) + (tw_land - _tab(TW_SEA, lat)) * cont_s

    far = smoothstep(FAR_KM[0], FAR_KM[1], dist_w) * (lat >= FAR_LAT)
    dy = 180.0 / CH * KM_PER_DEG
    for j in range(int(np.argmax(lat[:, 0] < FAR_LAT)), CH // 2):  # that cold air drains south, row by row
        far[j] = far[j - 1] * np.exp(-dy / FAR_SOUTH_KM - dy * (hsm[j] / FAR_WALL_M) ** 2 / 400.0)

    def cold(cont):
        rg = _tab(RG_SEA, lat) + (_tab(RG_LAND, lat) + FAR_RANGE_C * far - _tab(RG_SEA, lat)) * cont ** RANGE_POW
        return tw_sl - rg

    # winter: a sea freezes where its air is cold enough, and stops counting as sea. Its air is
    # the open ocean's as far as ocean air reaches it, and its shores' otherwise (judged once,
    # from the open-water winter: judged again and again, the ice would march down every coast)
    tc = cold(cont_s) - (LAPSE_C_PLATEAU * plateau + LAPSE_C * relief) / 1000.0
    shore_tc = blur_ratio(tc * landf, landf, 300.0, fallback=5.0)
    ocean_tc = _tab(TW_SEA, lat) - _tab(RG_SEA, lat)
    frozen = sea & (air_s * ocean_tc + (1.0 - air_s) * shore_tc < FREEZE_C) & (alat > 40.0)
    cont_w = continentality(sea_air(frozen), frozen)
    tc_sl = cold(cont_w)
    icy = np.maximum(frozen.astype(np.float32), g["ice"])
    chilled = tw_sl - ICE_CHILL_C * np.clip(2.0 * blur(icy, ICE_CHILL_KM), 0, 1)
    tw_sl = np.maximum(chilled, np.minimum(tw_sl, ICE_SUMMER_FLOOR_C))  # melting ice chills no further than this

    # warmth at the working grid, to keep cold-open ground out of the rain gauge
    tw_c = tw_sl - (LAPSE_W_PLATEAU * plateau + LAPSE_W * relief) / 1000.0
    warm = smoothstep(9.0, 13.0, tw_c)
    moist = blur_ratio(g["wet"] * warm, g["wetw"] * warm, MOIST_KM)
    ebf = blur_ratio(g["ebf"], landf, 110.0, fallback=0.0)
    # a small island far out at sea is rained on all year, whatever grows on it
    ebf = np.maximum(ebf, OCEANIC_EBF * (1.0 - smoothstep(OCEANIC_LAND[0], OCEANIC_LAND[1], blur(landf, 300.0))))
    return {"tw_sl": tw_sl, "tc_sl": tc_sl, "plateau": plateau, "moist": moist, "ebf": ebf,
            "ocean_w": ocean_w, "land_w": land_w, "land_e": land_e, "cont": cont_w, "frozen": frozen.astype(np.float32)}


def _up(field: np.ndarray, r0: int, r1: int, H: int, W: int) -> np.ndarray:
    """Bilinear from the working grid to rows r0..r1 of an H x W raster (wraps east-west)."""
    fj = (np.arange(r0, r1) + 0.5) * CH / H - 0.5
    fi = (np.arange(W) + 0.5) * CW / W - 0.5
    j0 = np.floor(fj).astype(np.int64)
    i0 = np.floor(fi).astype(np.int64)
    tj = (fj - j0).astype(np.float32)[:, None]
    ti = (fi - i0).astype(np.float32)[None, :]
    ja, jb = np.clip(j0, 0, CH - 1), np.clip(j0 + 1, 0, CH - 1)
    ia, ib = i0 % CW, (i0 + 1) % CW
    top = field[ja][:, ia] * (1 - ti) + field[ja][:, ib] * ti
    bot = field[jb][:, ia] * (1 - ti) + field[jb][:, ib] * ti
    return (top * (1 - tj) + bot * tj).astype(np.float32)


def classify_rows(f: dict, elev, igbp, r0: int, r1: int, glacier=None, ice_rows: bool = False):
    """(zone class uint8, warm-month C, cold-month C) for rows r0..r1 of the master raster.
    glacier: ice cover 0..255, the whole raster, or just these rows with ice_rows."""
    H, W = igbp.shape
    lat = _row_lat(H)[r0:r1].astype(np.float32)[:, None]
    alat = np.abs(lat)
    h = np.maximum(np.asarray(elev[r0:r1], np.float32), 0)
    g = np.asarray(igbp[r0:r1]).astype(np.int64)
    plateau = _up(f["plateau"], r0, r1, H, W)
    relief = h - plateau
    tw = _up(f["tw_sl"], r0, r1, H, W) - (LAPSE_W_PLATEAU * plateau + LAPSE_W * relief) / 1000.0
    tc = _up(f["tc_sl"], r0, r1, H, W) - (LAPSE_C_PLATEAU * plateau + LAPSE_C * relief) / 1000.0
    del plateau, relief, h
    tw = np.where(TREES[g], np.maximum(tw, 10.5), tw)  # trees stand here
    tc = np.minimum(tc, tw - 0.5)
    tm = 0.5 * (tw + tc)
    half = np.maximum(0.5 * (tw - tc), 0.05)
    months10 = 12.0 / np.pi * np.arccos(np.clip((10.0 - tm) / half, -1.0, 1.0))

    polar = tw < 10.0  # too cold for trees

    # the rain's season
    ocean_w = _up(f["ocean_w"], r0, r1, H, W)
    north = lat >= 0
    # the summer-dry belt reaches furthest from the equator on the open west coast and less far
    # inland, so its edge is a curve and not a parallel
    back = SUMMER_DRY_INLAND * (1.0 - ocean_w)
    band = np.where(north, smoothstep(29.0, 32.0, alat) * (1 - smoothstep(43.0 - back, 47.0 - back, alat)),
                    smoothstep(28.0, 31.0, alat) * (1 - smoothstep(37.5 - back, 41.0 - back, alat)))
    winter_rain = band * smoothstep(0.3, 0.6, ocean_w)
    summer_dry = winter_rain > 0.5
    del ocean_w, band, back
    # winter-dry: the tropics' summer rains, and the monsoon side of Asia behind the greatest
    # continent's winter high
    dist_e = _up(f["land_e"], r0, r1, H, W)
    # (towards the tropics the summer monsoon comes off the southern ocean too and goes deeper)
    deeper = MONSOON_SOUTH_EXTRA_KM * (1.0 - smoothstep(MONSOON_SOUTH_LAT[0], MONSOON_SOUTH_LAT[1], alat))
    monsoon = north * smoothstep(MONSOON_WEST_KM[0], MONSOON_WEST_KM[1], _up(f["land_w"], r0, r1, H, W)) \
        * (1 - np.clip((dist_e - (MONSOON_EAST_KM[0] + deeper)) / (MONSOON_EAST_KM[1] - MONSOON_EAST_KM[0]), 0.0, 1.0)) \
        * (1 - smoothstep(MONSOON_LAT[0], MONSOON_LAT[1], alat)) \
        * smoothstep(MONSOON_WARM_C[0], MONSOON_WARM_C[1], tw)
    # the ocean's own shore has rain (or snow) in every season: a strip that opens out of the
    # tropics and is wide in the warm south, narrow in the north
    t = smoothstep(MONSOON_SHORE_LAT[0], MONSOON_SHORE_LAT[1], alat)
    wide = smoothstep(SHORE_FROM_LAT[0], SHORE_FROM_LAT[1], alat)
    lo = (MONSOON_SHORE_KM[0][0] + (MONSOON_SHORE_KM[1][0] - MONSOON_SHORE_KM[0][0]) * t) * wide
    hi = (MONSOON_SHORE_KM[0][1] + (MONSOON_SHORE_KM[1][1] - MONSOON_SHORE_KM[0][1]) * t) * wide
    shore = north * (1.0 - np.clip((dist_e + SHORE_MIN_KM - lo) / np.maximum(hi - lo, 1e-3), 0.0, 1.0))
    # the tropics' summer rains hold furthest from the equator deep inland from the eastern ocean
    # (whose winter fronts and trade winds keep its own side of a continent wet all year) and on
    # high plateaus, which stand above that air: so the limit is a curve, never a parallel
    inland = np.maximum(smoothstep(WINTER_DRY_EAST_KM[0], WINTER_DRY_EAST_KM[1], dist_e),
                        smoothstep(WINTER_DRY_PLATEAU_M[0], WINTER_DRY_PLATEAU_M[1], _up(f["plateau"], r0, r1, H, W)))
    reach = WINTER_DRY_LAT[0] + (WINTER_DRY_LAT[1] - WINTER_DRY_LAT[0]) * inland
    winter_dry = ~summer_dry & (shore <= 0.5) & ((alat < reach) | (monsoon > 0.5))
    del lo, hi, wide, shore, inland, deeper
    rain = np.where(summer_dry, 0, np.where(winter_dry, 1, 2))  # s, w, f
    del winter_dry, monsoon, reach, dist_e, t

    # dryness, read off the plants
    moist = _up(f["moist"], r0, r1, H, W)
    wet = WET[g]
    dry = LOCAL_SHARE * (1.0 - np.where(wet >= 0, wet, moist)) + (1.0 - LOCAL_SHARE) * (1.0 - moist)
    del moist, wet
    can_be_dry = (tw >= 13.0) & ((tw >= 17.0) | (tm >= 2.0))  # openness means drought only where it is warm
    cool = DRY_COOL * np.clip(24.0 - tm, 0.0, 30.0)
    desert = can_be_dry & (dry > np.where(g == BARREN, DRY_DESERT_BARE, DRY_DESERT) + cool
                           + DRY_WINTER_RAIN[1] * winter_rain)
    steppe = can_be_dry & ~desert & (dry > DRY_STEPPE + cool + DRY_WINTER_RAIN[0] * winter_rain)
    del dry, cool, summer_dry, winter_rain

    heat = np.where(tw >= 22.0, 0, np.where(months10 >= 3.5, 1, 2))  # a, b, c (3.5: whole months, rounded)
    ebf = _up(f["ebf"], r0, r1, H, W)
    # tropical: by the evergreen forest around; less of it is asked for near the equator
    eq = 1.0 - smoothstep(EQ_LAT[0], EQ_LAT[1], alat)
    k = np.where(ebf >= EBF_ALL_YEAR[0] - EBF_ALL_YEAR[1] * eq, AF, np.where(ebf >= EBF_SHORT_DRY[0] - EBF_SHORT_DRY[1] * eq, AM, AW))
    del eq
    del ebf
    temperate = tc < 18.0
    k = np.where(temperate & (tc > 0.0), CSA + 3 * rain + heat, k)
    cold_d = temperate & (tc <= 0.0)
    k = np.where(cold_d, DSA + 4 * rain + np.where((heat == 2) & (tc < -38.0), 3, heat), k)
    k = np.where(steppe, np.where(tm >= 18.0, BSH, BSK), k)
    k = np.where(desert, np.where(tm >= 18.0, BWH, BWK), k)
    k = np.where(polar, np.where(tw <= 0.0, EF, ET), k)
    if glacier is not None:  # an ice sheet is the ice cap whatever the tables say
        k = np.where(np.asarray(glacier if ice_rows else glacier[r0:r1]) >= 128, EF, k)
    return k.astype(np.uint8), tw, tc


def zones(elev, land, igbp, glacier=None, band_rows: int = 432, fields_out: dict | None = None) -> np.ndarray:
    """The zone class for every pixel of the master rasters."""
    f = model(reduce_to_grid(elev, land, igbp))
    if fields_out is not None:
        fields_out.update(f)
    H, W = igbp.shape
    out = np.empty((H, W), np.uint8)
    for r0 in range(0, H, band_rows):
        r1 = min(H, r0 + band_rows)
        out[r0:r1] = classify_rows(f, elev, igbp, r0, r1, glacier)[0]
    return out
