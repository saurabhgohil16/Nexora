import { useImperativeHandle, useRef, type Ref } from 'react'
import gsap from 'gsap'
import { clamp, useDraw } from './playhead'
import { REGIONS, regionShares } from './series'

type Ring = [number, number][]

/** Rough outlines of the land (longitude, latitude). Only used to decide which dots of the grid are land. */
const LAND: Ring[] = [
  // North and Central America
  [[-166, 66], [-156, 71], [-140, 70], [-125, 70], [-110, 68], [-95, 69], [-82, 70], [-76, 63], [-64, 60], [-56, 52], [-60, 47], [-66, 44], [-70, 42], [-75, 38], [-76, 35], [-81, 31], [-80, 26], [-82, 25], [-84, 30], [-90, 29], [-97, 27], [-97, 22], [-94, 18], [-90, 19], [-87, 21], [-87, 16], [-83, 10], [-79, 8], [-80, 7], [-85, 10], [-92, 14], [-96, 16], [-105, 19], [-106, 23], [-112, 29], [-110, 24], [-115, 30], [-117, 33], [-122, 37], [-124, 43], [-124, 48], [-130, 54], [-136, 58], [-145, 60], [-152, 58], [-158, 56], [-164, 55], [-158, 59], [-165, 62]],
  // Greenland
  [[-53, 60], [-43, 60], [-23, 69], [-19, 76], [-22, 82], [-40, 83], [-58, 82], [-68, 78], [-60, 75], [-52, 68]],
  // South America
  [[-78, 8], [-72, 12], [-62, 10], [-52, 5], [-50, 0], [-44, -2], [-35, -6], [-37, -12], [-39, -18], [-41, -22], [-48, -26], [-53, -33], [-58, -38], [-65, -41], [-66, -46], [-69, -52], [-73, -52], [-75, -46], [-73, -38], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 0], [-77, 4]],
  // Europe and Asia
  [[-9, 37], [-9, 43], [-2, 43], [-1, 46], [-5, 48], [2, 51], [5, 53], [9, 54], [14, 54], [20, 55], [21, 57], [24, 58], [28, 59.5], [30, 60], [23, 60], [21, 61], [22, 63], [25, 65], [24, 66], [22, 66], [18, 63], [17, 61], [19, 60], [17, 57], [14, 56], [13, 56], [11, 58], [10, 59], [6, 58], [5, 61], [8, 63], [13, 66], [16, 69], [20, 70], [26, 71], [30, 70], [41, 67], [44, 68], [52, 69], [60, 69], [68, 69], [73, 72], [81, 73], [90, 75], [104, 77], [113, 74], [128, 73], [140, 73], [150, 70], [160, 70], [170, 69], [180, 68], [180, 65], [177, 62], [170, 60], [163, 60], [162, 56], [157, 51], [156, 57], [152, 59], [142, 59], [136, 55], [141, 53], [140, 48], [135, 43], [130, 42], [129, 36], [126, 35], [126, 39], [121, 39], [118, 38], [122, 36], [120, 33], [122, 30], [119, 25], [114, 22], [110, 21], [108, 18], [109, 12], [105, 9], [103, 13], [100, 13], [100, 8], [104, 1], [101, 3], [98, 8], [98, 16], [94, 16], [92, 21], [89, 22], [86, 20], [80, 15], [80, 10], [77, 8], [75, 12], [73, 17], [72, 21], [69, 22], [67, 25], [61, 25], [57, 26], [56, 27], [51, 28], [48, 30], [50, 26], [52, 24], [56, 25], [59, 22], [55, 17], [52, 16], [45, 13], [43, 13], [42, 17], [39, 21], [35, 28], [34, 31], [36, 34], [36, 37], [31, 37], [27, 37], [26, 40], [23, 40], [24, 38], [22, 37], [20, 40], [19, 42], [15, 45], [13, 45], [12, 44], [16, 41], [18, 40], [16, 38], [15, 40], [12, 42], [9, 44], [6, 43], [3, 43], [0, 40], [-1, 37], [-5, 36]],
  // Africa
  [[-17, 15], [-17, 21], [-13, 27], [-10, 30], [-6, 35], [-1, 35], [10, 37], [11, 33], [20, 31], [25, 32], [32, 31], [34, 28], [36, 23], [38, 18], [43, 12], [51, 12], [48, 5], [42, -1], [39, -6], [40, -15], [35, -20], [35, -25], [32, -29], [27, -34], [20, -35], [18, -32], [15, -27], [12, -17], [14, -10], [12, -5], [9, -1], [9, 4], [5, 6], [1, 6], [-4, 5], [-8, 4], [-13, 8], [-16, 12]],
  [[44, -25], [47, -25], [50, -16], [49, -12], [45, -16], [43, -22]],
  // Australia and the islands
  [[114, -22], [114, -26], [115, -34], [119, -35], [124, -33], [129, -32], [134, -33], [138, -35], [141, -38], [147, -39], [150, -37], [153, -31], [153, -25], [149, -21], [146, -19], [145, -15], [142, -11], [141, -17], [136, -15], [136, -12], [131, -12], [129, -15], [125, -14], [122, -18]],
  [[166, -46], [170, -46], [174, -41], [178, -38], [176, -37], [173, -35], [174, -39], [170, -43]],
  [[-5, 50], [1, 51], [2, 53], [-1, 55], [-2, 58], [-6, 58], [-5, 55], [-3, 54], [-5, 52]],
  [[-10, 52], [-6, 52], [-6, 55], [-10, 54]],
  [[-24, 64], [-14, 64], [-14, 66], [-22, 66]],
  [[130, 31], [132, 34], [136, 35], [140, 35], [141, 38], [142, 40], [141, 42], [145, 43], [143, 45], [140, 43], [139, 39], [136, 37], [133, 36], [130, 34]],
  [[95, 5], [99, 3], [104, -2], [106, -6], [102, -5], [98, 0]],
  [[109, 1], [112, 3], [117, 7], [119, 5], [118, 1], [116, -4], [111, -3], [109, -1]],
  [[105, -6], [110, -6], [115, -8], [110, -8], [106, -7]],
  [[131, -1], [135, -3], [141, -3], [147, -6], [150, -10], [144, -8], [138, -8], [133, -4]],
  [[120, 14], [122, 18], [124, 13], [126, 8], [122, 7], [121, 11]],
  [[-85, 22], [-78, 23], [-74, 20], [-78, 20]],
]
/** Water inside those outlines. */
const WATER: Ring[] = [
  [[-94, 58], [-80, 54], [-77, 62], [-86, 65], [-93, 62]],
  [[28, 42], [31, 46], [37, 46], [41, 42], [35, 41]],
  [[47, 37], [50, 37], [54, 40], [53, 45], [49, 46], [47, 43]],
]

