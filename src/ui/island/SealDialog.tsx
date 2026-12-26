import { useState } from 'react'
import { createPortal } from 'react-dom'
import { SEAL_STANDING, SEALS_NEEDED, type CrownId } from '../../data/freeCity.ts'
import { GOODS } from '../../data/goods.ts'
import { cityNow, crownView, sealsOf } from '../../state/freeCity.ts'
import type { GameState } from '../../state/game.ts'
import { SealButton } from '../bank/SealButton.tsx'
import { GoodIcon } from '../GoodIcon.tsx'
import { CoatOfArms } from '../map/CoatOfArms.tsx'
import {
  broadHat,
  buttons,
  crossedRobe,
  fullBeard,
  goatee,
  ruff,
  scarf,
  topknot,
  turban,
  type FigureLook,
} from '../people/figure.ts'
import { Figure } from '../people/Person.tsx'
import { SEAL_BUTTON } from '../theme.ts'
import { CloseButton, Overlay } from '../treasure/Overlay.tsx'
import { CROWN_NAME, CROWN_SHORT } from './crownText.ts'
import { Quote } from './IslandParts.tsx'
import { goodAmount } from './islandText.ts'
import { WaxSeal } from './TownHall.tsx'

const WESTERN: FigureLook = {
  skin: '#d9ab88',
  hair: '#6d5a48',
  coat: '#3d3a42',
  iris: '#4a4a3a',
  isOld: true,
  lid: 2,
  browWidth: 5,
  collar: ruff(),
  beard: goatee('#7d6a58'),
  front: () => buttons('#b8975a', 6),
  top: broadHat('#2b2728', '#8a6440'),
}

const EASTERN: FigureLook = {
  skin: '#b98258',
  hair: '#2a1c14',
  coat: '#5a4a34',
  iris: '#20140e',
  lid: 2,
  browWidth: 6,
  collar: scarf('#8f5a3a'),
  beard: fullBeard('#2a1c14', -6, -4),
  top: turban('#e6dcc4', '#8a5a44'),
}

/** The clerk who keeps each country's seal. */
const CLERKS: Partial<Record<CrownId, FigureLook>> = {
  ottoman: EASTERN,
  mughal: EASTERN,
  banten: EASTERN,
  japan: {
    skin: '#d8a980',
    hair: '#1c1614',
    coat: '#3d4a52',
    iris: '#20140e',
    lid: 3,
    collar: crossedRobe('#e6dcc4', '#3d4a52'),
    top: topknot,
  },
}

type SealDialogProps = {
  game: GameState
  crown: CrownId
  onSeal: () => void
  onClose: () => void
}

