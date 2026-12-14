import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { PetDetails } from '@/app/components/sheet/PetDetails'
import { livePetsOf, withNewPets } from '@/app/lib/care/book'
import { DEMO_CARDS } from '@/app/lib/demo'

const render = (layout, holding) => {
  const now = Date.UTC(2026, 11, 14)
  const base = DEMO_CARDS.moonToken
  const card = { ...base, state: { ...base.state, holding } }
  const book = withNewPets({}, [card.state.address], now)
  const [pet] = livePetsOf({ cards: [card], book, now })

  return renderToStaticMarkup(createElement(PetDetails, {
    ...pet, layout, now, trade: { isOwner: true }, onAnswer: () => {}
  }))
}

it('keeps a token check-up free of asks and trades even with a connected wallet', () => {
  const page = render('page', null)

  expect(page).toContain('Check-up')
  expect(page).toContain('Health')
  expect(page).not.toContain('What it wants')
  expect(page).not.toContain('Real money')
  expect(page).not.toContain('Played together')
  expect(page).not.toContain('New friend')
  expect(page).not.toMatch(/>(Nice|Feed|Trim|Pumping)</)
})

it('keeps needs and actions on the held pet sheet', () => {
  const sheet = render('sheet', { amount: 10, valueUsd: 20 })

  expect(sheet).toContain('What it wants')
  expect(sheet).toContain('Real money')
  expect(render('page', { amount: 10, valueUsd: 20 })).toContain('Played together')
})
