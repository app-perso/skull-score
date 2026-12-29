import { useState } from 'preact/hooks'
import type { Bonus, Game, Player, Round } from '../core/types'
import { remaining, roundValid, scoreOf, sum } from '../core/score'
import { dealerOf, finishNow, roundCount, setBid, setBonus, setTricks, standings, starterOf, validateRound } from '../core/game'
import { act, go, removeGame, undo, useStore } from '../store'
import { Choice, Confirm, Points, Sheet, Stepper, Toggle, many, num } from './bits'
import { TableSheet } from './Table'

type Panel = 'bids' | 'bonus' | 'menu' | 'table' | 'finish' | 'delete' | null

export function Play({ game }: { game: Game }) {
  const s = useStore()
  const [panel, setPanel] = useState<Panel>(null)
  const r = game.current!
  const n = game.rounds.length
  const total = roundCount(game)
  const bidding = game.phase === 'bids'
  const left = r.cards - sum(r.tricks)
  const close = () => setPanel(null)
  const edit = (f: (r: Round) => Round) => act(game.id, (g) => {
    const next = f(g.current!)
    return next === g.current ? g : { ...g, current: next }
  })

  return (
    <main class="page play">
      <header class="top">
        <button type="button" class="round" aria-label="Mettre en pause et revenir à l’accueil" onClick={() => go({ t: 'home' })}>‹</button>
        <h1>{`Manche ${n + 1}\u00a0/\u00a0${total}`}<small>{many(r.cards, 'carte')}</small></h1>
        <button type="button" class="round" aria-label="Annuler la dernière action" disabled={!s.undo[game.id]?.length} onClick={() => undo(game.id)}>↶</button>
        <button type="button" class="round" aria-label="Menu" onClick={() => setPanel('menu')}>•••</button>
      </header>
      <div class="progress" role="progressbar" aria-label="Avancement" aria-valuemin={0} aria-valuemax={total} aria-valuenow={n}>
        {Array.from({ length: total }, (_, i) => <i key={i} class={i < n ? 'done' : i === n ? 'now' : ''} />)}
      </div>
      <ScoreStrip game={game} />

      {bidding ? (
        <section class="card waiting">
          <p class="big" aria-hidden="true">🃏</p>
          <h2>Distribuez {many(r.cards, 'carte')} par joueur</h2>
          {game.trackDealer
            ? <p><b>{game.players[dealerOf(game, n)].name}</b> distribue, <b>{game.players[starterOf(game, n)].name}</b> commence.</p>
            : <p>Quand tout le monde a regardé sa main, annoncez les paris.</p>}
        </section>
      ) : (
        <div class="stack">
          {game.players.map((p, i) => {
            const x = scoreOf(r, i)
            return (
              <section key={p.id} class="card player">
                <Who game={game} round={n} i={i} />
                <p class="live">
                  Pari {r.bids[i]}{x.bid !== r.bids[i] && <> → <b>{x.bid}</b></>} · <Points n={x.total} />
                </p>
                <Stepper label={`Plis de ${p.name}`} value={r.tricks[i]} max={r.tricks[i] + left} onChange={(v) => edit((q) => setTricks(q, i, v))} />
              </section>
            )
          })}
        </div>
      )}

      <div class="bar">
        {bidding ? <button type="button" class="main" onClick={() => setPanel('bids')}>Saisir les paris</button> : (
          <>
            <div class="gauge">
              <span class="track"><i style={{ width: `${((r.cards - left) / r.cards) * 100}%` }} /></span>
              <span role="status">{left === 0 ? 'Tous les plis sont attribués' : `${many(left, 'pli restant', 'plis restants')}`}</span>
            </div>
            <div class="row">
              <button type="button" class="ghost" onClick={() => setPanel('bonus')}>Bonus / Malus</button>
              <button type="button" class="main" disabled={!roundValid(r)} onClick={() => { act(game.id, (g) => validateRound(g, Date.now())); window.scrollTo(0, 0) }}>Valider la manche</button>
            </div>
          </>
        )}
      </div>

      {panel === 'bids' && (
        <Sheet title={`Paris · ${many(r.cards, 'carte')}`} onClose={close} footer={
          <>
            <BidSum round={r} />
            <button type="button" class="main" onClick={() => { act(game.id, (g) => ({ ...g, phase: 'tricks' })); close() }}>Valider les paris</button>
          </>
        }>
          <div class="stack">
            {game.players.map((p, i) => (
              <section key={p.id} class="card player">
                <Who game={game} round={n} i={i} />
                <Stepper label={`Pari de ${p.name}`} value={r.bids[i]} max={r.cards} onChange={(v) => edit((q) => setBid(q, i, v))} />
              </section>
            ))}
          </div>
        </Sheet>
      )}
      {panel === 'bonus' && (
        <Sheet title="Bonus / Malus" onClose={close} footer={<button type="button" class="main" onClick={close}>C’est noté</button>}>
          <BonusCards players={game.players} round={r} onChange={(i, b) => edit((q) => setBonus(q, i, b))} />
        </Sheet>
      )}
      {panel === 'table' && <TableSheet game={game} onClose={close} />}
      {panel === 'menu' && (
        <Sheet title="Menu" onClose={close}>
          <div class="menu">
            <button type="button" disabled={!n} onClick={() => setPanel('table')}>📋 Tableau des manches<small>{n ? 'Voir et corriger les manches passées' : 'Disponible après la première manche'}</small></button>
            {!bidding && <button type="button" onClick={() => { act(game.id, (g) => ({ ...g, phase: 'bids' })); setPanel('bids') }}>✏️ Modifier les paris<small>Les plis déjà saisis sont gardés</small></button>}
            <button type="button" onClick={() => go({ t: 'home' })}>⏸️ Mettre en pause<small>À reprendre depuis l’accueil</small></button>
            <button type="button" disabled={!n} onClick={() => setPanel('finish')}>🏁 Terminer maintenant<small>{n ? 'La manche en cours ne compte pas' : 'Disponible après la première manche'}</small></button>
            <button type="button" onClick={() => setPanel('delete')}>🗑️ Supprimer la partie</button>
          </div>
        </Sheet>
      )}
      {panel === 'finish' && <Confirm title="Terminer maintenant ?" yes="Terminer la partie" onClose={close}
        text={`Le classement s’arrête après ${many(n, 'manche')}. La partie comptera dans les stats, avec la mention « écourtée ».`}
        onYes={() => act(game.id, (g) => finishNow(g, Date.now()))} />}
      {panel === 'delete' && <Confirm title="Supprimer la partie ?" yes="Supprimer" onClose={close}
        text="Tous ses scores seront perdus, sans retour possible."
        onYes={() => { removeGame(game.id); go({ t: 'home' }) }} />}
    </main>
  )
}

