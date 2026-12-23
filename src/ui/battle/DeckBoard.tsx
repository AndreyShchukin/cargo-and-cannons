import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { CAPTAIN_SHOT, DECK_COLS, DECK_ROWS, MUSKET, OUR_COLS, type Rank, type Role } from '../../data/deckBattle.ts'
import {
  canDeploy,
  canWithdraw,
  captainReady,
  captainShot,
  command,
  current,
  deploy,
  deployLimit,
  fighterAt,
  foeTurn,
  menLeft,
  movesOf,
  reachable,
  shotTargets,
  strikeTargets,
  suggestedDeployment,
  withdraw,
  type DeckBattle,
  type Fighter,
  type Prop,
  type Square,
} from '../../engine/deckBattle.ts'
import { playBlades, playFirelocks } from '../../audio/battleSounds.ts'
import { playSound } from '../../audio/sounds.ts'
import { PARCHMENT_CARD } from '../theme.ts'
import type { DeckFloat, DeckView } from './deckView.ts'

type DeckBoardProps = {
  deck: DeckBattle
  foeName: string
  /** Hands the deck battle to a change and takes the result back into the sea battle; returns the deck after it. */
  onDeck: (change: (deck: DeckBattle) => DeckBattle) => DeckBattle | undefined
  /**
   * The fight drawn in 3D on the decks themselves: the board then draws no
   * squares of its own, hands its marks to the scene and takes taps on the
   * decks through `listen`.
   */
  decks?:
    | {
        show: (view: DeckView | undefined) => void
        /** Where taps on the decks are sent: the board's handler, or none once it closes. */
        listen: (tap: ((at: Square) => void) | undefined) => void
      }
    | undefined
}

/** A pause after each foe's move, so the eye can follow who did what. */
const FOE_MOVE_MS = 650
/** How long a number over a wounded man stays up. */
const FLOAT_MS = 1100

/** What the next tap on a foe does: a man's sabre or pistol, or the captain's own shot. */
type Weapon = 'sabre' | 'pistol' | 'captain'

type Floater = DeckFloat

const same = (a: Square, b: Square): boolean => a.col === b.col && a.row === b.row

/**
 * The fight for the decks drawn flat over the sea, square by square: our deck
 * on the left (on a phone held upright, at the bottom), theirs beyond the rail.
 * First the captain sets out his men, then each man in turn walks, cuts or
 * fires his one pistol shot, while the foe's men answer one by one.
 */
