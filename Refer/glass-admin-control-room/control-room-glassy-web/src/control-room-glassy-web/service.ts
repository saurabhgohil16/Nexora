import gsap from 'gsap'
import { LIVE_ACTIVITY, type Activity } from './data'

/**
 * The live source of the sample: a few events soon after the page opens, then one every few seconds.
 * Replace it with your own (a WebSocket, server-sent events, polling): it only has to call `onEvent`,
 * and return a function that stops it.
 */
export function connectActivity(onEvent: (activity: Activity) => void) {
  const order: Activity[] = [LIVE_ACTIVITY.signup, LIVE_ACTIVITY.upgrade, LIVE_ACTIVITY.payment, LIVE_ACTIVITY.second, LIVE_ACTIVITY.pro, LIVE_ACTIVITY.third, LIVE_ACTIVITY.renewal, LIVE_ACTIVITY.fourth]
  let sent = 0
  let timer: gsap.core.Tween | null = null
  const wait = (seconds: number) => {
    timer = gsap.delayedCall(seconds, () => {
      onEvent({ ...order[sent % order.length], id: `live-${sent}` })
      sent++
      wait(sent < 3 ? 1.4 : 3.6)
    })
  }
  wait(1.8)
  return () => {
    timer?.kill()
  }
}
