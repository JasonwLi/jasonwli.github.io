import { countryName, type TravelLocation } from '../data/travel'

/** '12 photographs', '1 photograph' */
export function photoCount(n: number): string {
  return `${n} photograph${n === 1 ? '' : 's'}`
}

/** a place's second line: where it is, and what pressing its pin opens */
export function placeMeta(loc: TravelLocation): string {
  const country = countryName(loc.cc)
  return loc.photos.length ? `${country} · ${photoCount(loc.photos.length)}` : country
}
