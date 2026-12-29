import type { FormatId, Game, Player } from './core/types'

export interface Settings {
  playerIds: string[]
  format: FormatId
  trackDealer: boolean
}

export interface Saved {
  games: Game[]
  players: Player[]
  settings: Settings | null
  /** Partie affichée à la dernière fermeture. */
  open: string | null
  undo: Record<string, Game[]>
}

let conn: Promise<IDBDatabase> | null = null

function connect(): Promise<IDBDatabase> {
  return (conn ??= new Promise<IDBDatabase>((ok, ko) => {
    const req = indexedDB.open('skull', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('games', { keyPath: 'id' })
      req.result.createObjectStore('kv')
      req.result.createObjectStore('undo')
    }
    req.onsuccess = () => {
      const db = req.result
      db.onclose = () => { conn = null }
      ok(db)
    }
    req.onerror = () => ko(req.error)
  }).catch((e) => { conn = null; throw e }))
}

type Stores = Record<'games' | 'kv' | 'undo', IDBObjectStore>

async function once(mode: IDBTransactionMode, work: (s: Stores) => void): Promise<void> {
  const db = await connect()
  return new Promise((ok, ko) => {
    const tx = db.transaction(['games', 'kv', 'undo'], mode)
    tx.oncomplete = () => ok()
    tx.onabort = tx.onerror = () => ko(tx.error)
    work({ games: tx.objectStore('games'), kv: tx.objectStore('kv'), undo: tx.objectStore('undo') })
  })
}

/** iOS coupe parfois la connexion en arrière-plan : on se reconnecte une fois. */
async function run(mode: IDBTransactionMode, work: (s: Stores) => void) {
  try {
    await once(mode, work)
  } catch {
    conn = null
    await once(mode, work)
  }
}

let queue: Promise<unknown> = Promise.resolve()
/** Écritures l'une après l'autre, dans l'ordre des actions. */
export function write(work: (s: Stores) => void): Promise<void> {
  const next = queue.then(() => run('readwrite', work))
  queue = next.catch(() => {})
  return next
}

export async function load(): Promise<Saved> {
  let out!: Saved
  let reqs!: Record<string, IDBRequest>
  await run('readonly', (s) => {
    reqs = {
      games: s.games.getAll(), players: s.kv.get('players'), settings: s.kv.get('settings'), open: s.kv.get('open'),
      undoKeys: s.undo.getAllKeys(), undo: s.undo.getAll(),
    }
  })
  out = {
    games: reqs.games.result,
    players: reqs.players.result ?? [],
    settings: reqs.settings.result ?? null,
    open: reqs.open.result ?? null,
    undo: Object.fromEntries((reqs.undoKeys.result as string[]).map((k, i) => [k, reqs.undo.result[i]])),
  }
  return out
}
