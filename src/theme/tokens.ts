/**
 * The Horizon palette as sRGB hex, converted from the OKLCH values in
 * src/styles/tokens.css. THREE.Color parses hex as sRGB and converts to linear
 * under ColorManagement, so shader uniforms built from these are correct.
 *
 * Colours flow one way: tokens.css -> this file -> the globe's pins, route, label
 * outlines and loading sphere. `node scripts/check-tokens.mjs` keeps the two in
 * parity (within 1 LSB).
 */
export const tokens = {
  // sky: blue-black overhead, deep blue at the foot
  ink: '#050810', //          oklch(0.135 0.020 265) top of the sky, the name tag's ground
  inkDeep: '#020408', //      oklch(0.105 0.016 265) lightbox, pin cores
  inkRaised: '#121929', //    oklch(0.215 0.034 265) row hover, hovered pin core
  inkField: '#16273f', //     oklch(0.270 0.050 258) loading sphere, fallback disc
  halo: '#020205', //         oklch(0.090 0.012 265) hard outline over the paint
  skyMid: '#060c19', //       oklch(0.155 0.030 265) the sky halfway down
  skyLow: '#0b1630', //       oklch(0.205 0.055 265) the sky at the foot of the page
  air: '#7ea7f3', //          oklch(0.730 0.120 262) the rim of air around the globe
  // paper: every word, figure and rule
  paper: '#f2f4f9', //        oklch(0.968 0.006 265)
  paper2: '#b3bed2', //       oklch(0.800 0.030 262)
  paper3: '#8c99af', //       oklch(0.680 0.036 262)
  rule: '#283042', //         oklch(0.310 0.035 265) row hairlines, loading graticule
  ruleStrong: '#606c84', //   oklch(0.530 0.040 265) region rules, control boundaries
  // sand: the page in hand, the mark beside the globe's hint
  sand: '#ebc989', //         oklch(0.850 0.090 82)
  sandHi: '#f7dead', //       oklch(0.910 0.070 84)
  // red: the place in hand
  post: '#ee4f34', //         oklch(0.645 0.200 32)
  postHi: '#fa724e', //       oklch(0.710 0.175 36)
  // globe-side: the painted map's own inks (not page colours)
  labelLand: '#321f0f', //    oklch(0.260 0.040 60) umber ink for ranges/deserts
  labelSea: '#bbd2de', //     oklch(0.850 0.030 230) italic sea/ocean names
  labelClimate: '#030504', // oklch(0.110 0.008 165 / 0.75); alpha in labelClimateAlpha
  chartBrass: '#e1b761', //   oklch(0.800 0.115 84) the sea chart's wind roses
  chartBrass2: '#b18c4a', //  oklch(0.660 0.095 80) rhumb lines
  chartBrassWorn: '#69502e', // oklch(0.450 0.060 75) faint rhumbs
} as const

export type TokenName = keyof typeof tokens

/** Alpha that goes with tokens.labelClimate. */
export const labelClimateAlpha = 0.75
/** Post-light OKLab L cap for painted land, both map modes, deserts included. */
export const landCapL = 0.66
/** Mean OKLab L of the sea (hue 240-250). */
export const seaL = 0.34