export const DeckBoard = ({ deck, foeName, onDeck, decks }: DeckBoardProps) => {
  const areaRef = useRef<HTMLDivElement>(null)
  const [area, setArea] = useState({ width: 0, height: 0 })
  const [placed, setPlaced] = useState<Square[]>(() => suggestedDeployment(deck))
  const [picked, setPicked] = useState<{ man: number; weapon: Weapon } | undefined>(undefined)
  const [floaters, setFloaters] = useState<Floater[]>([])
  const floatKey = useRef(0)

  useLayoutEffect(() => {
    const element = areaRef.current
    if (!element) return
    const measure = () => setArea({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const man = current(deck)
  const ours = man?.side === 'us'
  const manId = man?.id

  /** What just happened, heard and shown over the men it happened to. */
  const show = useCallback((before: DeckBattle, after: DeckBattle) => {
    const fresh = eventFloaters(before, after, () => floatKey.current++)
    if (fresh.length === 0) return
    setFloaters((now) => [...now, ...fresh])
    const keys = new Set(fresh.map((f) => f.key))
    window.setTimeout(() => setFloaters((now) => now.filter((f) => !keys.has(f.key))), FLOAT_MS)
  }, [])

  const play = useCallback(
    (before: DeckBattle, change: (deck: DeckBattle) => DeckBattle) => {
      const after = onDeck(change)
      if (after) show(before, after)
    },
    [onDeck, show],
  )

  // The foe's men take their turns one at a time, a beat apart.
  useEffect(() => {
    if (deck.phase !== 'fight' || !man || man.side !== 'them') return
    const timer = window.setTimeout(() => play(deck, foeTurn), FOE_MOVE_MS)
    return () => window.clearTimeout(timer)
  }, [deck, man, play])

  // Sabre in hand, unless the only foes this man can touch are out of reach of steel.
  const weapon: Weapon =
    picked && picked.man === manId
      ? picked.weapon
      : ours && man && strikeTargets(deck, man).length === 0 && shotTargets(deck, man).length > 0
        ? 'pistol'
        : 'sabre'
  const setWeapon = (next: Weapon) => manId !== undefined && setPicked({ man: manId, weapon: next })

  // A phone held upright turns the board: our deck at the bottom, theirs at the top.
  const upright = area.height > area.width
  const across = upright ? DECK_ROWS : DECK_COLS
  const down = upright ? DECK_COLS : DECK_ROWS
  const cell = Math.max(0, Math.floor(Math.min(area.width / across, area.height / down)))
  const spot = (at: Square) =>
    upright ? { x: at.row * cell, y: (DECK_COLS - 1 - at.col) * cell } : { x: at.col * cell, y: at.row * cell }

  const deploying = deck.phase === 'deploy'
  const limit = deployLimit(deck)
  const nextBand = deck.ourBands[placed.length]
  const status = deploying
    ? `Загонів: ${placed.length} з ${limit}${nextBand ? ` · далі ${bandName(nextBand.role, nextBand.rank)} ×${nextBand.men}` : ''}`
    : ours && man
      ? manLine(man)
      : deck.phase === 'fight'
        ? 'Хід ворога…'
        : ''
  const steps = ours && man ? reachable(deck, man) : []
  const cuts = ours && man && weapon === 'sabre' ? strikeTargets(deck, man) : []
  const captainCan = captainReady(deck)
  const aimed = weapon === 'captain' && !captainCan ? 'sabre' : weapon
  const shots =
    ours && man && aimed === 'pistol'
      ? shotTargets(deck, man)
      : aimed === 'captain'
        ? deck.fighters.filter((f) => f.side === 'them').map((target) => ({ target, chance: Math.min(0.95, CAPTAIN_SHOT.hit + deck.perks.aim) }))
        : []
  const canShoot = ours && man ? shotTargets(deck, man).length > 0 : false

  const tap = (at: Square) => {
    if (deploying) {
      const index = placed.findIndex((sq) => same(sq, at))
      if (index >= 0) setPlaced(placed.filter((_, i) => i !== index))
      else if (placed.length < limit && canDeploy(deck, at)) setPlaced([...placed, at])
      return
    }
    if (!ours || !man) return
    const foe = fighterAt(deck, at)
    if (foe && foe.side === 'them') {
      const cut = cuts.find((t) => t.target.id === foe.id)
      // A running foe in reach is taken alive: a prisoner signs on with us after the battle.
      if (cut && foe.fleeing) play(deck, (d) => command(d, { kind: 'capture', target: foe.id, from: cut.from }))
      else if (cut) play(deck, (d) => command(d, { kind: 'strike', target: foe.id, from: cut.from }))
      else if (aimed === 'captain') {
        play(deck, (d) => captainShot(d, foe.id))
        setWeapon('sabre')
      } else if (shots.some((t) => t.target.id === foe.id)) play(deck, (d) => command(d, { kind: 'shoot', target: foe.id }))
      return
    }
    if (steps.some((sq) => same(sq, at))) play(deck, (d) => command(d, { kind: 'move', to: at }))
  }

  // In 3D the marks go onto the decks and taps on the decks come back here.
  const view: DeckView = {
    placed: deploying ? placed : [],
    free: deploying && placed.length < limit ? ownFree(deck, placed) : [],
    steps,
    cuts: cuts.filter((t) => !t.target.fleeing).map((t) => t.target.at),
    captures: cuts.filter((t) => t.target.fleeing).map((t) => t.target.at),
    shots: shots.map((t) => ({ at: t.target.at, chance: t.chance })),
    active: ours ? manId : undefined,
    activeAt: ours ? man?.at : undefined,
    floats: floaters,
  }
  const tapLatest = useRef(tap)
  useEffect(() => {
    tapLatest.current = tap
  })
  const showMarks = decks?.show
  const listen = decks?.listen
  const viewKey = JSON.stringify(view)
  useEffect(() => {
    if (!showMarks) return
    showMarks(JSON.parse(viewKey) as DeckView)
  }, [showMarks, viewKey])
  useEffect(() => {
    if (!listen) return
    listen((at) => tapLatest.current(at))
    return () => {
      listen(undefined)
      showMarks?.(undefined)
    }
  }, [listen, showMarks])

  const squares: Square[] = []
  for (let col = 0; col < DECK_COLS; col++) for (let row = 0; row < DECK_ROWS; row++) squares.push({ col, row })
  const ourMen = menLeft(deck, 'us')
  const theirMen = menLeft(deck, 'them')
  const shown: Fighter[] = deploying
    ? [
        ...deck.fighters,
        ...placed.map(
          (at, i): Fighter => ({
            id: -1 - i,
            side: 'us',
            at,
            hp: 1,
            maxHp: 1,
            strength: 0,
            agility: 0,
            role: deck.ourBands[i]?.role ?? 'sailor',
            men: deck.ourBands[i]?.men ?? 1,
            mustered: deck.ourBands[i]?.men ?? 1,
            rank: deck.ourBands[i]?.rank ?? 'novice',
            kills: 0,
            loaded: true,
            guarding: false,
            retaliated: false,
          }),
        ),
      ]
    : deck.fighters

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-40 flex flex-col items-center gap-2 p-2 ${decks ? '' : 'pointer-events-auto bg-stone-950/70'} [@media(max-height:520px)_and_(orientation:landscape)]:flex-row [@media(max-height:520px)_and_(orientation:landscape)]:items-stretch [@media(max-height:520px)_and_(orientation:landscape)]:px-[max(0.5rem,env(safe-area-inset-left))] pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] font-serif`}
      role="dialog"
      aria-modal="true"
      aria-label="Бій на палубах"
    >
      <header
        className={`${PARCHMENT_CARD} pointer-events-auto flex w-full max-w-3xl flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-3 py-1.5 font-sans text-sm [@media(max-height:520px)_and_(orientation:landscape)]:w-44 [@media(max-height:520px)_and_(orientation:landscape)]:shrink-0 [@media(max-height:520px)_and_(orientation:landscape)]:flex-nowrap [@media(max-height:520px)_and_(orientation:landscape)]:flex-col [@media(max-height:520px)_and_(orientation:landscape)]:items-stretch [@media(max-height:520px)_and_(orientation:landscape)]:justify-center [@media(max-height:520px)_and_(orientation:landscape)]:gap-3`}
      >
        <MenCount label="Наші" men={ourMen} bands={deploying ? deck.ourBands.length : deck.fighters.filter((f) => f.side === 'us').length} side="us" />
        <h2 className="shrink-0 text-center font-serif [@media(max-height:520px)_and_(orientation:landscape)]:shrink max-sm:order-first max-sm:basis-full [@media(max-height:520px)_and_(orientation:landscape)]:order-first text-base font-bold text-stone-900">
          {deploying ? 'Розстановка' : deck.by === 'us' ? 'Абордаж!' : 'Вони на нашій палубі!'}
          {!deploying && <span className="ml-2 font-sans text-xs font-normal text-stone-600">раунд {deck.round}</span>}
        </h2>
        <MenCount label={capitalized(foeName)} men={theirMen} bands={deck.fighters.filter((f) => f.side === 'them').length} side="them" />
        {deck.prisoners > 0 && (
          <span className="shrink-0 font-sans text-xs text-stone-700" title="Полонені після бою стануть до нашої команди">
            ⛓ {deck.prisoners}
          </span>
        )}
        {/* Short landscape: the side column is too narrow, so the turn line sits here. */}
        <p className="hidden border-t border-stone-400/60 pt-2 text-center text-xs leading-snug text-stone-700 [@media(max-height:520px)_and_(orientation:landscape)]:block">{status}</p>
      </header>

      <div ref={areaRef} className="relative flex min-h-0 w-full flex-1 items-center justify-center">
        {cell > 0 && !decks && (
          <div
            className="pointer-events-auto relative overflow-hidden rounded-sm shadow-2xl shadow-black/50 ring-2 ring-[#3b2a18]"
            style={{ width: cell * across, height: cell * down }}
          >
            {squares.map((at) => {
              const { x, y } = spot(at)
              const prop = deck.props.find((p) => same(p.at, at))
              const step = steps.some((sq) => same(sq, at))
              const free = deploying && canDeploy(deck, at) && placed.length < limit && !placed.some((sq) => same(sq, at))
              return (
                <button
                  key={`${at.col},${at.row}`}
                  type="button"
                  onClick={() => tap(at)}
                  aria-label={squareLabel(at, prop)}
                  className={`absolute border border-black/10 ${at.col < OUR_COLS ? 'bg-[#b8905f]' : 'bg-[#9d744b]'} ${
                    (at.col + at.row) % 2 === 0 ? 'brightness-[1.04]' : ''
                  }`}
                  style={{ left: x, top: y, width: cell, height: cell }}
                >
                  <span className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0,transparent_30%,rgba(60,40,20,0.12)_31%,transparent_33%)]" />
                  {(step || free) && <span className="pointer-events-none absolute inset-[12%] rounded-sm bg-amber-200/45 ring-1 ring-amber-100/70" />}
                  {prop && <PropMark kind={prop.kind} />}
                </button>
              )
            })}
            {/* The two rails side by side, with the grapnel lines across. */}
            <div
              className="pointer-events-none absolute bg-[#3b2a18]"
              style={
                upright
                  ? { left: 0, width: cell * across, top: (DECK_COLS - OUR_COLS) * cell - 2, height: 4 }
                  : { top: 0, height: cell * down, left: OUR_COLS * cell - 2, width: 4 }
              }
            />
            {shown.map((f) => {
              const { x, y } = spot(f.at)
              const cut = cuts.find((t) => t.target.id === f.id)
              const shot = shots.find((t) => t.target.id === f.id)
              return (
                <div
                  key={f.id}
                  className="pointer-events-none absolute transition-[left,top] duration-300 ease-out"
                  style={{ left: x, top: y, width: cell, height: cell }}
                >
                  <Token fighter={f} cell={cell} active={f.id === manId} target={cut !== undefined || shot !== undefined} placing={deploying && f.side === 'us'} />
                  {shot && (
                    <span className="absolute inset-x-0 -top-0.5 text-center font-sans text-[11px] font-bold text-amber-50 [text-shadow:0_1px_2px_#000]">
                      {Math.round(shot.chance * 100)}%
                    </span>
                  )}
                </div>
              )
            })}
            {floaters.map((f) => {
              const { x, y } = spot(f.at)
              return (
                <span
                  key={f.key}
                  className={`deck-float pointer-events-none absolute whitespace-nowrap text-center font-sans font-bold [text-shadow:0_1px_2px_#000] ${f.crit ? 'text-[#ffb347]' : FLOAT_TONE[f.tone]}`}
                  style={{ left: x - cell * 0.5, top: y - cell * 0.25, width: cell * 2, fontSize: Math.max(11, cell * (f.crit ? 0.42 : 0.3)) }}
                >
                  {f.text}
                </span>
              )
            })}
          </div>
        )}
      </div>

      <footer className="pointer-events-auto flex w-full max-w-3xl flex-col items-center gap-2 [@media(max-height:520px)_and_(orientation:landscape)]:w-28 [@media(max-height:520px)_and_(orientation:landscape)]:shrink-0 [@media(max-height:520px)_and_(orientation:landscape)]:justify-center">
        <p
          className={`${PARCHMENT_CARD} max-w-full truncate rounded-full px-3 py-1 text-center font-sans text-sm text-stone-700 [@media(max-height:520px)_and_(orientation:landscape)]:hidden`}
          role="status"
          title={ours && man ? ROLE_NAMES[man.role].note : undefined}
        >
          {status}
        </p>
        <div className="flex items-center justify-center gap-3 [@media(max-height:520px)_and_(orientation:landscape)]:flex-col">
          {deploying ? (
            <>
              <IconButton label="Розставити як було" onClick={() => setPlaced(suggestedDeployment(deck))}>
                <ResetIcon />
              </IconButton>
              <IconButton
                label="До бою!"
                seal
                disabled={placed.length === 0}
                onClick={() => play(deck, (d) => deploy(d, placed))}
              >
                <SwordsIcon />
              </IconButton>
            </>
          ) : (
            <>
              <IconButton label="Шабля" chosen={weapon === 'sabre'} disabled={!ours} onClick={() => setWeapon('sabre')}>
                <SabreIcon />
              </IconButton>
              <IconButton
                label={man?.role === 'musketeer' ? 'Постріл з мушкета' : 'Постріл з пістоля'}
                chosen={weapon === 'pistol'}
                disabled={!ours || !canShoot}
                onClick={() => setWeapon('pistol')}
              >
                <PistolIcon />
              </IconButton>
              <IconButton
                label={captainCan ? 'Постріл капітана' : `Капітан заряджає пістолі: ${deck.captainIn} р.`}
                chosen={aimed === 'captain'}
                disabled={!captainCan}
                onClick={() => setWeapon(aimed === 'captain' ? 'sabre' : 'captain')}
                badge={captainCan ? undefined : deck.captainIn}
              >
                <CaptainIcon />
              </IconButton>
              <IconButton label="Захист" disabled={!ours} onClick={() => play(deck, (d) => command(d, { kind: 'guard' }))}>
                <ShieldIcon />
              </IconButton>
              {deck.by === 'us' && (
                <IconButton label="Відступ: перерубати канати" disabled={!ours || !canWithdraw(deck)} onClick={() => play(deck, withdraw)}>
                  <BackIcon />
                </IconButton>
              )}
            </>
          )}
        </div>
      </footer>
    </div>
  )
}

