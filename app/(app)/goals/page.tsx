import { getGoalBoard } from '@/lib/data'
import { ResolutionBoard } from '@/components/resolution-board'

export const dynamic = 'force-dynamic'
export const metadata = { title: '2027 resolutions' }

export default async function GoalsPage() {
  const board = await getGoalBoard()
  return <ResolutionBoard {...board} />
}
