/**
 * Data and type credits: the one list of what the site is made with (the README repeats it).
 * Keys match manifest.credits ids (INT acceptance: every manifest id appears).
 * Nothing here has to be printed on the site: the data is public domain or CC0, and the open
 * type's notice travels beside the font files (public/fonts/OFL.txt). The globe's climate
 * zones are our own model of the same inputs (scripts/terrain/lib/climate.py), so no
 * climate dataset is in the list.
 */
export interface Credit {
  id: string
  text: string
  url: string
  licenceUrl?: string
}

export const credits: Credit[] = [
  {
    id: 'etopo',
    text: 'Relief: ETOPO 2022, NOAA NCEI',
    url: 'https://doi.org/10.25921/fd45-gt74',
  },
  {
    id: 'ne',
    text: 'Natural Earth',
    url: 'https://www.naturalearthdata.com/',
  },
  {
    id: 'modis',
    text: 'Land cover: NASA MODIS MCD12Q1 v061 via NASA GIBS',
    url: 'https://www.earthdata.nasa.gov/data/catalog/lpcloud-mcd12q1-061',
  },
  {
    id: 'detail',
    text: 'Detail textures: Poly Haven / ambientCG (CC0)',
    url: 'https://polyhaven.com/',
    licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  },
  {
    id: 'castoro',
    text: 'Map lettering: Castoro by Tiro Typeworks (SIL OFL)',
    url: 'https://github.com/TiroTypeworks/Castoro',
    licenceUrl: 'https://openfontlicense.org/',
  },
  {
    id: 'schibsted-grotesk',
    text: 'Type: Schibsted Grotesk by Schibsted (SIL OFL)',
    url: 'https://github.com/schibsted/schibsted-grotesk',
    licenceUrl: 'https://openfontlicense.org/',
  },
  {
    id: 'young-serif',
    text: 'Titles: Young Serif by Bastien Sozeau (SIL OFL)',
    url: 'https://github.com/noirblancrouge/YoungSerif',
    licenceUrl: 'https://openfontlicense.org/',
  },
]