/** Sounds for what happened in a move, and the numbers to float over the men it happened to. */
const eventFloaters = (before: DeckBattle, after: DeckBattle, nextKey: () => number): Floater[] => {
  const where = (id: number): Square | undefined =>
    (after.fighters.find((f) => f.id === id) ?? before.fighters.find((f) => f.id === id))?.at
  const out: Floater[] = []
  let delay = 0
  const add = (at: Square | undefined, text: string, tone: Floater['tone'], crit = false) => {
    if (at) out.push({ key: nextKey(), at, text: crit ? `Крит! ${text}` : text, tone, crit })
  }
  for (const event of after.events) {
    if (event.kind === 'strike') {
      playBlades(event.back ? 0.6 : 1, event.crit)
      add(where(event.target), `−${event.damage}`, 'hurt', event.crit)
    } else if (event.kind === 'captain') {
      playFirelocks('pistol', 1)
      add(where(event.target), event.hit ? `−${event.damage}` : 'мимо', event.hit ? 'hurt' : 'miss', event.crit)
    } else if (event.kind === 'shoot') {
      const shooter = before.fighters.find((f) => f.id === event.id)
      playFirelocks(shooter?.role === 'musketeer' ? 'musket' : 'pistol', shooter?.men ?? 1)
      add(where(event.target), event.hit ? `−${event.damage}` : 'мимо', event.hit ? 'hurt' : 'miss', event.crit)
    } else if (event.kind === 'fall') {
      playSound({ sound: 'fall', volume: 0.8, delay: 0.25 + delay })
      delay += 0.12
      add(event.at, '✝', 'fall')
    } else if (event.kind === 'losses') {
      // Men cut down go onto the blow's number: "−24 ✝3".
      const last = out.findLast((f) => same(f.at, event.at))
      if (last) last.text = `${last.text} ✝${event.men}`
      else add(event.at, `✝${event.men}`, 'hurt')
      playSound({ sound: 'fall', volume: 0.5, delay: 0.25 + delay })
    } else if (event.kind === 'promote') {
      playSound({ sound: 'roar', volume: 0.5 })
      add(event.at, event.rank === 'veteran' ? 'ветерани!' : 'бувалі!', 'guard')
    } else if (event.kind === 'panic') {
      add(where(event.id), 'тікає!', 'miss')
    } else if (event.kind === 'flee') {
      add(event.at, 'втік у трюм', 'miss')
    } else if (event.kind === 'capture') {
      playSound({ sound: 'roar', volume: 0.3 })
      add(event.at, 'у полон!', 'guard')
    } else if (event.kind === 'shove') {
      playSound({ sound: 'fall', volume: 0.5, delay: 0.2 })
      add(event.to, 'відкинуто', 'guard')
    } else if (event.kind === 'guard') {
      add(where(event.id), 'захист', 'guard')
    } else if (event.kind === 'heal') {
      add(where(event.id), event.men > 0 ? `лікар: +${event.men} у строю` : `+${event.amount} лікар`, 'heal')
    } else if (event.kind === 'reinforce') {
      playSound({ sound: 'roar', volume: 0.4 })
    } else if (event.kind === 'surrender') {
      playSound({ sound: 'cheer' })
    }
  }
  return out
}

