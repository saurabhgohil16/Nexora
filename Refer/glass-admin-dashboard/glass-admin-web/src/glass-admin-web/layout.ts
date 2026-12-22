import type { PageId } from './data'

/**
 * The page body is 1160 × 698. Every section is laid out with the same nine sheets of glass: pane i of one page
 * becomes pane i of the next, so changing section moves and resizes the glass instead of swapping pages.
 * A pane a page does not use (null) shrinks away where it stands.
 */
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export const BODY = { w: 1160, h: 698 }
export const PANES = 9
const G = 14
const TILE = (BODY.w - 3 * G) / 4 // 279.5
const col = (i: number) => i * (TILE + G)
const tiles = (h: number): Rect[] => [0, 1, 2, 3].map((i) => ({ x: col(i), y: 0, w: TILE, h }))

export const LAYOUTS: Record<PageId, (Rect | null)[]> = {
  home: [
    ...tiles(118),
    { x: 0, y: 132, w: 740, h: 306 }, // revenue trend
    { x: 754, y: 132, w: 406, h: 306 }, // today
    { x: 0, y: 452, w: 520, h: 246 }, // recent orders
    { x: 534, y: 452, w: 300, h: 246 }, // regions
    { x: 848, y: 452, w: 312, h: 246 }, // AI usage
  ],
  users: [
    ...tiles(118),
    { x: 0, y: 132, w: 796, h: 352 }, // heat map
    { x: 810, y: 132, w: 350, h: 352 }, // countries
    { x: 0, y: 498, w: 452, h: 200 }, // sign-ups
    { x: 466, y: 498, w: 286, h: 200 }, // devices
    { x: 766, y: 498, w: 394, h: 200 }, // cohorts
  ],
  finance: [
    { x: 814, y: 0, w: 166, h: 188 },
    { x: 994, y: 0, w: 166, h: 188 },
    { x: 814, y: 202, w: 166, h: 188 },
    { x: 994, y: 202, w: 166, h: 188 },
    { x: 0, y: 0, w: 800, h: 390 }, // revenue vs expenses
    { x: 820, y: 404, w: 340, h: 294 }, // unit economics
    { x: 0, y: 404, w: 372, h: 294 }, // where the money goes
    { x: 386, y: 404, w: 420, h: 294 }, // AI cost by model
    null,
  ],
  products: [
    ...tiles(352),
    { x: 0, y: 366, w: 540, h: 332 }, // units by product
    { x: 554, y: 366, w: 330, h: 332 }, // inventory
    { x: 898, y: 366, w: 262, h: 332 }, // ratings & returns
    null,
    null,
  ],
}

/** The one sheet the page opens from: every pane starts as the whole body. */
export const SHEET: Rect = { x: 0, y: 0, w: BODY.w, h: BODY.h }

/** Pace-1 choreography of a change of section, in seconds. */
export const MOVE = {
  out: 0.16, // old contents fade
  start: 0.05, // panes start moving
  travel: 0.72, // each pane's journey
  stagger: 0.016,
  /** Moves the instant the section is clicked and settles softly (an in-out ease sat still for a third of its time). */
  ease: 'expo.out',
  /**
   * When pane i's contents begin to arrive, counted from the swap: once the pane has covered ~97 % of its journey
   * (expo.out gets there at half its time), so a card never fades in on glass that is still travelling.
   */
  arrive: (i: number) => MOVE.start + MOVE.travel * 0.5 + i * MOVE.stagger - MOVE.out,
}
