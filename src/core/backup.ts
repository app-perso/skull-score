import type { Bonus, Game, Player, Round } from './types'
import { FORMATS, MAX_PLAYERS, MIN_PLAYERS, cardsFor } from './game'
import { LIMITS, sum } from './score'

export interface Backup {
  app: 'skull'
  version: 1
  exportedAt: number
  players: Player[]
  games: Game[]
}

const isInt = (v: unknown, min: number, max: number) => Number.isInteger(v) && (v as number) >= min && (v as number) <= max
const isDate = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 8e15

const okPlayer = (p: Player) =>
  !!p && typeof p.id === 'string' && !!p.id && typeof p.name === 'string' && !!p.name && typeof p.avatar === 'string'

const okBonus = (b: Bonus) =>
  !!b && isInt(b.colors, 0, LIMITS.colors) && typeof b.black === 'boolean' && isInt(b.mermaids, 0, LIMITS.mermaids) &&
  isInt(b.pirates, 0, LIMITS.pirates) && typeof b.king === 'boolean' && [0, 10, 20].includes(b.rascal) && [-1, 0, 1].includes(b.harry)

const okRound = (r: Round, n: number, cards: number, done: boolean) =>
  !!r && r.cards === cards &&
  [r.bids, r.tricks, r.bonus].every((a) => Array.isArray(a) && a.length === n) &&
  [...r.bids, ...r.tricks].every((v) => isInt(v, 0, cards)) && r.bonus.every(okBonus) &&
  (done ? sum(r.tricks) === cards : sum(r.tricks) <= cards)

function okGame(g: Game): boolean {
  if (!g || typeof g.id !== 'string' || !g.id || !isDate(g.createdAt) || !isDate(g.updatedAt)) return false
  if (!Object.hasOwn(FORMATS, g.format) || typeof g.trackDealer !== 'boolean' || !['bids', 'tricks'].includes(g.phase)) return false
  if (!Array.isArray(g.players) || g.players.length < MIN_PLAYERS || g.players.length > MAX_PLAYERS || !g.players.every(okPlayer)) return false
  const n = g.players.length
  const cards = cardsFor(g.format, n)
  if (!Array.isArray(g.rounds) || g.rounds.length > cards.length) return false
  if (!g.rounds.every((r, i) => okRound(r, n, cards[i], true))) return false
  return g.finishedAt === null
    ? g.rounds.length < cards.length && okRound(g.current!, n, cards[g.rounds.length], false)
    : isDate(g.finishedAt) && g.current === null && g.rounds.length > 0
}

/** Lit un fichier de sauvegarde ; lève une erreur lisible s'il n'est pas utilisable. */
export function parseBackup(text: string): Backup {
  let data: Backup
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Ce fichier n’est pas une sauvegarde de Skull.')
  }
  if (data?.app !== 'skull') throw new Error('Ce fichier n’est pas une sauvegarde de Skull.')
  if (data.version !== 1) throw new Error('Cette sauvegarde vient d’une version plus récente de Skull.')
  if (!Array.isArray(data.players) || !Array.isArray(data.games) || !data.players.every(okPlayer) || !data.games.every(okGame))
    throw new Error('Cette sauvegarde est abîmée : rien n’a été importé.')
  return data
}

/** Ajoute sans rien effacer ; pour une même partie, la version la plus récente gagne. */
export function mergeGames(mine: Game[], theirs: Game[]): Game[] {
  const map = new Map(mine.map((g) => [g.id, g]))
  for (const g of theirs) {
    const have = map.get(g.id)
    if (!have || g.updatedAt > have.updatedAt) map.set(g.id, g)
  }
  return [...map.values()]
}

export function mergePlayers(mine: Player[], theirs: Player[]): Player[] {
  const ids = new Set(mine.map((p) => p.id))
  return [...mine, ...theirs.filter((p) => !ids.has(p.id))]
}
