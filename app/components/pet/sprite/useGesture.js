import { useEffect, useState } from 'react'
import { gestureOf, gesturing } from '@/app/components/pet/sprite/gestures'

const listen = (node, type, callback, signal) => {
  node.addEventListener(type, callback, { signal })
}

export const useGesture = (slot, actor, driven) => {
  const [pose, setPose] = useState(null)

  useEffect(() => {
    const node = slot.current
    if (!node || driven) return

    const trigger = node.closest('.pet-spot, [role="button"]') ?? node
    const farm = node.closest('.ranch-ground')
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const controller = new AbortController()
    const { signal } = controller
    let visible = false
    let timer
    let tick = 0
    let greeting = node.closest('#pet-hero') && !actor.pose.asleep ? 0 : -20
    let perk = -20
    let previous

    const next = () => {
      if (farm?.hasAttribute('data-paused') || trigger.dataset.arriving === 'waiting') return

      let reaction
      if (trigger.matches(':active')) reaction = 'press'
      else if (tick - perk < 3) reaction = 'perk'
      else if (tick - greeting < 11) reaction = 'greet'
      else if (trigger.matches('[data-watching]')) reaction = 'watch'

      const time = reaction === 'greet' ? tick - greeting : tick
      const cue = gestureOf(actor, time, reaction)
      const key = cue.join(',')
      if (previous !== key) {
        setPose({ actor, cue })
        previous = key
      }
      tick += 1
    }

    const sync = () => {
      clearInterval(timer)
      if (media.matches) {
        previous = null
        setPose(null)
        return
      }
      if (!visible || document.hidden) return

      next()
      timer = setInterval(next, 100)
    }

    const notice = () => {
      if (!visible || media.matches) return

      greeting = tick
      perk = tick
      next()
    }

    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })

    watch.observe(node)
    listen(trigger, 'pointerenter', notice, signal)
    listen(trigger, 'pointerdown', notice, signal)
    listen(trigger, 'focus', notice, signal)
    listen(media, 'change', sync, signal)
    listen(document, 'visibilitychange', sync, signal)

    return () => {
      controller.abort()
      watch.disconnect()
      clearInterval(timer)
    }
  }, [slot, actor, driven])

  return pose?.actor === actor && !driven ? gesturing(actor, pose.cue) : actor
}
