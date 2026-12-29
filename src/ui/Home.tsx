import { useRef, useState } from 'preact/hooks'
import { finished, overview } from '../core/stats'
import { FORMATS, roundCount, standings } from '../core/game'
import { type Backup, parseBackup } from '../core/backup'
import { go, makeBackup, restore, start, toast, useStore } from '../store'
import { Sheet, day, list, many, num, pct } from './bits'
import { GameLine } from './History'
import { shareFile } from './share'

export function Home() {
  const s = useStore()
  const done = finished(s.games)
  const active = s.games.filter((g) => g.finishedAt === null).sort((a, b) => b.updatedAt - a.updatedAt)
  const o = overview(done, Date.now())
  const last = done[0] && standings(done[0]).filter((x) => x.rank === 1)
  const crew = s.settings?.playerIds.map((id) => s.players.find((p) => p.id === id))
  const ready = crew?.every((p) => p !== undefined) ? crew : null
  return (
    <main class="page with-tabs">
      <header class="brand">
        <img src="./icon.svg" alt="" width="76" height="76" />
        <div><h1>Skull</h1><p>Le carnet de score de l’équipage</p></div>
      </header>

      {s.update && <button type="button" class="ghost" onClick={s.update}>Nouvelle version prête : recharger</button>}

      {active.map((g) => (
        <button key={g.id} type="button" class="card resume" onClick={() => go({ t: 'game', id: g.id })}>
          <span><strong>Reprendre la partie</strong>
            <small>{FORMATS[g.format].name} · manche {g.rounds.length + 1} / {roundCount(g)} · {list(g.players.map((p) => p.name))}</small></span>
          <span class="go" aria-hidden="true">▶</span>
        </button>
      ))}

      <button type="button" class="main" onClick={() => go({ t: 'new' })}>Nouvelle partie</button>
      {ready && s.settings && (
        <button type="button" class="ghost two" onClick={() => start(ready, s.settings!.format, s.settings!.trackDealer)}>
          Lancer avec les derniers réglages
          <small>{FORMATS[s.settings.format].name} · {ready.map((p) => `${p.avatar} ${p.name}`).join(', ')}</small>
        </button>
      )}

      {done.length > 0 && (
        <>
          <h2>Le journal de bord</h2>
          <dl class="card tiles">
            <div><dt>Parties jouées</dt><dd>{o.games}</dd></div>
            <div><dt>Paris réussis</dt><dd>{pct(o.successRate)}</dd></div>
            <div class="wide"><dt>Meilleur score</dt><dd>{num(o.best!.total)}<small>{o.best!.player.name}, {day(o.best!.date)}</small></dd></div>
            <div><dt>Dernier gagnant</dt><dd class="name">{last!.map((w) => w.player.avatar).join(' ')} {list(last!.map((w) => w.player.name))}</dd></div>
            <div><dt>Joueurs par partie</dt><dd>{num(o.avgPlayers, 1)}</dd></div>
          </dl>
          <h2>Dernières parties</h2>
          <div class="stack">{done.slice(0, 3).map((g) => <GameLine key={g.id} game={g} />)}</div>
        </>
      )}
      <BackupCard />
    </main>
  )
}

function BackupCard() {
  const s = useStore()
  const file = useRef<HTMLInputElement>(null)
  const [found, setFound] = useState<Backup | null>(null)
  const save = async () => {
    const name = `skull-${new Date().toISOString().slice(0, 10)}.json`
    await shareFile(new File([JSON.stringify(makeBackup())], name, { type: 'application/json' }))
  }
  const read = async (f?: File) => {
    if (!f) return
    try {
      setFound(parseBackup(await f.text()))
    } catch (e) {
      toast((e as Error).message)
    }
  }
  return (
    <>
      <h2>Sauvegarde</h2>
      <section class="card">
        <p>Vos parties restent sur ce téléphone. Gardez une copie avant d’en changer ou de supprimer l’appli.</p>
        <div class="row">
          <button type="button" class="small" disabled={!s.games.length && !s.players.length} onClick={save}>Exporter</button>
          <button type="button" class="small" onClick={() => file.current!.click()}>Importer</button>
        </div>
        <input ref={file} type="file" accept=".json,application/json" hidden aria-label="Fichier de sauvegarde"
          onChange={(e) => { read(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} />
      </section>
      {found && (
        <Sheet title="Importer la sauvegarde" onClose={() => setFound(null)} footer={
          <button type="button" class="main" onClick={() => {
            const n = restore(found)
            setFound(null)
            toast(n ? `${many(n, 'partie ajoutée', 'parties ajoutées')}.` : 'Tout était déjà à jour.')
          }}>Importer</button>
        }>
          <p class="card">Copie du {day(found.exportedAt)} : {many(found.games.length, 'partie')} et {many(found.players.length, 'joueur')}. Rien n’est effacé ; si une partie existe des deux côtés, la version la plus récente est gardée.</p>
        </Sheet>
      )}
    </>
  )
}
