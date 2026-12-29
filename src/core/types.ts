export type FormatId = 'classique' | 'seconde' | 'impaires'

export interface Player {
  id: string
  name: string
  avatar: string
}

/** Bonus et pouvoirs saisis pour un joueur sur une manche. */
export interface Bonus {
  colors: number // 14 de couleur
  black: boolean // 14 noir
  mermaids: number // sirènes prises par un pirate
  pirates: number // pirates pris par le Skull King
  king: boolean // Skull King pris par une sirène
  rascal: 0 | 10 | 20 // mise annexe
  harry: -1 | 0 | 1 // changement de pari
}

/** On ne garde que les saisies : les points sont toujours recalculés. */
export interface Round {
  cards: number
  bids: number[]
  tricks: number[]
  bonus: Bonus[]
}

export interface Game {
  id: string
  createdAt: number
  updatedAt: number
  finishedAt: number | null
  format: FormatId
  trackDealer: boolean
  players: Player[]
  /** Manches validées. */
  rounds: Round[]
  /** Manche en cours, absente quand la partie est terminée. */
  current: Round | null
  phase: 'bids' | 'tricks'
}