function Who({ game, round, i }: { game: Game; round: number; i: number }) {
  const p = game.players[i]
  return (
    <div class="who">
      <span class="avatar" aria-hidden="true">{p.avatar}</span>
      <span class="who-name">{p.name}
        {game.trackDealer && i === dealerOf(game, round) && <em class="badge">Donneur</em>}
        {game.trackDealer && i === starterOf(game, round) && <em class="badge red">Commence</em>}
      </span>
    </div>
  )
}

export function BidSum({ round }: { round: Round }) {
  const t = sum(round.bids)
  return (
    <p class={`bidsum ${t > round.cards ? 'over' : ''}`} role="status">
      Somme des paris <b>{t}/{round.cards}</b>{t > round.cards && <> · trop de plis annoncés</>}
    </p>
  )
}

function ScoreStrip({ game }: { game: Game }) {
  return (
    <ol class="strip" aria-label="Scores" tabIndex={0}>
      {standings(game).map((s) => (
        <li key={s.player.id}>
          <span class="avatar">{game.rounds.length > 0 && s.rank === 1 && <span class="crown">👑</span>}{s.player.avatar}</span>
          <span class="n">{s.player.name}</span>
          <b>{num(s.total)}</b>
          {s.last !== null && <small><Points n={s.last} /></small>}
        </li>
      ))}
    </ol>
  )
}

const COUNTS = [
  { key: 'colors', text: '14 de couleur', note: '+10 chacun' },
  { key: 'mermaids', text: 'Sirènes prises par un pirate', note: '+20 chacune' },
  { key: 'pirates', text: 'Pirates pris par le Skull King', note: '+30 chacun, Tigresse comprise' },
] as const

/** Une carte par joueur. Les limites valent pour toute la table. */
export function BonusCards({ players, round, onChange }: { players: Player[]; round: Round; onChange: (i: number, b: Partial<Bonus>) => void }) {
  const free = (k: keyof Bonus) => remaining(round.bonus, k)
  return (
    <div class="stack">
      {players.map((p, i) => {
        const b = round.bonus[i]
        const x = scoreOf(round, i)
        if (round.tricks[i] === 0) return (
          <section key={p.id} class="card bonus none"><h3><span class="avatar">{p.avatar}</span>{p.name}</h3><p>Aucun pli, donc aucun bonus.</p></section>
        )
        return (
          <section key={p.id} class="card bonus" aria-label={`Bonus de ${p.name}`}>
            <h3><span class="avatar">{p.avatar}</span>{p.name}<span class="total">{x.success || !x.bonusEntered ? null : <s>{`+${x.bonusEntered}`}</s>} <Points n={x.bonus + x.rascal} /></span></h3>
            <p class="state">{x.success ? 'Pari tenu' : 'Pari manqué : les bonus ne comptent pas'} ({x.bid} annoncé{x.bid > 1 ? 's' : ''}, {many(round.tricks[i], 'pli')})</p>
            {COUNTS.map((c) => (
              <div class="line" key={c.key}><span>{c.text}<small>{c.note}</small></span>
                <Stepper label={`${c.text}, ${p.name}`} value={b[c.key]} max={b[c.key] + free(c.key)} onChange={(v) => onChange(i, { [c.key]: v })} /></div>
            ))}
            <Toggle label={<>14 noir<small>+20</small></>} checked={b.black} disabled={!b.black && !free('black')} onChange={(v) => onChange(i, { black: v })} />
            <Toggle label={<>Skull King pris par une sirène<small>+40</small></>} checked={b.king} disabled={!b.king && !free('king')} onChange={(v) => onChange(i, { king: v })} />
            <div class="line"><span>Rascal<small>Mise gagnée ou perdue</small></span>
              <Choice label={`Mise Rascal de ${p.name}`} value={b.rascal} onChange={(v) => onChange(i, { rascal: v })}
                options={([0, 10, 20] as const).map((v) => ({ v, text: `${v}`, off: v !== 0 && b.rascal === 0 && !free('rascal') }))} /></div>
            <div class="line"><span>Harry le Géant<small>Change le pari</small></span>
              <Choice label={`Harry, pari de ${p.name}`} value={b.harry} onChange={(v) => onChange(i, { harry: v })}
                options={([-1, 0, 1] as const).map((v) => ({
                  v, text: v === 0 ? '0' : v > 0 ? '+1' : '−1',
                  off: v !== 0 && v !== b.harry && ((b.harry === 0 && !free('harry')) || round.bids[i] + v < 0 || round.bids[i] + v > round.cards),
                }))} /></div>
          </section>
        )
      })}
    </div>
  )
}
