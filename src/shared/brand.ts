/// <reference types="vite/types/importMeta.d.ts" />

/** Who the app is for. The defaults are neutral; an optional, git-ignored `branding/brand.json` replaces any of them. */
export interface Brand {
  name: string
  subtitle: string
  /** Small line at the bottom of the start screen. */
  footer: string
  /** Title of the session made on first run. */
  sessionTitle: string
  /** Line under the title of the wall. */
  wallLine: string
  /** Organisers, without «ال»: used as «ال…» and «لل…». */
  team: string
  /** Tells the model who is answering. */
  audience: string
  /** Who and what «بكره …» must not reach the big screen about, besides family: the hosts and their place. */
  respected: string[]
  /** Machine-readable line of the entry permit, Latin capitals with `<` between words. */
  permitCode: string
  /** Organisers' password until one is saved in the settings. Empty: the first person at the lock chooses it. */
  staffPassword: string
}

const DEFAULTS: Brand = {
  name: 'Your Next Chapter',
  subtitle: 'سنة جديدة 2027',
  footer: 'YOUR NEXT CHAPTER · 2027',
  sessionTitle: 'سهرة رأس السنة',
  wallLine: 'كل كارت هنا هو خطوة جاية لحد فينا.',
  team: 'منظمين',
  audience: 'شباب في سهرة رأس السنة',
  respected: ['المنظمين', 'السهرة', 'المكان'],
  permitCode: 'HAPPY<NEW<YEAR',
  staffPassword: ''
}

const own = import.meta.glob<Partial<Brand>>('../../branding/brand.json', { eager: true, import: 'default' })

export const BRAND: Brand = { ...DEFAULTS, ...Object.values(own)[0] }
