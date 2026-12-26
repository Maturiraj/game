import { NextResponse } from 'next/server'
import { isGameModeEnabled } from '@/lib/config/featureFlags'
import { describeLimit, firstRoundToday } from '@/lib/game-mode/daily-limit'
import { gamePlan } from '@/lib/game-mode/plan'
import { buildGameManifest } from '@/lib/game-mode/session'
import { getWorldForSubject } from '@/lib/game-mode/worlds'
import { signGameManifest } from '@/lib/game-mode/signing'
import { optionalGameAdmin, requireGameUser } from '@/lib/game-mode/server'
import type { GameRecipe } from '@/lib/game-mode/types'
import { migrateLegacyCroatianProgress } from '@/lib/game-mode/migrate-legacy'
import { hashSeed } from '@/lib/game-mode/seeded'

const PRIVATE = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
const RECIPES = new Set<GameRecipe>(['quick_review', 'mistake_review', 'chapter_boost'])

export async function POST(request: Request) {
  if (!isGameModeEnabled()) {
    return NextResponse.json({ error: 'Game Mode pilot trenutačno nije omogućen.' }, { status: 404 })
  }
  const user = await requireGameUser()
  if (!user) return NextResponse.json({ error: 'Potrebna je prijava.' }, { status: 401 })

  try {
    const body = await request.json()
    const world = getWorldForSubject(body?.subjectId)
    if (!world || !RECIPES.has(body?.recipe) || !world.recipes.includes(body.recipe)) {
      return NextResponse.json({ error: 'Neispravan predmet ili recept.' }, { status: 400 })
    }
    // Besplatan račun ima jednu rundu dnevno, ukupno za sve predmete.
    const admin = optionalGameAdmin()
    const plan = admin ? await gamePlan(user.id) : 'paid'
    if (plan === 'unknown') {
      return NextResponse.json({ error: 'Tvoj plan trenutačno ne možemo provjeriti. Pokušaj ponovno za nekoliko trenutaka.', code: 'TIER_UNAVAILABLE' }, { status: 503, headers: { ...PRIVATE, 'Retry-After': '5' } })
    }
    const limited = plan === 'free'
    if (admin && limited) {
      const used = await firstRoundToday(admin, user.id)
      if (used) return NextResponse.json(describeLimit(used), { status: 403, headers: PRIVATE })
    }
    const manifest = buildGameManifest({
      subjectId: world.subjectId,
      recipe: body.recipe,
      chapterSlug: typeof body.chapterSlug === 'string' ? body.chapterSlug : null,
      conceptIds: Array.isArray(body.conceptIds) ? body.conceptIds.slice(0, 10) : [],
      errorQuestionIds: Array.isArray(body.errorQuestionIds) ? body.errorQuestionIds.slice(0, 200) : [],
      accessibility: body.accessibility ?? {},
      questionCount: body.questionCount,
    })
    if (admin) {
      // Pokus s kontrolnom skupinom postoji samo za hrvatski.
      if (world.subjectId === 'hrv') {
        await migrateLegacyCroatianProgress(admin, user.id)
        const { data: existingAssignment } = await admin.from('ab_assignments').select('variant').eq('experiment_id', 'hrv_runner_pilot').eq('user_id', user.id).maybeSingle()
        const variant = existingAssignment?.variant === 'control' || existingAssignment?.variant === 'runner'
          ? existingAssignment.variant
          : hashSeed(user.id) % 2 === 0 ? 'control' : 'runner'
        if (!existingAssignment) {
          const { error: assignmentError } = await admin.from('ab_assignments').upsert({ experiment_id: 'hrv_runner_pilot', user_id: user.id, variant }, { onConflict: 'experiment_id,user_id' })
          if (assignmentError) throw assignmentError
        }
        manifest.experimentVariant = variant
        if (variant === 'control') manifest.accessibility = { ...manifest.accessibility, semanticMode: true, reducedMotion: true }
      }
      const { error } = await admin.from('game_sessions').insert({
        id: manifest.id,
        user_id: user.id,
        subject_id: manifest.subjectId,
        recipe: manifest.recipe,
        seed: manifest.seed,
        manifest,
        content_version: manifest.contentVersion,
        runtime_version: manifest.runtimeVersion,
      })
      if (error) throw error
      if (limited) {
        // Dva istodobna zahtjeva oba prođu prvu provjeru, pa ostaje samo ranija runda.
        const first = await firstRoundToday(admin, user.id)
        if (first && first.id !== manifest.id) {
          await admin.from('game_sessions').delete().eq('id', manifest.id).eq('user_id', user.id)
          return NextResponse.json(describeLimit(first), { status: 403, headers: PRIVATE })
        }
      }
    }
    return NextResponse.json({ manifest, token: signGameManifest(manifest) }, { status: 201 })
  } catch (error) {
    console.error('[game/sessions] create failed', error)
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Sesija nije stvorena.' }, { status: 500 })
  }
}
