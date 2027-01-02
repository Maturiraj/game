import type { GameQuestion } from './types'

/**
 * Pitanja o stradanjima ne pojavljuju se u letu, nego samo u kvizu. Pravilo gleda tekst,
 * pa vrijedi za svaki svijet i za pitanja koja će tek biti dodana.
 */
const SUFFERING = /auschwitz|hirošim|hiroshim|nagasaki|atomsk\p{L}* (bomb|napad)|holokaust|genocid|logor|pokolj|masakr|pogrom|krematori|srebrenic|katyn|jasenov|bleiburg|škabrnj|ovčar[aeiu](?!\p{L})|(?<!\p{L})vukovar(?!\p{L})|vukovar[au](?!\p{L})|etničk\p{L}* čišćenj|istrebljenj|konačno\p{L}* rješenj|ratn\p{L}* zločin|zločin\p{L}* protiv čovječnosti|stradanj|teroristi|samoubojst|silovan|trgovin\p{L}* (ljud|robl)/iu

export function isAboutSuffering(question: Pick<GameQuestion, 'prompt' | 'answers'>) {
  return SUFFERING.test([question.prompt, ...question.answers.map((answer) => answer.text)].join(' '))
}
