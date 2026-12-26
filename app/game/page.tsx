import { resolveWorld } from '@/lib/game-mode/worlds'
import GameLauncher from './GameLauncher'
import SubjectMenu from './SubjectMenu'

export default async function GamePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams
  const text = (key: string) => typeof params[key] === 'string' ? params[key] as string : undefined
  const recipe = text('recipe'), chapter = text('chapter')
  const world = resolveWorld({ world: text('world'), recipe, chapter })
  if (!world) return <SubjectMenu />
  return <GameLauncher key={world.id} worldId={world.id} initialRecipe={recipe} chapterSlug={chapter} />
}
