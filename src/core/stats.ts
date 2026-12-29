import type { FormatId, Game, Player } from './types'
import { scoreOf, sum } from './score'
import { standings } from './game'

export type Period = '30j' | 'annee' | 'tout'
export interface Filters {
  player: string | null
  format: FormatId | null
  period: Period
}
export const NO_FILTER: Filters = { player: null, format: null, period: 'tout' }

export function filterGames(games: Game[], f: Filters, now: number): Game[] {
  const from =
    f.period === '30j' ? now - 30 * 864e5 : f.period === 'annee' ? new Date(new Date(now).getFullYear(), 0, 1).getTime() : 0
  return games.filter((g) =>
    g.createdAt >= from &&
    (!f.format || g.format === f.format) &&
    (!f.player || g.players.some((p) => p.id === f.player)))
}

export const finished = (games: Game[]) =>
  games.filter((g) => g.finishedAt !== null).sort((a, b) => b.createdAt - a.createdAt)

const avg = (a: number[]) => (a.length ? sum(a) / a.length : 0)

export interface PlayerStats {
  player: Player
  games: number
  wins: number
  winRate: number
  bids: number
  successRate: number
  avgScore: number
  bestScore: number
  /** Écart moyen entre pari et plis. */
  avgGap: number
  /** Parts de paris exacts, à un pli près, et au-delà. */
  gaps: [number, number, number]
  bonus: number
  /** Moyenne des points par nombre de cartes. */
  byCards: { cards: number; avg: number; rounds: number }[]
  /** Scores finaux, du plus ancien au plus récent. */
  history: { date: number; total: number }[]
}

/** `games` : parties terminées. Un joueur est suivi par son identifiant. */
export function playerStats(games: Game[]): PlayerStats[] {
  const ordered = [...games].sort((a, b) => a.createdAt - b.createdAt)
  const acc = new Map<string, {
    player: Player; totals: { date: number; total: number }[]; wins: number
    rounds: { cards: number; total: number; gap: number; bonus: number }[]
  }>()
  for (const g of ordered) {
    for (const s of standings(g)) {
      const a = acc.get(s.player.id) ?? { player: s.player, totals: [], wins: 0, rounds: [] }
      a.player = s.player
      a.totals.push({ date: g.createdAt, total: s.total })
      if (s.rank === 1) a.wins++
      for (const r of g.rounds) {
        const x = scoreOf(r, s.index)
        a.rounds.push({ cards: r.cards, total: x.total, gap: Math.abs(x.bid - r.tricks[s.index]), bonus: x.bonus + x.rascal })
      }
      acc.set(s.player.id, a)
    }
  }
  return [...acc.values()].map((a) => {
    const n = a.rounds.length
    const exact = a.rounds.filter((r) => r.gap === 0).length
    const near = a.rounds.filter((r) => r.gap === 1).length
    const cards = [...new Set(a.rounds.map((r) => r.cards))].sort((x, y) => x - y)
    return {
      player: a.player,
      games: a.totals.length,
      wins: a.wins,
      winRate: a.wins / a.totals.length,
      bids: n,
      successRate: n ? exact / n : 0,
      avgScore: avg(a.totals.map((t) => t.total)),
      bestScore: Math.max(...a.totals.map((t) => t.total)),
      avgGap: avg(a.rounds.map((r) => r.gap)),
      gaps: (n ? [exact / n, near / n, (n - exact - near) / n] : [0, 0, 0]) as [number, number, number],
      bonus: sum(a.rounds.map((r) => r.bonus)),
      byCards: cards.map((c) => {
        const rs = a.rounds.filter((r) => r.cards === c)
        return { cards: c, avg: avg(rs.map((r) => r.total)), rounds: rs.length }
      }),
      history: a.totals,
    }
  }).sort((x, y) => y.wins - x.wins || y.winRate - x.winRate || y.avgScore - x.avgScore)
}

export interface Overview {
  games: number
  best: { player: Player; total: number; date: number } | null
  successRate: number
  avgPlayers: number
  avgScore: number
  bonusPerGame: number
  months: { label: string; count: number }[]
}

export function overview(games: Game[], now: number): Overview {
  let best: Overview['best'] = null
  const totals: number[] = []
  const ok: number[] = []
  let bonus = 0
  for (const g of games) {
    for (const s of standings(g)) {
      totals.push(s.total)
      if (!best || s.total > best.total) best = { player: s.player, total: s.total, date: g.createdAt }
    }
    for (const r of g.rounds) for (let i = 0; i < g.players.length; i++) {
      const x = scoreOf(r, i)
      ok.push(x.success ? 1 : 0)
      bonus += x.bonus + x.rascal
    }
  }
  const d = new Date(now)
  const months = Array.from({ length: 6 }, (_, k) => {
    const m = new Date(d.getFullYear(), d.getMonth() - 5 + k, 1)
    const end = new Date(m.getFullYear(), m.getMonth() + 1, 1).getTime()
    return {
      label: m.toLocaleDateString('fr-FR', { month: 'short' }),
      count: games.filter((g) => g.createdAt >= m.getTime() && g.createdAt < end).length,
    }
  })
  return {
    games: games.length, best, months,
    successRate: avg(ok),
    avgPlayers: avg(games.map((g) => g.players.length)),
    avgScore: avg(totals),
    bonusPerGame: games.length ? bonus / games.length : 0,
  }
}
