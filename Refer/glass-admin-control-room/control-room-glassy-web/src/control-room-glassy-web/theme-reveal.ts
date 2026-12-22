import gsap from 'gsap'

/**
 * Change how the page looks as a circle that spreads from a point (the button that was pressed).
 *
 * A still copy of the page as it looks now is laid over it; `apply` then switches the real page underneath, and
 * a round hole in the copy grows from (x, y) until the copy is gone. The copy is plain DOM (no framework state),
 * so this works for any page: charts, images and half-finished animations are simply frozen for that moment.
 */
export function themeReveal(root: HTMLElement, x: number, y: number, apply: () => void, duration = 0.8) {
  const copy = root.cloneNode(true) as HTMLElement
  copy.setAttribute('aria-hidden', 'true')
  copy.setAttribute('data-part', 'theme-copy')
  copy.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'))
  Object.assign(copy.style, { position: 'absolute', left: '0', top: '0', zIndex: '60', pointerEvents: 'none', borderRadius: '0' })
  root.appendChild(copy)
  apply()

  const far = Math.max(Math.hypot(x, y), Math.hypot(root.offsetWidth - x, y), Math.hypot(x, root.offsetHeight - y), Math.hypot(root.offsetWidth - x, root.offsetHeight - y))
  const hole = { r: 0 }
  const cut = () => {
    const mask = `radial-gradient(circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, transparent ${hole.r.toFixed(1)}px, #000 ${(hole.r + 1.2).toFixed(1)}px)`
    copy.style.setProperty('-webkit-mask-image', mask)
    copy.style.setProperty('mask-image', mask)
  }
  cut()
  return gsap.to(hole, { r: far + 2, duration, ease: 'power2.inOut', onUpdate: cut, onComplete: () => copy.remove() })
}
