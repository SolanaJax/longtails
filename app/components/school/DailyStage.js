'use client'

import { useEffect, useRef, useState } from 'react'
import { sendTreats } from '@/app/components/habitat/TreatCounter'
import { PlanRun } from '@/app/components/plan/PlanRun'
import { dailyEndLineOf } from '@/app/components/school/dailyWords'
import { EndShares } from '@/app/components/school/PlanStage'
import { ShareButton } from '@/app/components/shell/ShareButton'
import { gladSharePetIn } from '@/app/components/shell/sharePets'
import { Waiting } from '@/app/components/sheet/WalkOverlay'
import { bundledDailyOf } from '@/app/lib/daily'
import { dailyCardOf, dailyPointsOf, dailyUrlOf } from '@/app/lib/share/daily'

// Today's daily month from the school: the same real 30 days of a real coin for every player,
// coin hidden, played as a Beat the plan round on prices scaled so day 1 is $1.00, then
// revealed. A slow or failed fetch, the sample and offline all play the bundled month for the
// same number, so there is never a dead end.

// A fetch slower than this plays the bundled month instead.
const FETCH_WAIT_MS = 8000

const WAIT = 'Getting today\'s month…'
const FAILED = 'Today\'s daily month could not be loaded. Please try again in a minute.'
const REPLAY_LINE = 'A replay of today\'s month. It does not count.'

const fetchDaily = async (number, signal) => {
  const response = await fetch(dailyUrlOf(number), { signal })
  if (!response.ok) return null

  const answer = await response.json()

  return answer?.number === number && answer.prices?.length > 0 ? answer : null
}

const monthOf = (answer) => (answer ? { answer, days: dailyPointsOf(answer) } : { failed: true })

// { answer, days } once loaded, { failed } only when neither the API nor the bundle has it.
const useDailyAnswer = ({ number, demo }) => {
  const [month, setMonth] = useState(() => (demo ? monthOf(bundledDailyOf(number)) : null))

  useEffect(() => {
    if (demo) return

    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), FETCH_WAIT_MS)
    let live = true

    fetchDaily(number, controller.signal)
      .catch(() => null)
      .then((answer) => {
        if (live) setMonth(monthOf(answer ?? bundledDailyOf(number)))
      })

    return () => {
      live = false
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [number, demo])

  return month
}

/**
 * One daily month round: today's month, PlanRun with the coin hidden, the rules' answer.
 * @param {{ game: Object, state: Object, demo: boolean, onClose: () => void }} props state:
 *   the pet that eats in the round (the Next pet or the top-bond pet); its name never shows
 */
export const DailyStage = ({ game, state, demo, onClose }) => {
  const box = useRef(null)
  const [daily] = useState(game.daily)
  const [record] = useState(game.school.planRecord)
  const month = useDailyAnswer({ number: daily.number, demo })
  const [change, setChange] = useState(null)
  const [share, setShare] = useState(null)

  const done = (result) => {
    const answer = game.finishDaily({ number: daily.number, day: daily.day, result })
    const pet = gladSharePetIn(game, state)

    setChange(answer)

    // The round on screen, a replay too, so the post says what the end card says.
    setShare(dailyCardOf({ number: daily.number, result, pet }))
  }

  const treats = change?.ok ? change.treats : 0

  const close = () => {
    if (treats > 0) sendTreats({ amount: treats, from: box.current })
    onClose()
  }

  if (!month?.days) {
    return <Waiting failed={month?.failed} onClose={onClose} failedText={FAILED} waitText={WAIT} />
  }

  return (
    <div ref={box} className='relative h-full min-h-0'>
      <PlanRun
        state={state}
        points={month.days}
        mystery={month.answer}
        wear={game.pets[state.address]?.wear ?? null}
        record={null}
        first={!(record?.rounds > 0)}
        payout={change ? treats : undefined}
        endNote={dailyEndLineOf(change)}
        readyLine={daily.done ? REPLAY_LINE : null}
        onDone={done}
        onClose={close}
        endExtra={(
          <EndShares cards={[share]}>
            <ShareButton card={share} label='Challenge a friend' />
          </EndShares>
        )}
      />
    </div>
  )
}
