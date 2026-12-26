import type { ReactNode } from 'react'

/** Kraj izraza koji počinje zagradom na mjestu `start`. */
function closing(text: string, start: number, open: string, close: string) {
  let depth = 0
  for (let index = start; index < text.length; index += 1) {
    if (text[index] === open) depth += 1
    else if (text[index] === close && (depth -= 1) === 0) return index
  }
  return -1
}

/**
 * Prikaz matematičkog zapisa iz modula ispita: [FRAC:a|b] je razlomak, a ^(…) i _(…)
 * su eksponent i indeks. Sve ostalo ostaje običan tekst, pa funkcija služi svim predmetima.
 */
function parse(text: string, key = ''): ReactNode[] {
  const nodes: ReactNode[] = []
  let plain = ''
  const push = (node: ReactNode) => { if (plain) nodes.push(plain); plain = ''; nodes.push(node) }
  for (let index = 0; index < text.length; index += 1) {
    const id = `${key}${index}`
    if (text.startsWith('[FRAC:', index)) {
      const end = closing(text, index, '[', ']')
      const inner = end < 0 ? '' : text.slice(index + 6, end)
      let depth = 0, middle = -1
      for (let at = 0; at < inner.length && middle < 0; at += 1) {
        if (inner[at] === '[') depth += 1
        else if (inner[at] === ']') depth -= 1
        else if (inner[at] === '|' && depth === 0) middle = at
      }
      if (middle >= 0) {
        push(<span key={id} className="gm-frac"><span>{parse(inner.slice(0, middle), `${id}a`)}</span><span className="gm-sr">{' kroz '}</span><span>{parse(inner.slice(middle + 1), `${id}b`)}</span></span>)
        index = end
        continue
      }
    }
    if ((text[index] === '^' || text[index] === '_') && index + 1 < text.length) {
      const Tag = text[index] === '^' ? 'sup' : 'sub'
      const end = text[index + 1] === '(' ? closing(text, index + 1, '(', ')') : -1
      const single = /^[\p{L}\d]/u.test(text[index + 1])
      if (end > 0 || single) {
        push(<Tag key={id}>{end > 0 ? parse(text.slice(index + 2, end), `${id}c`) : text[index + 1]}</Tag>)
        index = end > 0 ? end : index + 1
        continue
      }
    }
    plain += text[index]
  }
  if (plain) nodes.push(plain)
  return nodes
}

export default function MathText({ text, math }: { text: string; math: boolean }) {
  return <>{math ? parse(text) : text}</>
}
