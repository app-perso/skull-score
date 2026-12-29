import { useEffect, useRef } from 'preact/hooks'
import { go, useStore } from '../store'
import { Home } from './Home'
import { NewGame } from './NewGame'
import { Play } from './Play'
import { Result } from './Result'
import { History } from './History'
import { Stats } from './Stats'

const TABS = [
  { t: 'home', icon: '🏠', text: 'Accueil' },
  { t: 'history', icon: '📜', text: 'Historique' },
  { t: 'stats', icon: '📊', text: 'Stats' },
] as const

export function App() {
  const s = useStore()
  if (!s.loaded) return null
  const v = s.view
  const game = v.t === 'game' ? s.games.find((g) => g.id === v.id) : undefined
  const tabs = v.t === 'home' || v.t === 'history' || v.t === 'stats' || (v.t === 'game' && !game)
  return (
    <>
      {v.t === 'new' ? <NewGame />
        : game ? (game.finishedAt ? <Result key={game.id} game={game} /> : <Play key={game.id} game={game} />)
        : v.t === 'history' ? <History />
        : v.t === 'stats' ? <Stats initial={v.player} />
        : <Home />}
      {tabs && (
        <nav class="tabs" aria-label="Navigation">
          {TABS.map((t) => (
            <button key={t.t} type="button" aria-current={v.t === t.t ? 'page' : undefined} onClick={() => go({ t: t.t })}>
              <span aria-hidden="true">{t.icon}</span>{t.text}
            </button>
          ))}
        </nav>
      )}
      <Toast text={s.toast} />
    </>
  )
}

/** En popover, pour rester visible au-dessus d'un panneau ouvert. */
function Toast({ text }: { text: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!text) return
    ref.current?.showPopover?.()
    return () => ref.current?.hidePopover?.()
  }, [text])
  return <div ref={ref} popover="manual" class="toast" role="status">{text && <p>{text}</p>}</div>
}
