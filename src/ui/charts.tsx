import { useState } from 'preact/hooks'
import type { Player } from '../core/types'
import { num } from './bits'

/** Huit teintes contrôlées sur parchemin (contraste et daltonisme), dans un ordre fixe : une par place à table. */
export const SERIES = ['#b3261e', '#00618a', '#7f6a00', '#5a3fb5', '#d0457f', '#0b7a5c', '#c4500a', '#1f5fae']

function ticks(min: number, max: number): number[] {
  const step = [10, 20, 50, 100, 200, 500, 1000].find((s) => (max - min) / s <= 5) ?? 2000
  const out = []
  for (let v = Math.floor(min / step) * step; v < max + step; v += step) out.push(v)
  return out
}

/** Courbe des scores, depuis 0. L'avatar au bout de la ligne double la couleur. */
export function ScoreLines({ series, names }: { series: { player: Player; values: number[]; color: string }[]; names: (i: number) => string }) {
  const n = series[0].values.length
  const [at, setAt] = useState(n - 1)
  const i = Math.min(at, n - 1)
  const W = 340, H = 210, L = 34, R = 30, T = 12, B = 22
  const all = series.flatMap((s) => s.values)
  const ys = ticks(Math.min(0, ...all), Math.max(10, ...all))
  const lo = ys[0], hi = ys[ys.length - 1]
  const x = (k: number) => L + (k / Math.max(1, n - 1)) * (W - L - R)
  const y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - B)

  // Écarte les avatars qui se chevaucheraient au bout des lignes.
  const ends = series.map((s, k) => ({ k, y: y(s.values[n - 1]) })).sort((a, b) => a.y - b.y)
  const gap = Math.min(16, (H - 14) / Math.max(1, ends.length - 1))
  for (let k = 1; k < ends.length; k++) ends[k].y = Math.max(ends[k].y, ends[k - 1].y + gap)
  const over = ends[ends.length - 1].y - (H - 6)
  if (over > 0) {
    ends[ends.length - 1].y -= over
    for (let k = ends.length - 2; k >= 0; k--) ends[k].y = Math.min(ends[k].y, ends[k + 1].y - gap)
  }

  const pick = (e: PointerEvent) => {
    const box = (e.currentTarget as SVGElement).getBoundingClientRect()
    const px = ((e.clientX - box.left) / box.width) * W
    setAt(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))))
  }
  const rows = [...series].sort((a, b) => b.values[i] - a.values[i])
  return (
    <figure class="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Évolution des scores" onPointerDown={pick} onPointerMove={pick}>
        {ys.map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} class={v === 0 ? 'zero' : 'grid'} />
            <text x={L - 6} y={y(v) + 4} text-anchor="end">{num(v)}</text>
          </g>
        ))}
        {series[0].values.map((_, k) => <text key={k} x={x(k)} y={H - 5} text-anchor="middle">{k}</text>)}
        <line x1={x(i)} x2={x(i)} y1={T} y2={H - B} class="cross" />
        {series.map((s) => (
          <g key={s.player.id}>
            <polyline points={s.values.map((v, k) => `${x(k)},${y(v)}`).join(' ')} stroke={s.color} fill="none" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
            <circle cx={x(i)} cy={y(s.values[i])} r="4" fill={s.color} stroke="var(--parchment)" stroke-width="2" />
          </g>
        ))}
        {ends.map((e) => <text key={e.k} x={W - R + 8} y={e.y + 5} class="end">{series[e.k].player.avatar}</text>)}
      </svg>
      <figcaption>
        <strong>{names(i)}</strong>
        <ul class="legend">
          {rows.map((s) => (
            <li key={s.player.id}><i style={{ background: s.color }} />{s.player.avatar} {s.player.name} <b>{num(s.values[i])}</b></li>
          ))}
        </ul>
        {n > 1 && <small>Touchez la courbe pour voir une autre manche.</small>}
      </figcaption>
    </figure>
  )
}

/** Barres horizontales ; en mode `points`, elles partent de zéro vers la gauche ou la droite. */
export function Bars({ rows, show, points }: {
  rows: { label: string; value: number; note?: string }[]; show: (n: number) => string; points?: boolean
}) {
  const max = Math.max(0, ...rows.map((r) => r.value)), min = Math.min(0, ...rows.map((r) => r.value))
  const span = max - min || 1
  const zero = (-min / span) * 100
  return (
    <ul class="bars">
      {rows.map((r, k) => (
        <li key={k}>
          <span class="bar-label">{r.label}</span>
          <span class="track">
            <i
              class={`${points ? (r.value < 0 ? 'lose' : 'win') : ''} ${r.value < 0 ? 'neg' : ''}`}
              style={{ width: `${(Math.abs(r.value) / span) * 100}%`, left: `${r.value < 0 ? zero - (-r.value / span) * 100 : zero}%` }}
            />
          </span>
          <b>{show(r.value)}</b>
          {r.note && <small>{r.note}</small>}
        </li>
      ))}
    </ul>
  )
}

export function Columns({ rows }: { rows: { label: string; count: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.count))
  return (
    <ul class="columns">
      {rows.map((r, k) => (
        <li key={k}><b>{r.count || ''}</b><i style={{ height: `${(r.count / max) * 80}px` }} /><span>{r.label}</span></li>
      ))}
    </ul>
  )
}