/** The chancery's desk: the gift goes over it first, then the clerk's own seal is held to the wax. */
export const SealDialog = ({ game, crown, onSeal, onClose }: SealDialogProps) => {
  const { state, standing, isWelcome, gift, aboard } = crownView(game, crown)
  const [isGiven, setGiven] = useState(false)
  const [pressed, setPressed] = useState(0)
  const city = cityNow(game)
  const isSealed = state === 'sealed'
  const hasGift = aboard >= gift.units
  const line = isSealed
    ? 'Готово. Якщо спитають, я читав уважно.'
    : !isWelcome
      ? 'Вільне місто? Цікаво. А от вас ми знаємо замало.'
      : isGiven
        ? 'Дуже доречний дарунок. Де тут місце для печатки?'
        : 'Гарний почерк. Папери без дарунка в нас читають до Різдва.'
  return createPortal(
    <Overlay
      titleId="seal-title"
      onClose={onClose}
      className="max-w-2xl gap-3 short:max-w-3xl short:gap-1.5 short:py-2.5!"
    >
      <header className="flex items-start justify-between gap-3">
        <h2
          id="seal-title"
          className="text-2xl leading-tight font-bold text-stone-900 short:text-xl"
        >
          Лист ради: {CROWN_SHORT[crown]}
        </h2>
        <CloseButton onClose={onClose} />
      </header>
      <div className={`relative h-72 shrink-0 overflow-hidden rounded border-2 border-[#5a3a20] bg-[#7d6c55] sm:h-80 ${
          isSealed ? 'short:h-[11rem]!' : 'short:h-[13.5rem]!'
        }`}>
        <svg
          viewBox="0 0 600 320"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <rect width="600" height="320" fill="#86745a" />
          {[90, 210, 330, 450, 570].map((x) => (
            <path key={x} d={`M${x} 0V320`} stroke="#6a5a44" strokeWidth="3" />
          ))}
          <path d="M20 26H112V150H20Z" fill="#b9c8c6" stroke="#4a3220" strokeWidth="7" />
          <path d="M66 26V150M20 88H112" stroke="#4a3220" strokeWidth="4" />
          <CoatOfArms stateId={crown} x={500} y={84} size={104} />
        </svg>
        <Figure
          look={CLERKS[crown] ?? WESTERN}
          className="absolute -bottom-24 left-1/2 w-60 -translate-x-1/2 sm:w-64 short:-bottom-10 short:w-44!"
        />
        <div className="absolute inset-x-0 bottom-0 h-[34%] border-t-[6px] border-[#9a6e44] bg-[#6e4823]" />
        <div className="absolute inset-x-3 bottom-2 flex items-end justify-between gap-2 sm:inset-x-6">
          <button
            type="button"
            onClick={() => setGiven(true)}
            disabled={isGiven || isSealed || !isWelcome || !hasGift}
            aria-label={`Покласти дарунок: ${goodAmount(gift.goodId, gift.units)}`}
            className={`flex min-h-11 flex-col items-center rounded border-2 border-[#4a3220] bg-[#a87e50] px-2 pt-1 pb-0.5 font-sans shadow-lg outline-none transition-transform focus-visible:ring-4 focus-visible:ring-[#e8c66e] active:scale-95 motion-reduce:transition-none ${
              isGiven || isSealed ? '-translate-y-6 opacity-95' : ''
            }`}
          >
            <GoodIcon goodId={gift.goodId} className="h-12 w-12 short:h-9 short:w-9" />
            <span className="text-sm font-semibold whitespace-nowrap text-[#2f1e0f]">
              {isGiven || isSealed ? 'Віддано' : `${Math.floor(aboard)} з ${gift.units}`}
            </span>
          </button>
          <LetterPaper isSealed={isSealed} pressed={pressed} />
          <SealButton
            mark={isSealed ? 'є' : 'тримай'}
            label={`Поставити печатку ${CROWN_NAME[crown]}: натисни й тримай`}
            isDisabled={!isGiven || isSealed}
            onProgress={setPressed}
            onSealed={onSeal}
          />
        </div>
      </div>
      <Quote line={{ text: line, who: 'Писар канцелярії' }} />
      <p aria-live="polite" className="font-sans text-[15px] leading-snug sm:text-base short:text-sm!">
        {isSealed
          ? `Печатка ${CROWN_NAME[crown]} стоїть. Їх уже ${city ? sealsOf(city).length : 1}, а щоб королівські гармати замовкли, треба ${SEALS_NEEDED}.`
          : !isWelcome
            ? `Твоє добре ім’я тут ${standing}, а печатку ставлять від ${SEAL_STANDING}. Торгуй і виконуй доручення, лист почекає.`
            : !hasGift
              ? `До листа кладуть дарунок: ${goodAmount(gift.goodId, gift.units)}. ${GOODS[gift.goodId].name} тут у ціні, шукай в інших портах.`
              : isGiven
                ? 'Притисни печатку й тримай, доки віск не схопиться.'
                : 'Торкнися дарунка, щоб покласти його на стіл.'}
      </p>
      {isSealed && (
        <button type="button" onClick={onClose} className={`${SEAL_BUTTON} min-h-11 shrink-0`}>
          Забрати лист
        </button>
      )}
    </Overlay>,
    document.body,
  )
}

/** The letter itself; the wax warms while the seal is held to it. */
const LetterPaper = ({ isSealed, pressed }: { isSealed: boolean; pressed: number }) => (
  <svg viewBox="0 0 130 100" className="h-24 short:h-[4.5rem]" aria-hidden="true">
    <path d="M12 12L116 6L124 88L8 94Z" fill="#efe1bd" stroke="#8a6440" strokeWidth="2" />
    <path
      d="M26 28L104 23M24 39L106 34M24 50L100 45M23 61L74 58"
      stroke="#6a4828"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
    {isSealed ? (
      <g transform="translate(98 70) scale(2)">
        <WaxSeal x={0} y={0} />
      </g>
    ) : (
      <circle cx="98" cy="70" r={6 + pressed * 6} fill="#8a3a28" opacity={0.35 + pressed * 0.65} />
    )}
  </svg>
)
