import type { Method } from './snow'

const FAV = 'favorites', METHOD = 'method'
const DEFAULT_FAVS = ['alta', 'vail', 'palisades', 'jackson', 'baker']

export const getFavs = (): string[] => JSON.parse(localStorage.getItem(FAV) ?? 'null') ?? DEFAULT_FAVS
export const setFavs = (ids: string[]) => localStorage.setItem(FAV, JSON.stringify(ids))
export const isFav = (id: string) => getFavs().includes(id)
export const toggleFav = (id: string) => setFavs(isFav(id) ? getFavs().filter(f => f !== id) : [...getFavs(), id])

export const getMethod = (): Method => (localStorage.getItem(METHOD) as Method) ?? 'slr'
export const setMethod = (m: Method) => localStorage.setItem(METHOD, m)
