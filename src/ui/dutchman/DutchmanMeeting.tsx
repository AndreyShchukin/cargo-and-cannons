import type { ReactNode } from 'react'
import { RELICS, DUTCHMAN_RELIC } from '../../data/relics.ts'
import { SEAL } from '../../data/dutchman.ts'
import { PORTS, portTo } from '../../data/ports.ts'
import { BOARDED_UNSEEN, boardingOf, type Boarding, type Dutchman } from '../../engine/dutchman.ts'
import { lettersDueHere } from '../../state/dutchman.ts'
import type { GameState } from '../../state/game.ts'
import { formatDucats } from '../format.ts'
import { GAIN_TEXT, INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { Overlay } from '../treasure/Overlay.tsx'
import { RelicArt } from '../treasure/RelicArt.tsx'
import { relicEffect } from '../treasure/treasureText.ts'
import { BoardingGame } from './BoardingGame.tsx'
import { DutchmanScene, type DutchmanMoment } from './DutchmanScene.tsx'

export type DutchmanActions = {
  board: () => void
  /** Sail on into the fog, at no cost. */
  pass: () => void
  finish: (boarding: Boarding) => void
  /** The outcome is read: the letters go into the cabin. */
  stow: () => void
  keepSeals: () => void
  breakSeal: () => void
  deliver: () => void
}

type DutchmanMeetingProps = { game: GameState; actions: DutchmanActions }

/** The Flying Dutchman: the ship out of the fog, the hour aboard, the whispering letters and their end. */
export const DutchmanMeeting = ({ game, actions }: DutchmanMeetingProps) => {
  const dutchman = game.wonders?.dutchman
  if (dutchman?.stage === 'sighted') return <SightedCard actions={actions} />
  if (dutchman?.stage === 'aboard')
    return (
      <BoardingGame
        seed={dutchman.seed}
        onFinish={(run) => actions.finish(boardingOf(run))}
        onCannotShow={() => actions.finish(BOARDED_UNSEEN)}
      />
    )
  if (dutchman?.stage === 'over') return <OverCard dutchman={dutchman} onClose={actions.stow} />
  if (dutchman?.stage !== 'carrying') return null
  if (dutchman.whisper === 'now') return <WhisperCard actions={actions} />
  const gold = lettersDueHere(game)
  if (gold === undefined) return null
  return <DeliveryCard dutchman={dutchman} gold={gold} onDeliver={actions.deliver} />
}

type SceneCardProps = {
  moment: DutchmanMoment
  title: string
  story: string
  children: ReactNode
}

const SceneCard = ({ moment, title, story, children }: SceneCardProps) => (
  <Overlay titleId="dutchman-title" className="max-w-xl gap-3 short:max-w-4xl">
    <div className="flex flex-col gap-3 short:flex-row short:gap-4">
      <DutchmanScene
        moment={moment}
        className="w-full shrink-0 self-start rounded border border-amber-900/40 short:w-1/2"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-3 short:gap-2">
        <div className="text-center short:text-left">
          <h2 id="dutchman-title" className="text-2xl font-bold text-stone-900">
            {title}
          </h2>
          <p className="text-balance text-stone-700 italic">{story}</p>
        </div>
        {children}
      </div>
    </div>
  </Overlay>
)

const BUTTONS = 'flex flex-wrap items-center justify-center gap-2 short:justify-start'
const TEXT = 'text-center font-sans text-sm text-stone-800 short:text-left'

const SightedCard = ({ actions }: { actions: DutchmanActions }) => (
  <SceneCard
    moment="sighted"
    title="«Летючий голландець»"
    story="Найтемніша година перед світанком. З туману без жодного сплеску виходить корабель, якого давно немає. З його борту хтось перекидає трап."
  >
    <p className={TEXT}>
      Мертві просять передати листи. За них у порту добре заплатять, а от час на тій палубі
      короткий.
    </p>
    <div className={BUTTONS}>
      <button
        type="button"
        onClick={actions.board}
        className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
      >
        Ступити на трап
      </button>
      <button
        type="button"
        onClick={actions.pass}
        className={`${INK_BUTTON} min-h-11 whitespace-nowrap`}
      >
        Плисти далі
      </button>
    </div>
  </SceneCard>
)

const OVER_TITLE: Record<Boarding['end'], string> = {
  left: 'Корабель розтанув',
  chilled: 'Холод забрав сили',
  faded: 'Палуба зникла під ногами',
}

const OVER_STORY: Record<Boarding['end'], string> = {
  left: 'Щойно трап упав, на сході зблиснуло сонце. На воді не лишилося навіть сліду від кіля.',
  chilled:
    'Матроси перетягли тебе через борт білого, як сніг. Коли ти розплющуєш очі, корабля вже немає.',
  faded: 'З першим променем дошки стали туманом, і ти летиш у воду. Свої вчасно кинули линву.',
}

type OverCardProps = { dutchman: Extract<Dutchman, { stage: 'over' }>; onClose: () => void }

const OverCard = ({ dutchman, onClose }: OverCardProps) => (
  <SceneCard moment="gone" title={OVER_TITLE[dutchman.end]} story={OVER_STORY[dutchman.end]}>
    {dutchman.hasLantern && (
      <div className="flex items-center gap-3 rounded-md border border-amber-900/30 bg-[#efe1bd]/60 p-2">
        <RelicArt id={DUTCHMAN_RELIC} className="h-16 w-16 shrink-0" />
        <div>
          <h3 className="font-semibold text-stone-900">{RELICS[DUTCHMAN_RELIC].name}</h3>
          <p className="font-sans text-sm text-stone-700">{relicEffect(DUTCHMAN_RELIC)}.</p>
        </div>
      </div>
    )}
    <ul className={`flex flex-col gap-1 ${TEXT}`}>
      {dutchman.share > 0 ? (
        <li className={`font-semibold ${GAIN_TEXT}`}>
          У торбі {percent(dutchman.share)} усіх листів. Їх треба довезти {portTo(dutchman.port)}.
        </li>
      ) : (
        <li>Жодного листа не вдалося забрати.</li>
      )}
      {dutchman.end !== 'left' && dutchman.share > 0 && (
        <li className={LOSS_TEXT}>Половина листів розмокла й пропала.</li>
      )}
    </ul>
    <button
      type="button"
      onClick={onClose}
      autoFocus
      className={`${SEAL_BUTTON} min-h-11 self-center short:self-start`}
    >
      Плисти далі
    </button>
  </SceneCard>
)

const percent = (share: number): string => `${Math.round(share * 100)}%`

/** The letters in the cabin begin to whisper: break a seal, or leave them be. */
const WhisperCard = ({ actions }: { actions: DutchmanActions }) => (
  <SceneCard
    moment="letters"
    title="Листи шепочуть"
    story="Серед ночі в каюті чути шепіт. Пачка лежить на столі, хоча замикали її в скриню. Одна печатка тепла на дотик."
  >
    <p className={TEXT}>
      Під печаткою може бути старий вексель на {percent(SEAL.bill)} вартості всіх листів. Або порох,
      і тоді {percent(SEAL.loss)} листів розсиплеться. Шанси рівні.
    </p>
    <div className={BUTTONS}>
      <button
        type="button"
        onClick={actions.keepSeals}
        className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
      >
        Не чіпати
      </button>
      <button
        type="button"
        onClick={actions.breakSeal}
        className={`${INK_BUTTON} min-h-11 whitespace-nowrap`}
      >
        Зламати печатку
      </button>
    </div>
  </SceneCard>
)

type DeliveryCardProps = {
  dutchman: Extract<Dutchman, { stage: 'carrying' }>
  gold: number
  onDeliver: () => void
}

const DeliveryCard = ({ dutchman, gold, onDeliver }: DeliveryCardProps) => (
  <SceneCard
    moment="letters"
    title="Листи дійшли"
    story={`${PORTS[dutchman.port].name}. Онуки й правнуки читають рядки, на які в родині чекали ціле життя. Дехто плаче, і кожен хоче віддячити.`}
  >
    <p className={`font-semibold ${GAIN_TEXT} text-center font-sans text-sm short:text-left`}>
      Родини зібрали {formatDucats(gold)}.
    </p>
    <button
      type="button"
      onClick={onDeliver}
      autoFocus
      className={`${SEAL_BUTTON} min-h-11 self-center short:self-start`}
    >
      Віддати листи
    </button>
  </SceneCard>
)
