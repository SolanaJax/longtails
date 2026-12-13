'use client'

import { useEffect, useRef } from 'react'
import { LivePet } from '@/app/components/pet/sprite/LivePet'
import { showPose, stepAt, stopSteps } from '@/app/components/pet/sprite/drive'
import { gaitOf, groundAt } from '@/app/components/pet/sprite/stride'

export const Parade = ({ state, size, reverse }) => {
  const box = useRef(null)

  useEffect(() => {
    const node = box.current
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let timer
    let x = 0
    let direction = reverse ? -1 : 1
    let limit = 0
    let frame = 0
    let visible = false
    const unit = Math.floor(size / 44)

    const resize = () => {
      limit = parseInt(getComputedStyle(node).getPropertyValue('--reach'), 10) / 2
      x = Math.max(-limit, Math.min(limit, x))
      node.style.translate = `${ x * 2 }px`
    }

    const step = () => {
      const pet = node.querySelector('[data-performer]')
      if (!pet) {
        timer = setTimeout(step, 100)
        return
      }

      const gait = gaitOf(pet.dataset.performer, pet.dataset.stage)
      if (x * direction >= limit) {
        direction *= -1
        frame = 0
        showPose(node, 'turn')
      } else {
        const advance = groundAt(gait, frame) - groundAt(gait, Math.max(0, frame - 1))
        x = Math.max(-limit, Math.min(limit, x + direction * advance * unit / 2))
        node.style.translate = `${ Math.round(x * 2) }px`
        stepAt(node, frame, direction < 0)
        frame += 1
      }

      timer = setTimeout(step, gait.interval)
    }

    const sync = () => {
      clearTimeout(timer)
      if (motion.matches) stopSteps(node)
      else if (visible && !document.hidden) step()
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })

    observer.observe(node)
    document.addEventListener('visibilitychange', sync)
    resize()
    sync()
    window.addEventListener('resize', resize)
    motion.addEventListener('change', sync)

    return () => {
      clearTimeout(timer)
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('resize', resize)
      motion.removeEventListener('change', sync)
    }
  }, [reverse, size])

  return (
    <span ref={box} className='title-pet' data-parade>
      <LivePet state={state} size={size} />
    </span>
  )
}
