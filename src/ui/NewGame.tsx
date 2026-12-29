import { useRef, useState } from 'preact/hooks'
import type { FormatId, Player } from '../core/types'
import { FORMATS, FORMAT_IDS, MAX_PLAYERS, MIN_PLAYERS, cardsFor } from '../core/game'
import { forgetPlayer, go, nameTaken, savePlayer, start, useStore } from '../store'
import { Sheet, Toggle, many } from './bits'

const AVATARS = ['🦜', '🐙', '⚓', '🗺️', '🦈', '🐚', '💰', '🛶']

export function NewGame() {
  const s = useStore()
  const [ids, setIds] = useState(() => (s.settings?.playerIds ?? []).filter((id) => s.players.some((p) => p.id === id)))
  const [format, setFormat] = useState<FormatId>(s.settings?.format ?? 'classique')
  const [dealer, setDealer] = useState(s.settings?.trackDealer ?? true)
  const [edit, setEdit] = useState<Player | 'new' | null>(null)
  const crew = ids.map((id) => s.players.find((p) => p.id === id)).filter((p) => p !== undefined)
  const bench = s.players.filter((p) => !ids.includes(p.id))
  const full = crew.length >= MAX_PLAYERS
  const missing = MIN_PLAYERS - crew.length

  return (
    <main class="page with-bar">
      <header class="top">
        <button type="button" class="round" aria-label="Retour à l’accueil" onClick={() => go({ t: 'home' })}>‹</button>
        <h1>Nouvelle partie</h1>
      </header>

      <h2>Équipage <small>{crew.length} / {MAX_PLAYERS}</small></h2>
      <section class="card">
        {crew.length === 0 ? <p>Ajoutez de {MIN_PLAYERS} à {MAX_PLAYERS} joueurs, dans l’ordre de la table.</p>
          : <CrewList crew={crew} onOrder={setIds} onEdit={setEdit} onRemove={(id) => setIds(ids.filter((x) => x !== id))} />}
        <button type="button" class="small" disabled={full} onClick={() => setEdit('new')}>+ Ajouter un joueur</button>
        {bench.length > 0 && (
          <>
            <h3>Déjà venus à bord</h3>
            <div class="chips">
              {bench.map((p) => (
                <button key={p.id} type="button" class="chip" disabled={full} aria-label={`Ajouter ${p.name}`} onClick={() => setIds([...ids, p.id])}>{p.avatar} {p.name}</button>
              ))}
            </div>
          </>
        )}
      </section>

      <h2>Format</h2>
      <div class="stack" role="radiogroup" aria-label="Format">
        {FORMAT_IDS.map((f) => (
          <label key={f} class="card format">
            <input type="radio" name="format" checked={f === format} onChange={() => setFormat(f)} />
            <span><strong>{FORMATS[f].name}</strong><small>{many(FORMATS[f].cards.length, 'manche')} · cartes : {cardsFor(f, Math.max(crew.length, 1)).join(', ')}</small></span>
          </label>
        ))}
      </div>

      <h2>Règles</h2>
      <section class="card">
        <Toggle checked={dealer} onChange={setDealer}
          label={<><strong>Suivre le donneur</strong><small>Le premier de la liste distribue, puis chacun son tour.</small></>} />
        <details>
          <summary>Rappel des points</summary>
          <ul class="rules">
            <li>Pari tenu : 20 points par pli annoncé.</li>
            <li>Pari manqué : 10 points perdus par pli d’écart.</li>
            <li>Pari 0 : 10 points par carte distribuée, gagnés ou perdus.</li>
            <li>Les bonus comptent seulement si le pari est tenu.</li>
            <li>Rascal : 0, 10 ou 20 points misés, gagnés ou perdus.</li>
            <li>Harry le Géant : pari changé d’un pli au plus, même à la fin.</li>
          </ul>
        </details>
      </section>

      <div class="bar">
        <button type="button" class="main" disabled={missing > 0} onClick={() => start(crew, format, dealer)}>
          {missing > 0 ? `Encore ${many(missing, 'joueur')}` : 'Lever l’ancre'}
        </button>
      </div>
      {edit && (
        <PlayerSheet player={edit === 'new' ? null : edit} used={crew.map((p) => p.avatar)} onClose={() => setEdit(null)}
          onSaved={(p) => { if (!ids.includes(p.id)) setIds([...ids, p.id]) }}
          onForget={(id) => { setIds(ids.filter((x) => x !== id)); forgetPlayer(id) }} />
      )}
    </main>
  )
}

