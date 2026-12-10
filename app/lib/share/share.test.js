import { createElement, Fragment } from 'react'
import { describe, expect, it } from 'vitest'
import { DEMO_CARDS } from '@/app/lib/demo'
import { shareCardSvg } from '@/app/lib/share/card'
import { escapeText, renderNode } from '@/app/lib/share/markup'
import {
  charsFitting,
  shorten,
  sizeFitting,
  textWidth,
  wrapText
} from '@/app/lib/share/text'

describe('renderNode', () => {
  it('renders SVG elements with React attribute names turned into SVG ones', () => {
    const node = createElement(
      'svg',
      { viewBox: '0 0 10 10', className: 'pet' },
      createElement('circle', { cx: 5, strokeWidth: 2, fill: 'red', onClick: () => null })
    )

    expect(renderNode(node)).toBe(
      '<svg viewBox="0 0 10 10" class="pet"><circle cx="5" stroke-width="2" fill="red"/></svg>'
    )
  })

  it('runs function components and fragments, and skips empty children', () => {
    const Dot = ({ r }) => createElement('circle', { r })
    const node = createElement(
      Fragment,
      null,
      createElement(Dot, { r: 3 }),
      false,
      null,
      createElement('text', null, 'a < b')
    )

    expect(renderNode(node)).toBe('<circle r="3"/><text>a &lt; b</text>')
  })

  it('writes styles with units and keeps custom properties', () => {
    const node = createElement('g', { style: { '--lt-amp': 2, opacity: 0.5, strokeWidth: 3 } })

    expect(renderNode(node)).toBe('<g style="--lt-amp:2;opacity:0.5;stroke-width:3px"/>')
  })

  it('escapes quotes in attributes', () => {
    expect(renderNode(createElement('text', { 'aria-label': 'a "b"' }))).toBe(
      '<text aria-label="a &quot;b&quot;"/>'
    )

    expect(escapeText('&<>')).toBe('&amp;&lt;&gt;')
  })
})

describe('wrapText', () => {
  it('wraps at word breaks', () => {
    expect(wrapText('one two three four', 9, 3)).toEqual(['one two', 'three', 'four'])
  })

  it('cuts long text to the line count with an ellipsis', () => {
    const lines = wrapText('aaa bbb ccc ddd eee', 7, 2)

    expect(lines).toHaveLength(2)
    expect(lines[1].endsWith('…')).toBe(true)
    expect(lines[1].length).toBeLessThanOrEqual(7)
  })

  it('handles missing text', () => {
    expect(wrapText(null, 10, 2)).toEqual([])
    expect(shorten('abcdef', 4)).toBe('abc…')
  })
})

describe('fitting text on the share card', () => {
  const NAME_SIZES = { largest: 60, smallest: 36 }

  it('keeps short names big and shrinks long ones down to the smallest size', () => {
    expect(sizeFitting('BONK', 490, NAME_SIZES)).toBe(60)
    expect(sizeFitting('Pudgy Penguins Coin', 490, NAME_SIZES)).toBe(39)
    expect(sizeFitting('A'.repeat(80), 490, NAME_SIZES)).toBe(36)
    expect(sizeFitting('', 490, NAME_SIZES)).toBe(60)
  })

  it('never lets a shortened name run past the width, even in a wide font', () => {
    const names = ['Super Long Token Name Inu Of The Year Classic', 'X', 'Medium length name']

    names.forEach((name) => {
      const size = sizeFitting(name, 490, NAME_SIZES)
      const shown = shorten(name, charsFitting(490, size))

      expect(textWidth(shown, size)).toBeLessThanOrEqual(490)
    })
  })
})

describe('the share card chips', () => {
  it('says an asleep pet is asleep, not calm', () => {
    const sleepy = DEMO_CARDS.sleepyToken.state
    const asleep = { ...sleepy, mood: 'calm', conditions: ['asleep'] }

    expect(shareCardSvg(asleep)).toContain('>Asleep<')
    expect(shareCardSvg(asleep)).not.toContain('>Calm<')
  })
})
