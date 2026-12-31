export function liftKeyForName(name: string): 'squat' | 'bench' | 'deadlift' | null {
  const n = name.toLowerCase()
  if (n.includes('bench press') && !n.includes('incline') && !n.includes('decline') && !n.includes('dumbbell')) return 'bench'
  if (n.includes('deadlift')) return 'deadlift'
  if (n.includes('squat') && !n.includes('front') && !n.includes('hack') && !n.includes('split')) return 'squat'
  return null
}