function CrewList({ crew, onOrder, onEdit, onRemove }: {
  crew: Player[]; onOrder: (ids: string[]) => void; onEdit: (p: Player) => void; onRemove: (id: string) => void
}) {
  const ref = useRef<HTMLUListElement>(null)
  // Les lignes glissent visuellement ; l'ordre ne change qu'au relâchement.
  const [drag, setDrag] = useState<{ from: number; to: number; y0: number; dy: number; h: number } | null>(null)
  const move = (from: number, to: number) => {
    if (to < 0 || to >= crew.length || from === to) return
    const ids = crew.map((p) => p.id)
    ids.splice(to, 0, ...ids.splice(from, 1))
    onOrder(ids)
  }
  const down = (e: PointerEvent, i: number) => {
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const h = ref.current!.children[0].getBoundingClientRect().height
    setDrag({ from: i, to: i, y0: e.clientY, dy: 0, h })
  }
  const over = (e: PointerEvent) => {
    if (!drag) return
    const dy = e.clientY - drag.y0
    const to = Math.max(0, Math.min(crew.length - 1, drag.from + Math.round(dy / drag.h)))
    setDrag({ ...drag, dy, to })
  }
  const shift = (i: number) => {
    if (!drag) return 0
    if (i === drag.from) return drag.dy
    if (i > drag.from && i <= drag.to) return -drag.h
    if (i < drag.from && i >= drag.to) return drag.h
    return 0
  }
  return (
    <ul class={`crew ${drag ? 'dragging' : ''}`} ref={ref}>
      {crew.map((p, i) => (
        <li key={p.id} class={drag?.from === i ? 'held' : ''} style={{ transform: `translateY(${shift(i)}px)` }}>
          <button type="button" class="handle" aria-label={`Déplacer ${p.name} (flèches haut et bas)`}
            onPointerDown={(e) => down(e, i)} onPointerMove={over}
            onPointerUp={() => { if (drag) { move(drag.from, drag.to); setDrag(null) } }} onPointerCancel={() => setDrag(null)}
            onKeyDown={(e) => {
              const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0
              if (d) { e.preventDefault(); move(i, i + d) }
            }}>≡</button>
          <button type="button" class="who" aria-label={`Modifier ${p.name}`} onClick={() => onEdit(p)}><span class="avatar">{p.avatar}</span>{p.name}</button>
          <button type="button" class="round light" aria-label={`Retirer ${p.name}`} onClick={() => onRemove(p.id)}>✕</button>
        </li>
      ))}
    </ul>
  )
}

function PlayerSheet({ player, used, onClose, onSaved, onForget }: {
  player: Player | null; used: string[]; onClose: () => void; onSaved: (p: Player) => void; onForget: (id: string) => void
}) {
  const [name, setName] = useState(player?.name ?? '')
  const [avatar, setAvatar] = useState(player?.avatar ?? AVATARS.find((a) => !used.includes(a)) ?? AVATARS[0])
  const clean = name.trim().replace(/\s+/g, ' ')
  const taken = clean !== '' && nameTaken(clean, player?.id)
  const ok = clean !== '' && !taken
  const submit = (e: Event) => {
    e.preventDefault()
    if (!ok) return
    onSaved(savePlayer({ id: player?.id, name: clean, avatar }))
    onClose()
  }
  return (
    <Sheet title={player ? 'Modifier le joueur' : 'Nouveau joueur'} onClose={onClose}
      footer={<>
        <button type="submit" form="player" class="main" disabled={!ok}>{player ? 'Enregistrer' : 'Embarquer'}</button>
        {player && <button type="button" class="ghost" onClick={() => { onForget(player.id); onClose() }}>Retirer des joueurs enregistrés</button>}
      </>}>
      <form id="player" class="card" onSubmit={submit}>
        <label class="field">Nom
          <input type="text" value={name} maxLength={14} autoComplete="off" autoCapitalize="words" enterKeyHint="done" onInput={(e) => setName(e.currentTarget.value)} />
        </label>
        {taken && <p class="warn">Ce nom est déjà dans les joueurs enregistrés.</p>}
        <div class="avatars" role="group" aria-label="Avatar">
          {AVATARS.map((a) => <button key={a} type="button" aria-pressed={a === avatar} onClick={() => setAvatar(a)}>{a}</button>)}
        </div>
        {player && <p><small>Le nom et l’avatar changent aussi dans les parties passées. Retirer un joueur ne touche pas à l’historique.</small></p>}
      </form>
    </Sheet>
  )
}
