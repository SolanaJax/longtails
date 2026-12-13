'use client'

import { useEffect, useRef, useState } from 'react'
import { COINS } from '@/app/components/pet/sprite/colour'
import { BOARDS } from '@/app/components/pet/sprite/motion'
import { Board, Brands } from '@/app/lab/sprites/Board'
import { Field } from '@/app/lab/sprites/Field'
import { OUTFITS } from '@/app/lab/sprites/samples'

export const SpriteLab = () => {
  const root = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [tick, setTick] = useState(0)
  const [slow, setSlow] = useState(false)
  const [coin, setCoin] = useState(COINS[0])
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState('All kinds')
  const [outfit, setOutfit] = useState('Palette gear')
  const [size, setSize] = useState({ unit: 3, width: 440 })

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const follow = () => setPlaying(!query.matches)
    follow()
    query.addEventListener('change', follow)

    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width)
      setSize({ width: Math.floor((width - 10) / 2), unit: window.innerWidth < 600 ? 2 : 3 })
    })

    observer.observe(root.current)

    return () => {
      query.removeEventListener('change', follow)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!playing) return

    const clock = setInterval(() => setTick((t) => t + 1), slow ? 300 : 100)

    return () => clearInterval(clock)
  }, [playing, slow])

  const showBoard = (board) => filter === 'All kinds' || filter === board.name

  const step = () => {
    setPlaying(false)
    setTick((t) => t + 1)
  }

  return (
    <main className='sprite-lab' ref={root} style={{ '--unit': `${ size.unit }px` }}>
      <header>
        <p>Longtails / Art lab</p>
        <h1 className='font-display'>Sprite workshop</h1>
      </header>
      <div className='controls'>
        <div role='group' aria-label='Playback'>
          <button onClick={() => setPlaying(!playing)}>{playing ? 'Pause' : 'Play'}</button>
          <button onClick={step} aria-label='Next frame'>Next frame</button>
          <button onClick={() => setSlow(!slow)} aria-pressed={slow}>Slow</button>
        </div>
        <div role='group' aria-label='Coin palette'>
          {COINS.map((sample) => (
            <button
              key={sample.name}
              aria-pressed={coin === sample}
              onClick={() => setCoin(sample)}
            >
              <i style={{ background: sample.palette[0] }} />
              {sample.name}
            </button>
          ))}
        </div>
        <div className='pick'>
          <select
            value={filter}
            aria-label='Show kinds'
            onChange={(event) => {
              setFilter(event.target.value)
              setBusy(false)
              window.scrollTo(0, 0)
            }}
          >
            {['All kinds', 'Known coins', ...BOARDS.map((b) => b.name)].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <select
            value={outfit}
            aria-label='Wear'
            onChange={(event) => setOutfit(event.target.value)}
          >
            {['Palette gear', 'none', ...OUTFITS].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </div>
      </div>
      {filter === 'All kinds' && (
        <Field
          tick={tick}
          unit={size.unit}
          width={size.width * 2 + 4}
          busy={busy}
          onToggle={() => setBusy(!busy)}
        />
      )}
      {!busy && BOARDS.filter(showBoard).map((b) => (
        <Board
          key={b.name}
          board={b}
          coin={coin}
          tick={tick}
          wear={outfit === 'Palette gear' ? coin.wear : outfit}
          {...size}
        />
      ))}
      {!busy && ['All kinds', 'Known coins'].includes(filter) && <Brands tick={tick} />}
    </main>
  )
}
