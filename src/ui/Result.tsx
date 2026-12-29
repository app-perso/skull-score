import { useMemo, useState } from 'preact/hooks'
import type { Game } from '../core/types'
import { FORMATS, cumulative, isShort, standings } from '../core/game'
import { trophies } from '../core/trophies'
import { go, removeGame, start, toast, undo, useStore } from '../store'
import { Confirm, day, list, many, num, pct } from './bits'
import { SERIES, ScoreLines } from './charts'
import { RoundTable } from './Table'
import { resultImage, shareFile } from './share'

export function Result({ game }: { game: Game }) {
  const s = useStore()
  const [ask, setAsk] = useState(false)
  const [party] = useState(s.celebrate === game.id)
  const table = standings(game)
  const first = table.filter((x) => x.rank === 1)
  const second = table.find((x) => x.rank > 1)
  // Marches : 2e à gauche, 1er au centre, 3e à droite.
  const steps = [table[1], table[0], table[2]]
  const share = async () => {
    try {
      await shareFile(await resultImage(game))
    } catch {
      toast('L’image n’a pas pu être créée.')
    }
  }
  return (
    <main class="page with-bar">
      {party && <Confetti />}
      <header class="top">
        <button type="button" class="round" aria-label="Retour" onClick={() => go({ t: party ? 'home' : 'history' })}>‹</button>
        <h1>{FORMATS[game.format].name}<small>{day(game.createdAt)} · {many(game.rounds.length, 'manche')}{isShort(game) && ' · écourtée'}</small></h1>
        {s.undo[game.id]?.length > 0 && <button type="button" class="round" aria-label="Annuler la dernière action" onClick={() => undo(game.id)}>↶</button>}
      </header>

      <section class="winner">
        <h2>{list(first.map((x) => x.player.name))} {first.length > 1 ? 'se partagent le trésor' : 'rafle le trésor'}</h2>
        <p>{first.length > 1 ? `Égalité à ${num(first[0].total)} points` : `${many(first[0].total - second!.total, 'point')} d’avance sur ${list(table.filter((x) => x.rank === second!.rank).map((x) => x.player.name))}`}</p>
      </section>
      <ol class="podium" aria-label="Podium">
        {steps.map((x) => (
          <li key={x.player.id} class={`step${x.rank}`}>
            <span class="avatar">{x.rank === 1 && <span class="crown">👑</span>}{x.player.avatar}</span>
            <b>{x.player.name}</b>
            <div><strong>{x.rank}</strong><span>{num(x.total)} pts</span></div>
          </li>
        ))}
      </ol>

      <h2>Trophées</h2>
      <ul class="card trophies">
        {trophies(game).map((t) => (
          <li key={t.id}><span class="avatar" aria-hidden="true">{t.icon}</span>
            <span><strong>{t.title}</strong><small>{list(t.winners.map((w) => w.name))} : {t.reason}</small></span><b>{t.value}</b></li>
        ))}
      </ul>

      <h2>Classement</h2>
      <table class="card ranking">
        <thead><tr><th scope="col">Rang</th><th scope="col">Joueur</th><th scope="col">Réussite</th><th scope="col">Score</th></tr></thead>
        <tbody>{table.map((x) => <tr key={x.player.id}><td>{x.rank}</td><th scope="row">{x.player.avatar} {x.player.name}</th><td>{pct(x.rate)}</td><td><b>{num(x.total)}</b></td></tr>)}</tbody>
      </table>

      <h2>La traversée</h2>
      <section class="card">
        <ScoreLines names={(i) => (i === 0 ? 'Départ' : `Après la manche ${i}`)}
          series={game.players.map((player, i) => ({ player, values: cumulative(game, i), color: SERIES[i] }))} />
      </section>

      <h2>Manches</h2>
      <RoundTable game={game} />

      <div class="stack actions">
        <button type="button" class="ghost" onClick={share}>Partager l’image du résultat</button>
        <button type="button" class="ghost" onClick={() => go({ t: 'stats' })}>Voir les stats</button>
        <button type="button" class="ghost" onClick={() => setAsk(true)}>Supprimer la partie</button>
      </div>
      <div class="bar"><button type="button" class="main" onClick={() => start(game.players, game.format, game.trackDealer)}>Nouvelle partie (mêmes joueurs)</button></div>
      {ask && <Confirm title="Supprimer la partie ?" text="Elle disparaîtra aussi des stats, sans retour possible." yes="Supprimer" onClose={() => setAsk(false)}
        onYes={() => { removeGame(game.id); go({ t: 'history' }) }} />}
    </main>
  )
}

function Confetti() {
  const bits = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    left: `${Math.random() * 100}%`,
    background: ['#C49A45', '#8E2C23', '#EAD9B0', '#2F6B3F'][i % 4],
    animationDelay: `${Math.random() * 1.2}s`,
    animationDuration: `${2.4 + Math.random() * 2}s`,
    '--drift': `${Math.random() * 160 - 80}px`,
  })), [])
  return <div class="confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} style={b} />)}</div>
}