/** Our deck's squares still free to set a man on. */
const ownFree = (deck: DeckBattle, placed: readonly Square[]): Square[] => {
  const out: Square[] = []
  for (let col = 0; col < OUR_COLS; col++)
    for (let row = 0; row < DECK_ROWS; row++) {
      const at = { col, row }
      if (canDeploy(deck, at) && !placed.some((sq) => same(sq, at))) out.push(at)
    }
  return out
}

const FLOAT_TONE: Record<Floater['tone'], string> = {
  hurt: 'text-[#ffd9b0]',
  miss: 'text-stone-100',
  fall: 'text-stone-100',
  guard: 'text-amber-100',
  heal: 'text-[#d5dfa8]',
}

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** What each role is called, and what is special about him, for the turn line and tips. */
const ROLE_NAMES: Record<Role, { name: string; note: string }> = {
  sailor: { name: 'Матрос', note: 'шабля й один постріл з пістоля' },
  boarder: { name: 'Абордажник', note: 'ходить на клітинку далі й б’є сильніше' },
  musketeer: { name: 'Мушкетер', note: 'мушкет б’є далеко й перезаряджається за 2 раунди, шаблею слабкий' },
  gunner: { name: 'Канонір', note: 'повільний і міцний, удар відкидає ворога на клітинку' },
}

