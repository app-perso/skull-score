import { describe, expect, it } from 'vitest'
import type { Bonus, Game, Player, Round } from '../src/core/types'
import { basePoints, noBonus, scoreOf } from '../src/core/score'
import {
  cardsFor, cumulative, dealerOf, finishNow, isShort, newGame, replaceRound, setBid, setBonus, setTricks,
  standings, starterOf, validateRound,
} from '../src/core/game'
import { trophies } from '../src/core/trophies'
import { filterGames, overview, playerStats } from '../src/core/stats'
import { mergeGames, parseBackup } from '../src/core/backup'

const crew = (n: number): Player[] =>
  ['Ana', 'Bob', 'Cléo', 'Dino', 'Eva', 'Fred', 'Gus', 'Hugo'].slice(0, n).map((name, i) => ({ id: `p${i}`, name, avatar: '⚓' }))

type Line = [number, number][]
function play(g: Game, line: Line, bonus: Record<number, Partial<Bonus>> = {}): Game {
  let r = g.current!
  line.forEach(([b], i) => { r = setBid(r, i, b) })
  line.forEach(([, t], i) => { r = setTricks(r, i, t) })
  for (const [i, b] of Object.entries(bonus)) r = setBonus(r, Number(i), b)
  return validateRound({ ...g, current: r }, 2000)
}

const RECETTE: Line[] = [
  [[1, 1], [1, 3], [1, 1], [1, 1]],
  [[1, 2], [0, 0], [2, 3], [7, 2]],
  [[2, 2], [2, 2], [3, 2], [1, 2]],
  [[2, 2], [4, 2], [2, 3], [1, 2]],
  [[3, 3], [5, 4], [3, 3], [1, 0]],
]
const recette = () => RECETTE.reduce((g, l) => play(g, l), newGame('r', 1000, crew(4), 'seconde', true))

describe('recette (Seconde moitié)', () => {
  const g = recette()
  it('donne les points attendus manche par manche', () => {
    expect(g.rounds.map((r) => [0, 1, 2, 3].map((i) => scoreOf(r, i).total))).toEqual([
      [20, -20, 20, 20], [-10, 70, -10, -50], [40, 40, -10, -10], [40, -20, -10, -10], [60, -10, 60, -10],
    ])
  })
  it('donne les totaux et réussites attendus', () => {
    const s = standings(g)
    expect(s.map((x) => x.total)).toEqual([150, 60, 50, -60])
    expect(s.map((x) => x.rate)).toEqual([0.8, 0.4, 0.4, 0.2])
    expect(cumulative(g, 0)).toEqual([0, 20, 10, 50, 90, 150])
  })
  it('se termine après la 5e manche, non écourtée', () => {
    expect(g.finishedAt).toBe(2000)
    expect(g.current).toBeNull()
    expect(isShort(g)).toBe(false)
  })
  it('fait tourner le donneur', () => {
    expect([0, 1, 4].map((r) => [dealerOf(g, r), starterOf(g, r)])).toEqual([[0, 1], [1, 2], [0, 1]])
  })
})

describe('score', () => {
  const round = (bid: number, tricks: number, b: Partial<Bonus>, cards = 5): Round => ({
    cards, bids: [bid], tricks: [tricks], bonus: [{ ...noBonus(), ...b }],
  })
  it('compte les paris', () => {
    expect(basePoints(3, 3, 8)).toBe(60)
    expect(basePoints(3, 5, 8)).toBe(-20)
    expect(basePoints(0, 0, 8)).toBe(80)
    expect(basePoints(0, 3, 8)).toBe(-80)
  })
  it('additionne tous les bonus si le pari est réussi', () => {
    const b = { colors: 3, black: true, mermaids: 2, pirates: 1, king: true }
    expect(scoreOf(round(2, 2, b), 0).total).toBe(40 + 30 + 20 + 40 + 30 + 40)
    const miss = scoreOf(round(2, 1, b), 0)
    expect([miss.total, miss.bonus, miss.bonusEntered]).toEqual([-10, 0, 160])
  })
  it('ajoute ou retire la mise de Rascal', () => {
    expect(scoreOf(round(1, 1, { rascal: 20 }), 0).total).toBe(40)
    expect(scoreOf(round(2, 1, { rascal: 20 }), 0).total).toBe(-30)
  })
  it('applique Harry avant tout le reste', () => {
    const s = scoreOf(round(1, 2, { harry: 1, black: true, rascal: 10 }), 0)
    expect([s.bid, s.success, s.total]).toEqual([2, true, 40 + 20 + 10])
    expect(scoreOf(round(1, 1, { harry: -1 }), 0).total).toBe(-50)
  })
  it('borne le pari changé par Harry', () => {
    expect(scoreOf(round(5, 5, { harry: 1 }), 0).bid).toBe(5)
    expect(scoreOf(round(0, 1, { harry: -1 }), 0).bid).toBe(0)
  })
})

