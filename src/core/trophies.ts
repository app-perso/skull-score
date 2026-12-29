import type { Game, Player } from './types'
import { scoreOf, sum } from './score'
import { standings } from './game'

export interface Trophy {
  id: string
  icon: string
  title: string
  reason: string
  winners: Player[]
  value: string
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`

/**
 * Égalité : le meilleur score final l'emporte, sinon le trophée est partagé.
 * Un trophée sans mérite (valeur nulle ou négative) n'est pas remis.
 */
export function trophies(g: Game): Trophy[] {
  if (!g.rounds.length) return []
  const table = standings(g)
  const total = (i: number) => table.find((s) => s.index === i)!.total
  const per = g.players.map((_, i) => g.rounds.map((r) => ({ ...scoreOf(r, i), announced: r.bids[i] })))
  const n = g.rounds.length

  const award = (
    id: string, icon: string, title: string, reason: string,
    value: (i: number) => number, show: (v: number) => string,
  ): Trophy | null => {
    const values = g.players.map((_, i) => value(i))
    const best = Math.max(...values)
    if (best <= 0) return null
    const tied = values.flatMap((v, i) => (v === best ? [i] : []))
    const top = Math.max(...tied.map(total))
    const winners = tied.filter((i) => total(i) === top).map((i) => g.players[i])
    return { id, icon, title, reason, winners, value: show(best) }
  }

  const first = table.filter((s) => s.rank === 1)
  const list: (Trophy | null)[] = [
    {
      id: 'victoire', icon: '👑', title: 'Capitaine du soir', reason: 'remporte la partie',
      winners: first.map((s) => s.player), value: `${first[0].total} pts`,
    },
    award('precision', '🔭', 'Longue-vue', 'le plus de paris réussis',
      (i) => per[i].filter((s) => s.success).length, (v) => `${Math.round((v / n) * 100)} %`),
    award('zero', '🍃', 'Cale vide', 'le plus de paris 0 tenus',
      (i) => per[i].filter((s) => s.bid === 0 && s.success).length, (v) => plural(v, 'fois', 'fois')),
    award('manche', '🧰', 'Coffre plein', 'la meilleure manche',
      (i) => Math.max(...per[i].map((s) => s.total)), (v) => `${signed(v)} pts`),
    award('regulier', '⛵', 'Vent en poupe', 'le plus de manches positives',
      (i) => per[i].filter((s) => s.total > 0).length, (v) => plural(v, 'manche', 'manches')),
    award('risque', '🔥', 'Tête brûlée', 'les plus gros paris',
      (i) => sum(per[i].map((s) => s.announced)) / n,
      (v) => `${v.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} en moyenne`),
  ]
  return list.filter((t) => t !== null)
}