const gunLine = (man: Fighter): string =>
  man.role === 'musketeer'
    ? man.loaded
      ? ' · мушкет'
      : ` · мушкет за ${man.reloadIn ?? MUSKET.reload} р.`
    : man.loaded
      ? ' · пістоль'
      : ''

const ROLE_PLURAL: Record<Role, string> = {
  sailor: 'матроси',
  boarder: 'абордажники',
  musketeer: 'мушкетери',
  gunner: 'каноніри',
}

/** A band's kind and rank in words: «матроси», «бувалі матроси», «матроси-ветерани». */
const bandName = (role: Role, rank: Rank): string =>
  rank === 'seasoned' ? `бувалі ${ROLE_PLURAL[role]}` : rank === 'veteran' ? `${ROLE_PLURAL[role]}-ветерани` : ROLE_PLURAL[role]

const manLine = (man: Fighter): string =>
  `Хід: ${bandName(man.role, man.rank)} ×${man.men} · ❤ ${man.hp}/${man.maxHp} · сила ${man.strength.toFixed(1)} · крок ${movesOf(man)}${gunLine(man)}`

const squareLabel = (at: Square, prop: Prop | undefined): string =>
  `${at.col < OUR_COLS ? 'Наша' : 'Їхня'} палуба, ${at.col + 1}:${at.row + 1}${prop ? `, ${PROP_NAMES[prop.kind]}` : ''}`

