import { useLayoutEffect, useReducer } from 'preact/hooks'
import type { FormatId, Game, Player } from './core/types'
import { newGame } from './core/game'
import { type Backup, mergeGames, mergePlayers } from './core/backup'
import { type Settings, load, write } from './db'

export type View = { t: 'home' } | { t: 'history' } | { t: 'stats'; player?: string } | { t: 'new' } | { t: 'game'; id: string }

const UNDO_MAX = 60

export const state = {
  loaded: false,
  view: { t: 'home' } as View,
  games: [] as Game[],
  players: [] as Player[],
  settings: null as Settings | null,
  undo: {} as Record<string, Game[]>,
  toast: '',
  /** Partie tout juste terminée : on lance les confettis. */
  celebrate: '',
  update: null as null | (() => void),
}

const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())

export function useStore() {
  const [, bump] = useReducer((n: number, _: void) => n + 1, 0)
  // Abonnement avant tout affichage, sinon un chargement rapide passerait inaperçu.
  useLayoutEffect(() => {
    const f = () => bump()
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return state
}

let toastTimer = 0
export function toast(text: string) {
  state.toast = text
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => { state.toast = ''; emit() }, 4000)
  emit()
}

const save = (work: Parameters<typeof write>[0]) => {
  write(work).catch(() => toast('Sauvegarde impossible : la place manque peut-être sur le téléphone.'))
}

export const uid = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

export async function init() {
  try {
    const s = await load()
    Object.assign(state, { games: s.games, players: s.players, settings: s.settings, undo: s.undo })
    const open = s.games.find((g) => g.id === s.open)
    if (open && open.finishedAt === null) state.view = { t: 'game', id: open.id }
  } catch {
    toast('Impossible de lire les parties enregistrées.')
  }
  state.loaded = true
  emit()
  navigator.storage?.persist?.().catch(() => {})
}

export function setUpdate(apply: () => void) {
  state.update = apply
  emit()
}

export function go(view: View) {
  const from = state.view
  // En quittant une partie terminée, on ne garde plus de quoi l'annuler.
  if (from.t === 'game' && (view.t !== 'game' || view.id !== from.id)) {
    if (state.games.find((g) => g.id === from.id)?.finishedAt) {
      delete state.undo[from.id]
      save((s) => s.undo.delete(from.id))
    }
  }
  state.view = view
  state.celebrate = ''
  save((s) => s.kv.put(view.t === 'game' ? view.id : null, 'open'))
  window.scrollTo(0, 0)
  emit()
}

const put = (g: Game) => {
  const known = state.games.some((x) => x.id === g.id)
  state.games = known ? state.games.map((x) => (x.id === g.id ? g : x)) : [...state.games, g]
}

/** Toute action sur une partie passe ici : sauvegarde immédiate et retour arrière possible. */
export function act(id: string, change: (g: Game) => Game) {
  const before = state.games.find((g) => g.id === id)
  if (!before) return
  const changed = change(before)
  if (changed === before) return
  const after = { ...changed, updatedAt: Date.now() }
  put(after)
  const undo = [...(state.undo[id] ?? []), before].slice(-UNDO_MAX)
  state.undo[id] = undo
  if (after.finishedAt && !before.finishedAt) {
    state.celebrate = id
    window.scrollTo(0, 0)
  }
  save((s) => { s.games.put(after); s.undo.put(undo, id) })
  emit()
}

export function undo(id: string) {
  const stack = state.undo[id] ?? []
  const last = stack[stack.length - 1]
  if (!last) return
  const g = { ...last, updatedAt: Date.now() }
  const rest = stack.slice(0, -1)
  put(g)
  state.undo[id] = rest
  state.celebrate = ''
  save((s) => { s.games.put(g); s.undo.put(rest, id) })
  emit()
}

export function start(players: Player[], format: FormatId, trackDealer: boolean) {
  const g = newGame(uid(), Date.now(), players, format, trackDealer)
  const settings = { playerIds: players.map((p) => p.id), format, trackDealer }
  // Un joueur retiré de la liste y revient s'il rejoue.
  state.players = mergePlayers(state.players, players)
  state.settings = settings
  put(g)
  const saved = state.players
  save((s) => { s.games.put(g); s.kv.put(settings, 'settings'); s.kv.put(saved, 'players') })
  go({ t: 'game', id: g.id })
}

export function removeGame(id: string) {
  state.games = state.games.filter((g) => g.id !== id)
  delete state.undo[id]
  save((s) => { s.games.delete(id); s.undo.delete(id) })
  emit()
}

const sameName = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0

export const nameTaken = (name: string, except?: string) =>
  state.players.some((p) => p.id !== except && sameName(p.name, name))

/** Crée ou modifie un joueur. Un ancien joueur du même nom retrouve ses statistiques. */
export function savePlayer(p: { id?: string; name: string; avatar: string }): Player {
  const past = p.id ? undefined : state.games.flatMap((g) => g.players).find((x) => sameName(x.name, p.name))
  const player: Player = { id: p.id ?? past?.id ?? uid(), name: p.name, avatar: p.avatar }
  state.players = state.players.some((x) => x.id === player.id)
    ? state.players.map((x) => (x.id === player.id ? player : x))
    : [...state.players, player]
  const swap = (g: Game): Game => ({ ...g, players: g.players.map((x) => (x.id === player.id ? { ...player } : x)) })
  const touched = state.games.filter((g) => g.players.some((x) => x.id === player.id)).map(swap)
  touched.forEach(put)
  const undos = touched.flatMap((g) => (state.undo[g.id] ? [[g.id, (state.undo[g.id] = state.undo[g.id].map(swap))] as const] : []))
  const players = state.players
  save((s) => {
    s.kv.put(players, 'players')
    touched.forEach((g) => s.games.put(g))
    undos.forEach(([id, u]) => s.undo.put(u, id))
  })
  emit()
  return player
}

/** Retire de la liste des joueurs ; les parties passées sont conservées. */
export function forgetPlayer(id: string) {
  const players = (state.players = state.players.filter((p) => p.id !== id))
  save((s) => s.kv.put(players, 'players'))
  emit()
}

export const makeBackup = (): Backup => ({
  app: 'skull', version: 1, exportedAt: Date.now(), players: state.players, games: state.games,
})

/** Renvoie le nombre de parties ajoutées. */
export function restore(b: Backup): number {
  const before = state.games
  const games = (state.games = mergeGames(before, b.games))
  const players = (state.players = mergePlayers(state.players, b.players))
  // Une partie remplacée ne peut plus être annulée vers son ancienne version.
  const replaced = before.filter((g) => !games.includes(g)).map((g) => g.id)
  replaced.forEach((id) => delete state.undo[id])
  save((s) => {
    games.forEach((g) => s.games.put(g))
    s.kv.put(players, 'players')
    replaced.forEach((id) => s.undo.delete(id))
  })
  emit()
  return games.length - before.length
}
