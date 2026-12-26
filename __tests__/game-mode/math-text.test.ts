import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import MathText from '@/app/game/MathText'

const html = (text: string, math = true) => renderToStaticMarkup(createElement(MathText, { math, text }))

describe('matematički zapis', () => {
  it('slaže razlomak, i ugniježđen', () => {
    expect(html('[FRAC:1|2]')).toBe('<span class="gm-frac"><span>1</span><span class="gm-sr"> kroz </span><span>2</span></span>')
    expect(html('[FRAC:a|[FRAC:b|c]]').match(/gm-frac/g)).toHaveLength(2)
  })

  it('slaže eksponent i indeks', () => {
    expect(html('7^(−a) · 2^x')).toBe('7<sup>−a</sup> · 2<sup>x</sup>')
    expect(html('log_(2) x')).toBe('log<sub>2</sub> x')
    expect(html('2^(f(x)) + 1')).toBe('2<sup>f(x)</sup> + 1')
  })

  it('nepotpun zapis i obični predmeti ostaju tekst', () => {
    expect(html('[FRAC:1|2')).toBe('[FRAC:1|2')
    expect(html('She ____ it <b>')).toBe('She ____ it &lt;b&gt;')
    expect(html('a^b', false)).toBe('a^b')
  })
})
