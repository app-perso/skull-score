import type { Bonus, Round } from './types'

export const noBonus = (): Bonus => ({
  colors: 0, black: false, mermaids: 0, pirates: 0, king: false, rascal: 0, harry: 0,
})

export interface Score {
  /** Pari retenu, après l'effet de Harry. */
  bid: number
  success: boolean
  base: number
  /** Valeur des cartes bonus saisies, même si le pari est raté. */
  bonusEntered: number
  /** Bonus réellement comptés. */
  bonus: number
  /** Mise Rascal, positive ou négative. */
  rascal: number
  total: number
}

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))

export function basePoints(bid: number, tricks: number, cards: number): number {
  if (bid === 0) return tricks === 0 ? 10 * cards : -10 * cards
  return bid === tricks ? 20 * bid : -10 * Math.abs(bid - tricks)
}

export function scoreOf(round: Round, i: number): Score {
  const tricks = round.tricks[i]
  // Tous les bonus supposent d'avoir gagné au moins un pli.
  const b = tricks > 0 ? round.bonus[i] : noBonus()
  const bid = clamp(round.bids[i] + b.harry, 0, round.cards)
  const success = bid === tricks
  const base = basePoints(bid, tricks, round.cards)
  const bonusEntered =
    b.colors * 10 + (b.black ? 20 : 0) + b.mermaids * 20 + b.pirates * 30 + (b.king ? 40 : 0)
  const bonus = success ? bonusEntered : 0
  const rascal = b.rascal === 0 ? 0 : success ? b.rascal : -b.rascal
  return { bid, success, base, bonusEntered, bonus, rascal, total: base + bonus + rascal }
}

export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)

/** Nombre d'exemplaires de chaque carte dans le paquet, pour toute la table. */
export const LIMITS = { colors: 3, black: 1, mermaids: 2, pirates: 6, king: 1, rascal: 1, harry: 1 }

/** Ce qu'il reste à attribuer pour une carte, tous joueurs confondus. */
export function remaining(bonus: Bonus[], key: keyof Bonus): number {
  return LIMITS[key] - sum(bonus.map((b) => {
    const v = b[key]
    return key === 'rascal' || key === 'harry' ? (v === 0 ? 0 : 1) : Number(v)
  }))
}

export const roundValid = (r: Round) => sum(r.tricks) === r.cards