function inside([px, py]: [number, number], ring: Ring) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

const W = 212
const H = 86
const STEP = 4.1
const place = (lon: number, lat: number): [number, number] => [((lon + 170) / 352) * W, ((78 - lat) / 136) * H]

const DOTS: [number, number][] = []
for (let lat = 74; lat > -56; lat -= STEP) {
  for (let lon = -168; lon < 181; lon += STEP) {
    const p: [number, number] = [lon, lat]
    if (LAND.some((ring) => inside(p, ring)) && !WATER.some((ring) => inside(p, ring))) DOTS.push(place(lon, lat))
  }
}
const HUBS = REGIONS.filter((r) => r.at)

export interface WorldMapHandle {
  /** Light up a place (longitude, latitude): something just happened there. */
  ping(at: [number, number]): void
}

/**
 * The world as a grid of dots. Each region glows by its share of the business at the moment under the playhead,
 * and a place lights up when something arrives from there.
 */
export function WorldMap({ ref, delay = 0, rings = true }: { ref?: Ref<WorldMapHandle>; delay?: number; rings?: boolean }) {
  const sweep = useRef<SVGRectElement>(null)
  const glows = useRef<(SVGCircleElement | null)[]>([])
  const cores = useRef<(SVGCircleElement | null)[]>([])
  const layer = useRef<SVGGElement>(null)

  useDraw(
    (m, rise) => {
      sweep.current?.setAttribute('width', (rise * W).toFixed(1))
      const shares = regionShares(m.day)
      HUBS.forEach((region, i) => {
        const share = shares[REGIONS.indexOf(region)]
        const grown = clamp(rise * 2 - 0.6 - i * 0.08)
        glows.current[i]?.setAttribute('r', (Math.sqrt(share) * 27 * grown).toFixed(2))
        cores.current[i]?.setAttribute('r', ((1.3 + share * 3.4) * grown).toFixed(2))
      })
    },
    { delay, duration: 1.5, ease: 'power2.inOut' },
  )

  useImperativeHandle(
    ref,
    () => ({
      ping(at) {
        const g = layer.current
        if (!g) return
        const [cx, cy] = place(at[0], at[1])
        const make = (cls: string) => {
          const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
          c.setAttribute('cx', cx.toFixed(1))
          c.setAttribute('cy', cy.toFixed(1))
          c.setAttribute('class', cls)
          c.setAttribute('r', '0')
          g.appendChild(c)
          return c
        }
        const core = make('crg-map__spark')
        gsap.fromTo(core, { attr: { r: 0 } }, { attr: { r: 2.6 }, duration: 0.3, ease: 'back.out(3)' })
        gsap.to(core, { opacity: 0, duration: 0.7, delay: 1.5, ease: 'power2.in', onComplete: () => core.remove() })
        if (!rings) return
        for (const wait of [0, 0.22]) {
          const ring = make('crg-map__ring')
          gsap.fromTo(ring, { attr: { r: 1.5 }, opacity: 0.95 }, { attr: { r: 19 }, opacity: 0, duration: 1.1, delay: wait, ease: 'power2.out', onComplete: () => ring.remove() })
        }
      },
    }),
    [rings],
  )

  return (
    <svg className="crg-map" width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Where people are using the product">
      <defs>
        <clipPath id="crg-map-sweep">
          <rect ref={sweep} x="0" y="0" height={H} />
        </clipPath>
        <radialGradient id="crg-map-glow">
          <stop offset="0" stopColor="var(--c1)" stopOpacity="0.6" />
          <stop offset="1" stopColor="var(--c1)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g clipPath="url(#crg-map-sweep)">
        <g className="crg-map__land">
          {DOTS.map(([cx, cy], i) => (
            <circle key={i} cx={cx.toFixed(1)} cy={cy.toFixed(1)} r="0.82" />
          ))}
        </g>
        {HUBS.map((region, i) => {
          const [cx, cy] = place(region.at![0], region.at![1])
          return (
            <g key={region.id}>
              <circle
                ref={(el) => {
                  glows.current[i] = el
                }}
                cx={cx}
                cy={cy}
                fill="url(#crg-map-glow)"
              />
              <circle
                ref={(el) => {
                  cores.current[i] = el
                }}
                cx={cx}
                cy={cy}
                className="crg-map__core"
              />
            </g>
          )
        })}
      </g>
      <g ref={layer} />
    </svg>
  )
}
