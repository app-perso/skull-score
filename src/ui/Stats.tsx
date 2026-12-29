import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { NO_FILTER, filterGames, finished, overview, playerStats } from '../core/stats'
import { useStore } from '../store'
import { Choice, day, many, num, pct } from './bits'
import { Bars, Columns } from './charts'
import { FilterRow, knownPlayers } from './History'

const Fold = ({ title, children }: { title: string; children: ComponentChildren }) => (
  <details class="card fold-card" open><summary>{title}</summary>{children}</details>
)

export function Stats({ initial }: { initial?: string }) {
  const s = useStore()
  const [tab, setTab] = useState<'all' | 'one'>(initial ? 'one' : 'all')
  const [f, setF] = useState(NO_FILTER)
  const [who, setWho] = useState(initial ?? '')
  const all = finished(s.games)
  const now = Date.now()
  const games = filterGames(all, tab === 'all' ? f : { ...f, player: null }, now)
  const o = overview(games, now)
  const people = playerStats(games)
  const one = people.find((p) => p.player.id === who) ?? people[0]
  return (
    <main class="page with-tabs">
      <header class="top"><h1>Stats</h1></header>
      {all.length === 0 ? <p class="card">Terminez une partie pour remplir cette page.</p> : (
        <>
          <Choice label="Vue" value={tab} onChange={setTab} options={[{ v: 'all', text: 'Aperçu' }, { v: 'one', text: 'Par joueur' }]} />
          <FilterRow value={f} onChange={setF} players={tab === 'all' ? knownPlayers(all) : null} />
          {!games.length ? <p class="card">Aucune partie avec ces filtres.</p> : tab === 'all' ? (
            <>
              <dl class="card tiles">
                <div><dt>Parties</dt><dd>{o.games}</dd></div>
                <div><dt>Paris réussis</dt><dd>{pct(o.successRate)}</dd></div>
                <div><dt>Score moyen</dt><dd>{num(o.avgScore)}</dd></div>
                <div><dt>Bonus par partie</dt><dd>{num(o.bonusPerGame)}</dd></div>
                <div class="wide"><dt>Meilleur score</dt><dd>{num(o.best!.total)}<small>{o.best!.player.name}, {day(o.best!.date)}</small></dd></div>
              </dl>
              <Fold title="Classement par victoires">
                <table class="ranking">
                  <thead><tr><th scope="col">Joueur</th><th scope="col">Parties</th><th scope="col">Victoires</th><th scope="col">Taux</th></tr></thead>
                  <tbody>{people.map((p) => (
                    <tr key={p.player.id}><th scope="row"><button type="button" class="link" onClick={() => { setWho(p.player.id); setTab('one') }}>{p.player.avatar} {p.player.name}</button></th>
                      <td>{p.games}</td><td><b>{p.wins}</b></td><td>{pct(p.winRate)}</td></tr>
                  ))}</tbody>
                </table>
              </Fold>
              <Fold title="Parties par mois"><Columns rows={o.months} /></Fold>
              <Fold title="Paris réussis"><Bars show={pct} rows={[...people].sort((a, b) => b.successRate - a.successRate).map((p) => ({ label: `${p.player.avatar} ${p.player.name}`, value: p.successRate }))} /></Fold>
              <Fold title="Score moyen"><Bars points show={(n) => num(n)} rows={[...people].sort((a, b) => b.avgScore - a.avgScore).map((p) => ({ label: `${p.player.avatar} ${p.player.name}`, value: p.avgScore }))} /></Fold>
            </>
          ) : (
            <>
              <div class="chips" role="group" aria-label="Choisir un joueur">
                {[...people].sort((a, b) => a.player.name.localeCompare(b.player.name, 'fr')).map((p) => (
                  <button key={p.player.id} type="button" class="chip" aria-pressed={p === one} onClick={() => setWho(p.player.id)}>{p.player.avatar} {p.player.name}</button>
                ))}
              </div>
              <dl class="card tiles">
                <div><dt>Victoires</dt><dd>{one.wins}<small>sur {many(one.games, 'partie')} ({pct(one.winRate)})</small></dd></div>
                <div><dt>Paris réussis</dt><dd>{pct(one.successRate)}<small>sur {many(one.bids, 'pari')}</small></dd></div>
                <div><dt>Score moyen</dt><dd>{num(one.avgScore)}</dd></div>
                <div><dt>Meilleur score</dt><dd>{num(one.bestScore)}</dd></div>
                <div><dt>Bonus récoltés</dt><dd>{num(one.bonus)}<small>mises Rascal comprises</small></dd></div>
                <div><dt>Écart moyen</dt><dd>{num(one.avgGap, 1)}<small>entre pari et plis</small></dd></div>
              </dl>
              <Fold title="Précision des mises"><Bars show={pct} rows={[
                { label: 'Pile', value: one.gaps[0] }, { label: 'À 1 pli', value: one.gaps[1] }, { label: '2 plis et +', value: one.gaps[2] },
              ]} /></Fold>
              <Fold title="Points moyens selon les cartes"><Bars points show={(n) => num(n)} rows={one.byCards.map((c) => ({ label: many(c.cards, 'carte'), value: c.avg }))} /></Fold>
              <Fold title="Dernières parties"><Bars points show={(n) => num(n)} rows={one.history.slice(-10).reverse().map((h) => ({ label: new Date(h.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), value: h.total }))} /></Fold>
            </>
          )}
        </>
      )}
    </main>
  )
}
