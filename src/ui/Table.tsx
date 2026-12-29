import { useState } from 'preact/hooks'
import type { Game, Round } from '../core/types'
import { roundValid, scoreOf, sum } from '../core/score'
import { cumulative, replaceRound, setBid, setBonus, setTricks, standings } from '../core/game'
import { act } from '../store'
import { Points, Sheet, Stepper, many, num } from './bits'
import { BidSum, BonusCards } from './Play'

/** Une ligne par manche ; première colonne et totaux fixes. */
export function RoundTable({ game }: { game: Game }) {
  const [edit, setEdit] = useState<number | null>(null)
  const cum = game.players.map((_, i) => cumulative(game, i))
  const totals = standings(game)
  return (
    <>
      <div class="table card" tabIndex={0} role="region" aria-label="Tableau des manches">
        <table>
          <thead><tr><th scope="col">Cartes</th>{game.players.map((p) => <th key={p.id} scope="col"><span class="avatar">{p.avatar}</span>{p.name}</th>)}</tr></thead>
          <tbody>
            {game.rounds.map((r, k) => (
              <tr key={k} onClick={() => setEdit(k)}>
                <th scope="row"><button type="button" aria-label={`Corriger la manche ${k + 1}, ${many(r.cards, 'carte')}`}>{r.cards} <span aria-hidden="true">✎</span></button></th>
                {game.players.map((p, i) => {
                  const x = scoreOf(r, i)
                  return <td key={p.id}><span class="bt">{x.bid}/{r.tricks[i]}</span><Points n={x.total} /><small>{num(cum[i][k + 1])}</small></td>
                })}
              </tr>
            ))}
          </tbody>
          <tfoot><tr><th scope="row">Total</th>{game.players.map((p, i) => <td key={p.id}><b>{num(totals.find((s) => s.index === i)!.total)}</b></td>)}</tr></tfoot>
        </table>
      </div>
      <p class="hint">Pari / plis, points, puis cumul. Touchez une manche pour la corriger.</p>
      {edit !== null && <RoundEditor game={game} index={edit} onClose={() => setEdit(null)} />}
    </>
  )
}

export const TableSheet = ({ game, onClose }: { game: Game; onClose: () => void }) => (
  <Sheet title="Tableau des manches" onClose={onClose}><RoundTable game={game} /></Sheet>
)

function RoundEditor({ game, index, onClose }: { game: Game; index: number; onClose: () => void }) {
  const [r, setR] = useState<Round>(game.rounds[index])
  const left = r.cards - sum(r.tricks)
  return (
    <Sheet title={`Corriger la manche ${index + 1}`} onClose={onClose} footer={
      <>
        <BidSum round={r} />
        <button type="button" class="main" disabled={!roundValid(r)} onClick={() => {
          if (r !== game.rounds[index]) act(game.id, (g) => replaceRound(g, index, r))
          onClose()
        }}>{left ? many(left, 'pli à attribuer', 'plis à attribuer') : 'Enregistrer la correction'}</button>
      </>
    }>
      <div class="stack">
        {game.players.map((p, i) => (
          <section key={p.id} class="card fix">
            <h3><span class="avatar">{p.avatar}</span>{p.name}<span class="total"><Points n={scoreOf(r, i).total} /></span></h3>
            <div class="pair">
              <span>Pari<Stepper label={`Pari de ${p.name}`} value={r.bids[i]} max={r.cards} onChange={(v) => setR(setBid(r, i, v))} /></span>
              <span>Plis<Stepper label={`Plis de ${p.name}`} value={r.tricks[i]} max={r.tricks[i] + left} onChange={(v) => setR(setTricks(r, i, v))} /></span>
            </div>
          </section>
        ))}
        <details class="fold"><summary>Bonus / Malus</summary><BonusCards players={game.players} round={r} onChange={(i, b) => setR(setBonus(r, i, b))} /></details>
      </div>
    </Sheet>
  )
}
