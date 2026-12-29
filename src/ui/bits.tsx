import type { ComponentChildren } from 'preact'
import { useEffect, useRef } from 'preact/hooks'

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
export const num = (n: number, digits = 0) => n.toLocaleString('fr-FR', { maximumFractionDigits: digits }).replace('-', '−')
export const pct = (n: number | null) => (n === null ? '–' : `${Math.round(n * 100)} %`)
export const many = (n: number, one: string, more = one + 's') => `${n} ${Math.abs(n) >= 2 ? more : one}`
export const day = (t: number) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
export const list = (names: string[]) => new Intl.ListFormat('fr').format(names)

/** Toujours sur parchemin : le vert et le rouge sont illisibles sur le bois. */
export const Points = ({ n }: { n: number }) => (
  <span class={`points ${n > 0 ? 'win' : n < 0 ? 'lose' : ''}`}>{signed(n)}</span>
)

export function Stepper(p: { label: string; value: number; min?: number; max: number; onChange: (v: number) => void; disabled?: boolean; show?: string }) {
  const min = p.min ?? 0
  return (
    <div class="stepper" role="group" aria-label={p.label}>
      <button type="button" aria-label={`${p.label} : moins`} disabled={p.disabled || p.value <= min} onClick={() => p.onChange(p.value - 1)}>−</button>
      <output>{p.show ?? p.value}</output>
      <button type="button" aria-label={`${p.label} : plus`} disabled={p.disabled || p.value >= p.max} onClick={() => p.onChange(p.value + 1)}>+</button>
    </div>
  )
}

export function Choice<T extends string | number>(p: {
  label: string; value: T; options: { v: T; text: string; off?: boolean }[]; onChange: (v: T) => void
}) {
  return (
    <div class="choice" role="group" aria-label={p.label}>
      {p.options.map((o) => (
        <button key={o.v} type="button" aria-pressed={o.v === p.value} disabled={o.off} onClick={() => p.onChange(o.v)}>{o.text}</button>
      ))}
    </div>
  )
}

export function Toggle(p: { label: ComponentChildren; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label class={`toggle ${p.disabled ? 'off' : ''}`}>
      <span>{p.label}</span>
      <input type="checkbox" role="switch" checked={p.checked} disabled={p.disabled} onChange={(e) => p.onChange(e.currentTarget.checked)} />
    </label>
  )
}

/** Panneau montant depuis le bas. */
export function Sheet(p: { title: string; onClose: () => void; children: ComponentChildren; footer?: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    document.documentElement.classList.add('locked')
    return () => {
      d.close()
      if (!document.querySelector('dialog[open]')) document.documentElement.classList.remove('locked')
    }
  }, [])
  return (
    <dialog
      ref={ref} class="sheet" aria-label={p.title}
      onCancel={(e) => { e.preventDefault(); p.onClose() }}
      onClick={(e) => { if (e.target === ref.current) p.onClose() }}
    >
      <div class="sheet-in">
        <header>
          <h2 tabIndex={-1} autofocus>{p.title}</h2>
          <button type="button" class="round" aria-label="Fermer" onClick={p.onClose}>✕</button>
        </header>
        <div class="sheet-body">{p.children}</div>
        {p.footer && <footer>{p.footer}</footer>}
      </div>
    </dialog>
  )
}

export const Confirm = (p: { title: string; text: string; yes: string; onYes: () => void; onClose: () => void }) => (
  <Sheet title={p.title} onClose={p.onClose} footer={
    <>
      <button type="button" class="main" onClick={() => { p.onClose(); p.onYes() }}>{p.yes}</button>
      <button type="button" class="ghost" onClick={p.onClose}>Garder</button>
    </>
  }>
    <p class="card">{p.text}</p>
  </Sheet>
)
