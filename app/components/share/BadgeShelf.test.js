import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PlayBar } from '@/app/components/habitat/PlayBar'
import { BadgeShelf } from '@/app/components/share/BadgeShelf'
import { badgesOf } from '@/app/lib/share/badges'
import { wordsOf } from '@/app/lib/share/links'

const badgesWith = (kept) => badgesOf({ ready: false, school: { weekTest: {} } }, { kept })
const shelf = (badges, fresh) => renderToStaticMarkup(createElement(BadgeShelf, { badges, fresh }))

describe('Achievements', () => {
  it('opens from the farm before the first goal, alongside School and Basket', () => {
    const game = { ready: true, badges: badgesWith(['fullMarks']), school: {} }
    const show = () => {}
    const shown = { isShown: () => false, isNew: () => false }
    const html = renderToStaticMarkup(createElement(PlayBar, {
      game, shown, onAchievements: show, onSchool: show, onBasket: show
    }))

    for (const key of ['School', 'Basket', 'Achievements']) {
      expect(html).toContain(`aria-label="${ key }"`)
    }
    expect(html).toContain('1/24')
  })

  it('shows all 24 goals without a share action on an empty wall', () => {
    const html = shelf(badgesWith([]))
    expect(html).toContain('0 of 24 earned')
    expect(html.match(/class="prize-progress"/g)).toHaveLength(24)
    expect(html).not.toContain('<button')
  })

  it('puts earned prizes first, marks new ones and shares only earned achievements', () => {
    const badges = badgesWith(['goodPal', 'fullMarks'])
    const html = shelf(badges, ['fullMarks'])
    expect(html.indexOf('Full marks')).toBeLessThan(html.indexOf('First lesson'))
    expect(html).toContain('2 of 24 earned')
    expect(html.match(/>Share</g)).toHaveLength(2)
    expect(html.match(/>New</g)).toHaveLength(1)
    expect(html).toContain('Finish your first lesson.')
    expect(badges[0].key).toBe('firstLesson')
  })

  it('keeps the existing card codes and uses achievement in every post', () => {
    for (const { key, card } of badgesWith([])) {
      expect(card).toEqual({ kind: 'badge', badge: key })
      const words = wordsOf(card)
      expect(words.bigBadge).toEqual({ badge: key })
      for (const line of [words.title, ...words.posts]) {
        expect(line).toMatch(/achievement/i)
        expect(line).not.toMatch(/badge/i)
      }
    }
  })
})
