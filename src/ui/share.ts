import type { Game } from '../core/types'
import { FORMATS, isShort, standings } from '../core/game'
import { trophies } from '../core/trophies'
import { toast } from '../store'
import { day, list, num, pct } from './bits'

/** Feuille de partage du téléphone, sinon téléchargement. */
export async function shareFile(file: File) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  toast('Fichier téléchargé.')
}

export async function resultImage(g: Game): Promise<File> {
  const title = '"Pirata One", serif', body = '"Cabin", sans-serif'
  await Promise.all([document.fonts.load(`80px ${title}`), document.fonts.load(`700 40px ${body}`), document.fonts.load(`500 40px ${body}`)])
  const table = standings(g)
  const won = trophies(g).filter((t) => t.id !== 'victoire')
  const W = 1080, row = 92, top = 330
  const tropTop = top + table.length * row + 60
  const H = tropTop + won.length * 62 + 110
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const x = c.getContext('2d')!
  const text = (s: string, px: number, py: number, font: string, color: string, align: CanvasTextAlign = 'left', max?: number) => {
    x.font = font; x.fillStyle = color; x.textAlign = align
    x.fillText(s, px, py, max)
  }
  x.fillStyle = '#1F140D'
  x.fillRect(0, 0, W, H)
  x.fillStyle = '#2A1B12'
  for (let y = 0; y < H; y += 120) x.fillRect(0, y, W, 4)
  text('Skull', W / 2, 120, `110px ${title}`, '#EAD9B0', 'center')
  text(`${FORMATS[g.format].name}${isShort(g) ? ' (écourtée)' : ''} · ${day(g.createdAt)}`, W / 2, 185, `500 38px ${body}`, '#C49A45', 'center')
  x.fillStyle = '#EAD9B0'
  x.beginPath()
  x.roundRect(50, 225, W - 100, H - 285, 28)
  x.fill()
  const first = table.filter((s) => s.rank === 1).map((s) => s.player.name)
  text(`${list(first)} ${first.length > 1 ? 'l’emportent' : 'l’emporte'} !`, W / 2, 300, `64px ${title}`, '#8E2C23', 'center', W - 160)
  table.forEach((s, i) => {
    const y = top + i * row + 62
    if (s.rank === 1) { x.fillStyle = 'rgba(196,154,69,.35)'; x.fillRect(70, y - 58, W - 140, row - 8) }
    text(s.rank === 1 ? '👑' : `${s.rank}`, 122, y, `700 46px ${body}`, '#2B1B10', 'center')
    text(s.player.avatar, 215, y, `48px ${body}`, '#2B1B10', 'center')
    text(s.player.name, 265, y, `700 48px ${body}`, '#2B1B10', 'left', 380)
    text(pct(s.rate), 790, y, `500 38px ${body}`, '#2B1B10', 'right')
    text(num(s.total), W - 100, y, `700 56px ${body}`, '#2B1B10', 'right')
  })
  won.forEach((t, i) => {
    const y = tropTop + i * 62 + 20
    text(t.icon, 122, y, `38px ${body}`, '#2B1B10', 'center')
    text(`${t.title} : ${list(t.winners.map((w) => w.name))}`, 165, y, `500 38px ${body}`, '#2B1B10', 'left', 600)
    text(t.value, W - 100, y, `700 34px ${body}`, '#2B1B10', 'right', 260)
  })
  const blob = await new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('image'))), 'image/png'))
  return new File([blob], 'skull-resultat.png', { type: 'image/png' })
}