describe('saisie', () => {
  const g = newGame('x', 0, crew(3), 'seconde', true)
  it('limite les cartes à 70 / joueurs', () => {
    expect(cardsFor('classique', 8)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 8, 8])
    expect(cardsFor('seconde', 7)).toEqual([6, 7, 8, 9, 10])
    expect(cardsFor('impaires', 8)).toEqual([1, 3, 5, 7, 8])
  })
  it('bloque les plis au nombre de cartes', () => {
    const r = setTricks(setTricks(g.current!, 0, 4), 1, 5)
    expect(r.tricks).toEqual([4, 2, 0])
  })
  it('refuse de valider une manche incomplète', () => {
    expect(validateRound(g, 1)).toBe(g)
  })
  it('partage les limites de bonus entre les joueurs', () => {
    let r = setTricks(setTricks(g.current!, 0, 3), 1, 3)
    r = setBonus(r, 0, { colors: 2, rascal: 10 })
    expect(setBonus(r, 1, { colors: 2 })).toBe(r)
    expect(setBonus(r, 1, { rascal: 20 })).toBe(r)
    expect(setBonus(r, 0, { rascal: 20 }).bonus[0].rascal).toBe(20)
    expect(setBonus(r, 1, { colors: 1 }).bonus[1].colors).toBe(1)
    expect(setBonus(r, 2, { black: true })).toBe(r) // 0 pli
    expect(setTricks(r, 0, 0).bonus[0]).toEqual(noBonus())
  })
  it('termine plus tôt et corrige une manche passée', () => {
    expect(finishNow(g, 5)).toBe(g)
    const one = play(g, [[2, 2], [2, 2], [2, 2]])
    const end = finishNow(one, 5)
    expect(isShort(end)).toBe(true)
    const fixed = replaceRound(end, 0, setBid(end.rounds[0], 0, 0))
    expect(standings(fixed).find((s) => s.index === 0)!.total).toBe(-60)
  })
})

describe('égalités et trophées', () => {
  it('partage le rang : 1, 1, 3', () => {
    const g = play(newGame('e', 0, crew(3), 'seconde', true), [[2, 2], [2, 2], [1, 2]])
    expect(standings(g).map((s) => s.rank)).toEqual([1, 1, 3])
    expect(playerStats([g]).map((p) => p.wins)).toEqual([1, 1, 0])
    const cap = trophies(g).find((t) => t.id === 'victoire')!
    expect(cap.winners.length).toBe(2)
    expect(trophies(g).some((t) => t.id === 'zero')).toBe(false)
  })
  it('remet les trophées de la recette', () => {
    const t = Object.fromEntries(trophies(recette()).map((x) => [x.id, x.winners.map((w) => w.name).join()]))
    expect(t).toEqual({ victoire: 'Ana', precision: 'Ana', zero: 'Bob', manche: 'Bob', regulier: 'Ana', risque: 'Bob' })
  })
  it('départage au score final', () => {
    // Même pari moyen pour Ana et Bob, Ana a le meilleur score.
    const g = play(newGame('d', 0, crew(3), 'seconde', true), [[3, 3], [3, 2], [0, 1]])
    expect(trophies(g).find((x) => x.id === 'risque')!.winners.map((w) => w.name)).toEqual(['Ana'])
  })
})

describe('stats, filtres et sauvegarde', () => {
  const g = recette()
  it('résume les parties', () => {
    const o = overview([g], 1000)
    expect([o.games, o.best!.total, o.avgPlayers, o.avgScore]).toEqual([1, 150, 4, 50])
    expect(o.successRate).toBeCloseTo(9 / 20)
    const dino = playerStats([g]).find((p) => p.player.name === 'Dino')!
    expect(dino.gaps).toEqual([0.2, 0.6, 0.2])
    expect(dino.avgGap).toBeCloseTo((0 + 5 + 1 + 1 + 1) / 5)
  })
  it('filtre par joueur, format et période', () => {
    const now = 1000 + 40 * 864e5
    expect(filterGames([g], { player: 'p7', format: null, period: 'tout' }, now)).toEqual([])
    expect(filterGames([g], { player: 'p1', format: 'seconde', period: 'tout' }, now)).toEqual([g])
    expect(filterGames([g], { player: null, format: null, period: '30j' }, now)).toEqual([])
  })
  it('relit une sauvegarde et refuse un fichier abîmé', () => {
    const b = { app: 'skull', version: 1, exportedAt: 0, players: crew(4), games: [g, newGame('n', 0, crew(3), 'impaires', false)] }
    expect(parseBackup(JSON.stringify(b)).games).toEqual(b.games)
    expect(() => parseBackup('{}')).toThrow()
    expect(() => parseBackup('pas du json')).toThrow()
    const bad = structuredClone(b)
    bad.games[0].rounds[0].tricks[0] = 6
    expect(() => parseBackup(JSON.stringify(bad))).toThrow(/abîmée/)
  })
  it('fusionne en gardant la version la plus récente', () => {
    const newer = { ...g, updatedAt: g.updatedAt + 1 }
    expect(mergeGames([g], [newer])).toEqual([newer])
    expect(mergeGames([newer], [g])).toEqual([newer])
  })
})
