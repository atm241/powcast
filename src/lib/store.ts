import type { Method } from './snow'

const FAV = 'favorites', METHOD = 'method'
const DEFAULT_FAVS = ['alta', 'vail', 'palisades', 'jackson', 'baker']

export const getFavs = (): string[] => JSON.parse(localStorage.getItem(FAV) ?? 'null') ?? DEFAULT_FAVS
export const setFavs = (ids: string[]) => localStorage.setItem(FAV, JSON.stringify(ids))
export const isFav = (id: string) => getFavs().includes(id)
export const toggleFav = (id: string) => setFavs(isFav(id) ? getFavs().filter(f => f !== id) : [...getFavs(), id])

export const getMethod = (): Method => (localStorage.getItem(METHOD) as Method) ?? 'slr'
export const setMethod = (m: Method) => localStorage.setItem(METHOD, m)

export type Rank = 'n3' | 'n5' | 'n10' | 'p3'
export const RANKS: { id: Rank; label: string; long: string }[] = [
  { id: 'p3', label: 'Past 3d', long: 'past 3 days' },
  { id: 'n3', label: 'Next 3d', long: 'next 3 days' },
  { id: 'n5', label: 'Next 5d', long: 'next 5 days' },
  { id: 'n10', label: 'Next 10d', long: 'next 10 days' },
]
export const getRank = (): Rank => (localStorage.getItem('rank') as Rank) ?? 'n5'
export const setRank = (r: Rank) => localStorage.setItem('rank', r)

// Each render takes a ticket; a slow load whose page has since been replaced checks it and drops its result.
let renderGen = 0
export const beginRender = () => { const g = ++renderGen; return () => g === renderGen }
