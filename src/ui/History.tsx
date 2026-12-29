import { useState } from 'preact/hooks'
import type { Game, Player } from '../core/types'
import { type Filters, NO_FILTER, type Period, filterGames, finished } from '../core/stats'
import { FORMATS, FORMAT_IDS, isShort, standings } from '../core/game'
import { go, removeGame, useStore } from '../store'
import { Confirm, day, list, many, num } from './bits'

export function GameLine({ game, onDelete }: { game: Game; onDelete?: () => void }) {
  const table = standings(game)
  const first = table.filter((x) => x.rank === 1)
  return (
    <article class="card game">
      <button type="button" class="open" onClick={() => go({ t: 'game', id: game.id })}>
        <span class="avatar" aria-hidden="true">{first[0].player.avatar}</span>
        <span><strong>{list(first.map((x) => x.player.name))} · {num(first[0].total)} pts</strong>
          <small>{day(game.createdAt)} · {FORMATS[game.format].name}{isShort(game) && ' · écourtée'}</small>
          <small>{table.filter((x) => x.rank > 1).map((x) => `${x.player.name} ${num(x.total)}`).join(', ')}</small></span>
      </button>
      {onDelete && <button type="button" class="round light" aria-label={`Supprimer la partie du ${day(game.createdAt)}`} onClick={onDelete}>🗑️</button>}
    </article>
  )
}

/** Tous les joueurs vus dans les parties, par ordre alphabétique. */
export const knownPlayers = (games: Game[]): Player[] =>
  [...new Map(games.flatMap((g) => g.players).map((p) => [p.id, p])).values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))

export function FilterRow({ value, onChange, players }: { value: Filters; onChange: (f: Filters) => void; players: Player[] | null }) {
  return (
    <div class="filters">
      {players && (
        <select aria-label="Joueur" value={value.player ?? ''} onChange={(e) => onChange({ ...value, player: e.currentTarget.value || null })}>
          <option value="">Tous les joueurs</option>
          {players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
      <select aria-label="Format" value={value.format ?? ''} onChange={(e) => onChange({ ...value, format: (e.currentTarget.value || null) as Filters['format'] })}>
        <option value="">Tous les formats</option>
        {FORMAT_IDS.map((f) => <option key={f} value={f}>{FORMATS[f].name}</option>)}
      </select>
      <select aria-label="Période" value={value.period} onChange={(e) => onChange({ ...value, period: e.currentTarget.value as Period })}>
        <option value="tout">Depuis le début</option>
        <option value="annee">Cette année</option>
        <option value="30j">30 derniers jours</option>
      </select>
    </div>
  )
}

export function History() {
  const s = useStore()
  const [f, setF] = useState(NO_FILTER)
  const [ask, setAsk] = useState<string | null>(null)
  const all = finished(s.games)
  const games = filterGames(all, f, Date.now())
  return (
    <main class="page with-tabs">
      <header class="top"><h1>Historique</h1></header>
      {all.length === 0 ? <p class="card">Aucune partie terminée. Votre première traversée apparaîtra ici.</p> : (
        <>
          <FilterRow value={f} onChange={setF} players={knownPlayers(all)} />
          <p class="hint">{many(games.length, 'partie')}</p>
          <div class="stack">{games.map((g) => <GameLine key={g.id} game={g} onDelete={() => setAsk(g.id)} />)}</div>
        </>
      )}
      {ask && <Confirm title="Supprimer la partie ?" text="Elle disparaîtra aussi des stats, sans retour possible." yes="Supprimer" onClose={() => setAsk(null)} onYes={() => removeGame(ask)} />}
    </main>
  )
}