const PROP_NAMES: Record<Prop['kind'], string> = {
  mast: 'щогла',
  crate: 'скриня',
  barrel: 'бочка',
  sacks: 'мішки',
}

const MenCount = ({ label, men, bands, side }: { label: string; men: number; bands: number; side: 'us' | 'them' }) => (
  <span className={`flex min-w-0 items-center gap-1.5 ${side === 'them' ? 'flex-row-reverse text-right' : ''}`}>
    <span className={`h-3 w-3 shrink-0 rounded-full ${side === 'us' ? 'bg-[#46525a]' : 'bg-[#8a3b2a]'}`} />
    <span className="min-w-0 truncate">{label}</span>
    <span className="shrink-0 whitespace-nowrap">
      <b className="tabular-nums text-stone-900">{men}</b>
      <span className="text-stone-500 tabular-nums" title="Загонів на палубі">
        {' '}
        · {bands} заг.
      </span>
    </span>
  </span>
)

type TokenProps = { fighter: Fighter; cell: number; active: boolean; target: boolean; placing: boolean }

/** A man seen from above: his coat by side, a ring for the one whose turn it is, his health under him. */
const Token = ({ fighter, cell, active, target, placing }: TokenProps) => {
  const share = Math.max(0, fighter.hp / fighter.maxHp)
  const us = fighter.side === 'us'
  return (
    <span className="absolute inset-0 flex items-center justify-center">
      <span
        className={`relative flex items-center justify-center rounded-full border-2 shadow-md shadow-black/40 ${
          us ? 'border-[#1f272c] bg-[#46525a]' : 'border-[#4a1d12] bg-[#8a3b2a]'
        } ${active ? 'deck-active ring-4 ring-amber-300' : ''} ${target ? 'ring-4 ring-[#f0c27a]/80' : ''} ${
          placing ? 'opacity-90' : ''
        }`}
        style={{ width: cell * 0.7, height: cell * 0.7 }}
      >
        <svg viewBox="0 0 24 24" className="h-3/5 w-3/5" aria-hidden="true">
          <g fill={us ? '#d9d2c0' : '#f1dcc4'}>
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21 C5 14 19 14 20 21 Z" />
          </g>
          {us ? (
            <path d="M5.5 6 H18.5 L16 3.5 H8 Z" fill="#1d1a17" />
          ) : (
            <path d="M7.5 6.5 C8 2.5 16 2.5 16.5 6.5 Z" fill="#c9b48a" />
          )}
        </svg>
        {fighter.loaded && !placing && (
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border border-black/50 bg-amber-300" />
        )}
        {fighter.role !== 'sailor' && !placing && (
          <span
            className="absolute -bottom-0.5 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-black/50 bg-[#f4e9cc] font-sans text-[9px] font-bold leading-none text-stone-800"
            title={ROLE_NAMES[fighter.role].name}
          >
            {ROLE_NAMES[fighter.role].name.charAt(0)}
          </span>
        )}
        <span
          className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded-sm border border-black/50 bg-[#2a2420] px-1 font-sans text-[10px] font-bold leading-[13px] tabular-nums text-[#f4e9cc]"
          title={`${fighter.men} з ${fighter.mustered}`}
        >
          {fighter.men}
          {fighter.rank !== 'novice' && <span className="ml-0.5 text-[#e8c15a]">{fighter.rank === 'veteran' ? '»' : '›'}</span>}
        </span>
        {fighter.fleeing && (
          <span className="absolute -top-1.5 -left-1 text-[11px]" title="Тікає: можна взяти в полон" aria-hidden="true">
            🏳
          </span>
        )}
        {fighter.guarding && (
          <span className="absolute -bottom-1 -left-1 text-[10px]" aria-hidden="true">
            🛡
          </span>
        )}
      </span>
      {!placing && (
        <span
          className="absolute bottom-[4%] h-1 overflow-hidden rounded-full bg-black/50"
          style={{ width: cell * 0.66 }}
        >
          <span
            className={`block h-full ${share > 0.5 ? 'bg-[#a9b77a]' : share > 0.25 ? 'bg-[#d8b45a]' : 'bg-[#c4703f]'}`}
            style={{ width: `${share * 100}%` }}
          />
        </span>
      )}
    </span>
  )
}

/** Masts, crates, barrels and sacks on deck, seen from above. */
const PropMark = ({ kind }: { kind: Prop['kind'] }) => (
  <svg viewBox="0 0 10 10" className="pointer-events-none absolute inset-[8%]" aria-hidden="true">
    {kind === 'mast' && (
      <>
        <circle cx="5" cy="5" r="4.2" fill="#6b4a2b" stroke="#3b2a18" strokeWidth="0.5" />
        <circle cx="5" cy="5" r="2.2" fill="#8a6338" stroke="#3b2a18" strokeWidth="0.4" />
        <circle cx="5" cy="5" r="0.6" fill="#3b2a18" />
      </>
    )}
    {kind === 'barrel' && (
      <>
        <circle cx="5" cy="5" r="3.6" fill="#7a5230" stroke="#2e2216" strokeWidth="0.5" />
        <circle cx="5" cy="5" r="2.6" fill="none" stroke="#2e2216" strokeWidth="0.45" />
        <circle cx="5" cy="5" r="1.3" fill="#9a6d40" />
      </>
    )}
    {kind === 'sacks' && (
      <>
        <ellipse cx="3.8" cy="5.4" rx="2.6" ry="3" fill="#cdb98e" stroke="#6e5a3a" strokeWidth="0.4" />
        <ellipse cx="6.4" cy="4.6" rx="2.4" ry="2.8" fill="#d9c79c" stroke="#6e5a3a" strokeWidth="0.4" />
      </>
    )}
    {kind === 'crate' && (
      <>
        <rect x="1.2" y="1.2" width="7.6" height="7.6" fill="#a07a4a" stroke="#3b2a18" strokeWidth="0.5" />
        <path d="M1.4 1.4 L8.6 8.6 M8.6 1.4 L1.4 8.6" stroke="#5a3f22" strokeWidth="0.6" />
      </>
    )}
  </svg>
)

type IconButtonProps = {
  children: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
  chosen?: boolean
  /** The wax-seal button that starts the fight. */
  seal?: boolean
  /** A small number on the rim: rounds until it can be used again. */
  badge?: number | undefined
}

/** A round brass-rimmed button with an icon; its name shows on hover and is read aloud. */
const IconButton = ({ children, label, onClick, disabled = false, chosen = false, seal = false, badge }: IconButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    title={label}
    {...(!seal && { 'aria-pressed': chosen })}
    className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 shadow-lg shadow-black/40 transition-transform active:scale-95 disabled:opacity-40 ${
      seal
        ? 'h-16 w-16 border-amber-200 bg-[#7a2e1c] text-amber-100'
        : chosen
          ? 'border-[#e0b75a] bg-[#5a3a1c] text-amber-100'
          : 'border-[#8a6a3a] bg-[#f4e9cc] text-stone-800'
    }`}
  >
    {children}
    {badge !== undefined && (
      <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-amber-950 bg-[#5a3a1c] px-1 font-sans text-[11px] font-bold text-amber-100 tabular-nums">
        {badge}
      </span>
    )}
  </button>
)

/** The captain's cocked hat over a pistol: his own shot from the quarterdeck. */
const CaptainIcon = () => (
  <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
    <path d="M3 9.5 C6 6 9 4.5 12 4.5 C15 4.5 18 6 21 9.5 C17 8.6 14.5 8.4 12 8.4 C9.5 8.4 7 8.6 3 9.5 Z" fill="currentColor" />
    <path d="M4 15 H16 L18 13 H21 V17 H12.5 L11 21 H7.5 L8.6 17 H4 Z" fill="currentColor" />
  </svg>
)

/** A cutlass: a curved blade, a cup guard round the grip. */
const SabreIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <path d="M20.5 3 C17 8.5 12.5 13 8.2 15.6 L7 14.2 C11 11.5 15.8 7 20.5 3 Z" fill="currentColor" />
    <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <path d="M5.2 12.4 L10 17.4" />
      <path d="M7.4 15 L4 18.6" />
      <path d="M5.2 12.4 C3 14.5 3 17 4 18.6 C5.6 19.8 8 19.6 10 17.4" />
    </g>
  </svg>
)

const PistolIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <path d="M3 9 H17 L19 7 H21 V11 H13 L11 18 H7 L8.5 11 H3 Z" fill="currentColor" />
  </svg>
)

const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <path d="M12 3 L19 6 V11 C19 16 15.5 19.5 12 21 C8.5 19.5 5 16 5 11 V6 Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  </svg>
)

const BackIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 6 L4 12 L10 18" />
      <path d="M4 12 H20" />
    </g>
  </svg>
)

const ResetIcon = () => (
  <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 12 A8 8 0 1 0 7 5.8" />
      <path d="M3.5 4 L7 5.8 L5.6 9.4" />
    </g>
  </svg>
)

/** Two sabres crossed: to battle. */
const SwordsIcon = () => (
  <svg viewBox="0 0 24 24" className="h-8 w-8" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M5 4 C9 9 13 13 18.5 17" />
      <path d="M19 4 C15 9 11 13 5.5 17" />
      <path d="M15 19.5 L20.5 14" />
      <path d="M9 19.5 L3.5 14" />
    </g>
  </svg>
)
