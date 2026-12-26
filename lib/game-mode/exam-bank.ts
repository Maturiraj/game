// @exam-secret: ključevi odgovora. Uvozi ga samo registry.ts na poslužitelju.
import 'server-only'
import type { GameSubjectId } from './types'
import bio from './exam-bank/bio.json'
import eti from './exam-bank/eti.json'
import fil from './exam-bank/fil.json'
import fiz from './exam-bank/fiz.json'
import geo from './exam-bank/geo.json'
import gla from './exam-bank/gla.json'
import inf from './exam-bank/inf.json'
import kem from './exam-bank/kem.json'
import pig from './exam-bank/pig.json'
import pov from './exam-bank/pov.json'
import psi from './exam-bank/psi.json'
import soc from './exam-bank/soc.json'
import vje from './exam-bank/vje.json'

/**
 * Pitanja višestrukog izbora iz provedenih ispita državne mature (NCVVO, od 2010.).
 * Zapis: [godina, rok, zadatak, pitanje, ponuđeni odgovori, ključ].
 * Uvrštena su samo pitanja koja se mogu riješiti bez slike, teksta ili tablice.
 */
export type ExamBankRow = [year: number, term: 'I' | 'II', number: number, prompt: string, answers: string[], key: string]

export const EXAM_BANK = { bio, eti, fil, fiz, geo, gla, inf, kem, pig, pov, psi, soc, vje } as unknown as Partial<Record<GameSubjectId, ExamBankRow[]>>
