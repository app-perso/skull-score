import type { Bonus, FormatId, Game, Player, Round } from './types'
import { clamp, noBonus, remaining, roundValid, scoreOf, sum } from './score'

export const FORMATS: Record<FormatId, { name: string; cards: number[] }> = {
  classique: { name: 'Classique', cards: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  seconde: { name: 'Seconde moitié', cards: [6, 7, 8, 9, 10] },
  impaires: { name: 'Impaires', cards: [1, 3, 5, 7, 9] },
}
export const FORMAT_IDS = Object.keys(FORMATS) as FormatId[]
export const DECK = 70
export const MIN_PLAYERS = 3
export const MAX_PLAYERS = 8

export const cardsFor = (format: FormatId, players: number) =>
  FORMATS[format].cards.map((c) => Math.min(c, Math.floor(DECK / players)))

export const roundCount = (g: Game) => FORMATS[g.format].cards.length

const emptyRound = (cards: number, n: number): Round => ({
  cards,
  bids: Array(n).fill(0),
  tricks: Array(n).fill(0),
  bonus: Array.from({ length: n }, noBonus),
})

export function newGame(id: string, now: number, players: Player[], format: FormatId, trackDealer: boolean): Game {
  return {
    id, createdAt: now, updatedAt: now, finishedAt: null, format, trackDealer,
    players: players.map((p) => ({ ...p })),
    rounds: [],
    current: emptyRound(cardsFor(format, players.length)[0], players.length),
    phase: 'bids',
  }
}

/** Le premier de la table distribue la manche 0, puis on tourne. */
export const dealerOf = (g: Game, round: number) => round % g.players.length
export const starterOf = (g: Game, round: number) => (round + 1) % g.players.length

const setAt = <T,>(a: T[], i: number, v: T) => a.map((x, j) => (j === i ? v : x))

export const setBid = (r: Round, i: number, v: number): Round => ({
  ...r, bids: setAt(r.bids, i, clamp(v, 0, r.cards)),
})

/** Un joueur ne peut pas prendre plus que les plis restants ; à 0 pli, ses bonus tombent. */
export function setTricks(r: Round, i: number, v: number): Round {
  const others = sum(r.tricks) - r.tricks[i]
  const t = clamp(v, 0, r.cards - others)
  return {
    ...r,
    tricks: setAt(r.tricks, i, t),
    bonus: t === 0 ? setAt(r.bonus, i, noBonus()) : r.bonus,
  }
}

/** Ignore une saisie qui dépasserait ce que contient le paquet. */
export function setBonus(r: Round, i: number, patch: Partial<Bonus>): Round {
  if (r.tricks[i] === 0) return r
  const bonus = setAt(r.bonus, i, { ...r.bonus[i], ...patch })
  const keys = Object.keys(patch) as (keyof Bonus)[]
  if (keys.some((k) => remaining(bonus, k) < 0 || Number(bonus[i][k]) < (k === 'harry' ? -1 : 0))) return r
  return { ...r, bonus }
}

export function validateRound(g: Game, now: number): Game {
  if (!g.current || !roundValid(g.current)) return g
  const rounds = [...g.rounds, g.current]
  const n = g.players.length
  const cards = cardsFor(g.format, n)
  const over = rounds.length >= cards.length
  return {
    ...g,
    rounds,
    current: over ? null : emptyRound(cards[rounds.length], n),
    phase: 'bids',
    finishedAt: over ? now : null,
  }
}

/** Fin anticipée : la manche non validée est abandonnée. */
export const finishNow = (g: Game, now: number): Game =>
  g.rounds.length === 0 ? g : { ...g, current: null, phase: 'bids', finishedAt: now }

export const replaceRound = (g: Game, i: number, r: Round): Game =>
  roundValid(r) ? { ...g, rounds: setAt(g.rounds, i, r) } : g

export const isShort = (g: Game) => g.finishedAt !== null && g.rounds.length < roundCount(g)

export interface Standing {
  index: number
  player: Player
  total: number
  /** Rang partagé en cas d'égalité : 1, 1, 3. */
  rank: number
  /** Points de la dernière manche validée. */
  last: number | null
  /** Part de paris réussis, null sans manche. */
  rate: number | null
}

export function standings(g: Game): Standing[] {
  const rows = g.players.map((player, index) => {
    const s = g.rounds.map((r) => scoreOf(r, index))
    return {
      index, player,
      total: sum(s.map((x) => x.total)),
      last: s.length ? s[s.length - 1].total : null,
      rate: s.length ? s.filter((x) => x.success).length / s.length : null,
    }
  })
  return rows
    .map((r) => ({ ...r, rank: 1 + rows.filter((o) => o.total > r.total).length }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
}

/** Totaux cumulés d'un joueur, en partant de 0. */
export function cumulative(g: Game, i: number): number[] {
  const out = [0]
  for (const r of g.rounds) out.push(out[out.length - 1] + scoreOf(r, i).total)
  return out
}
