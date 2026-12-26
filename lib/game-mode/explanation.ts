type Answer = { id: string; text: string }

const squash = (text: string) => text.toLocaleLowerCase('hr').replace(/[^\p{L}\d]/gu, '')

/**
 * Objašnjenja iz ispita upućuju na slova odgovora, a u igri se odgovori miješaju i nemaju
 * slova. Zato se slovo zamjenjuje tekstom odgovora ili izostavlja kad ga rečenica već navodi.
 */
export function nameAnswers(explanation: string, answers: Answer[]) {
  const byId = new Map(answers.map((answer) => [answer.id, answer.text]))
  const quote = (id: string) => `„${byId.get(id)}”`
  const known = (id: string) => byId.has(id)
  return explanation
    // „⇒ C” ili „Točan odgovor: C.” na kraju ne govori ništa novo.
    .replace(/\s*(?:[⇒→]\s*|\(?\s*(?:točan )?(?:odgovor|opcija)( je)?:?\s*)([A-D])\)?\s*\.?\s*$/iu, (match, _is, id) => known(id) ? '' : match)
    // „B) x + 5 = 0” na početku retka ili rečenice
    .replace(/(^|\n|[.;,✓✗]\s+|—\s+)([A-D])[):]\s+(?=(.{0,80}))/gu, (match, before, id, after) => {
      if (!known(id)) return match
      return squash(after).startsWith(squash(byId.get(id)!).slice(0, 12)) ? before : `${before}${quote(id)}: `
    })
    .replace(/\b((?:opcij|odgovor|izbor|isključuj|tvrdnj)\p{L}*(?: je)?) ([A-D])(?![\p{L}\d])(?!\s*[=(])/giu, (match, word, id) => known(id) ? `${word} ${quote(id)}` : match)
    .trim()
}
