import { useState } from 'react'
import {
  FREE_CITY_LEVEL,
  FREE_CITY_PEOPLE,
  FREE_CITY_SETTLERS_SIZE,
  MINT_MOORING_FEE,
} from '../../data/freeCity.ts'
import { MOORING_FEE } from '../../data/freePort.ts'
import { levelOf } from '../../engine/career.ts'
import type { Village } from '../../engine/village.ts'
import { PORTS } from '../../data/ports.ts'
import { hasFleetRoom, isTomeShipOffered, TOME_SHIP_PORT } from '../../state/endings.ts'
import { endingNow, type GameState } from '../../state/game.ts'
import { formatAmount } from '../format.ts'
import { SEAL_BUTTON } from '../theme.ts'
import { BUILDING_ART, CITY_ART } from './islandArt.ts'
import { Panel, Quote } from './IslandParts.tsx'
import { BUILDING_TEXT, RESIDENTS } from './islandText.ts'

const TEXT = 'text-[15px] leading-snug sm:text-base short:text-sm!'

export const CityAhead = ({ game }: { game: GameState }) => (
  <p className="rounded border border-amber-900/30 bg-[#fbf5e4] px-3.5 py-2.5 font-sans text-[15px] leading-snug">
    <b>Далі вільне місто.</b> Його визнають, коли капітан матиме {FREE_CITY_LEVEL}-й рівень. Зараз у
    тебе {levelOf(game.career)}-й.
  </p>
)

/** The port calls itself a free city, for the first time aloud. */
export const CityFoundingView = ({
  village,
  onFound,
}: {
  village: Village
  onFound: () => void
}) => (
  <Panel
    isWide
    title={`«${village.name}» стає вільним містом`}
    picture={
      <div
        className="h-full w-full bg-[length:260%_auto] bg-[position:46%_60%] lg:bg-[length:auto_120%]"
        style={{ backgroundImage: `url("${CITY_ART}")` }}
      />
    }
  >
    <Quote
      line={{
        text: 'Королів тут не було сто років, і ніхто за ними не сумував.',
        who: RESIDENTS.yusuf,
      }}
    />
    <ul className={`${TEXT} grid list-disc gap-1 pl-5`}>
      <li>Ілзе очолить раду. Рада просить про ратушу, монетний двір і корабель Томе.</li>
      <li>Місця стане для {formatAmount(FREE_CITY_PEOPLE)} людей.</li>
      <li>Переселенці чекатимуть гуртами по {FREE_CITY_SETTLERS_SIZE.min} і більше.</li>
      <li>З ратуші можна писати до корон, щоб вони визнали місто.</li>
    </ul>
    <button
      type="button"
      onClick={onFound}
      className={`${SEAL_BUTTON} mt-auto min-h-11 w-full whitespace-nowrap`}
    >
      Проголосити місто
    </button>
  </Panel>
)

type GuardshipViewProps = { game: GameState; onTake: () => void }

export const GuardshipView = ({ game, onTake }: GuardshipViewProps) => {
  const isOffered = isTomeShipOffered(game)
  const isEnded = endingNow(game) !== undefined
  return (
    <Panel
      isWide
      isTall
      title="Корабель Томе"
      picture={<img src={BUILDING_ART.guardship} alt="" className="h-full w-full object-cover" />}
    >
      <Quote line={BUILDING_TEXT.guardship.line} />
      <ul className={`${TEXT} grid list-disc gap-1 pl-5`}>
        {isOffered ? (
          <>
            <li>
              Місто тепер стережуть договори, а «Сорок вогнищ» хоче в море. Томе віддає його тобі.
            </li>
            <li>
              Галеон чекатиме в порту {PORTS[TOME_SHIP_PORT].name} з гарматами, але без капітана.
              Наймеш його там, у таверні.
            </li>
            {!hasFleetRoom(game) && (
              <li>Зараз у твоєму флоті немає місця ще для одного корабля.</li>
            )}
          </>
        ) : (
          <>
            <li>Він стоїть на вході в гавань і нікуди не відпливає.</li>
            {!isEnded && <li>Коли місто покличе дзвоном, він битиметься поруч із тобою.</li>}
            <li>Стернового Томе поки не шукає. Каже, що ще не всі гідні.</li>
          </>
        )}
      </ul>
      {isOffered && (
        <button
          type="button"
          onClick={onTake}
          disabled={!hasFleetRoom(game)}
          className={`${SEAL_BUTTON} mt-auto min-h-11 w-full whitespace-nowrap`}
        >
          Взяти корабель
        </button>
      )}
    </Panel>
  )
}

/** Coins the tray holds before it is carried off to the bank. */
const TRAY = 12

/** The coiner's bench: the hammer falls when touched, and a coin with the bell drops onto the tray. */
export const MintView = () => {
  const [struck, setStruck] = useState(0)
  const onTray = struck === 0 ? 0 : ((struck - 1) % TRAY) + 1
  return (
    <Panel
      isWide
      isTall
      title="Монетний двір"
      picture={
        <button
          type="button"
          onClick={() => setStruck(struck + 1)}
          aria-label="Вдарити молотом"
          className="relative block h-full w-full overflow-hidden outline-none focus-visible:ring-4 focus-visible:ring-[#e8c66e] focus-visible:ring-inset"
        >
          <CoinersBench key={struck} coins={onTray} isStruck={struck > 0} />
          <span className="absolute bottom-2 left-2 rounded border border-[#e2bd62] bg-[#5a3a20] px-3 py-1.5 font-sans text-sm font-semibold whitespace-nowrap text-[#f6ecd6] shadow">
            Вдарити молотом
          </span>
        </button>
      }
    >
      <Quote line={BUILDING_TEXT.mint.line} />
      <p className={TEXT}>
        Чужі купці міняють свої гроші на наші й платять за причал {MINT_MOORING_FEE} дукатів замість{' '}
        {MOORING_FEE}. Гроші чекають на тебе, коли сходиш на берег.
      </p>
      <p aria-live="polite" className={`${TEXT} text-stone-600`}>
        {struck === 0
          ? 'Молот вільний. Майстер відвернувся.'
          : struck < TRAY
            ? 'Дзвін вийшов рівно. Майстер удає, що не вражений.'
            : 'Повна таця. Ілзе вже перерахувала й питає, хто тебе навчив.'}
      </p>
    </Panel>
  )
}

const CoinersBench = ({ coins, isStruck }: { coins: number; isStruck: boolean }) => (
  <svg
    viewBox="0 0 400 300"
    preserveAspectRatio="xMidYMid slice"
    className="h-full w-full"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="mint-fire" cx=".18" cy=".5" r=".8">
        <stop offset="0" stopColor="#ffb45a" stopOpacity=".55" />
        <stop offset=".5" stopColor="#8a5a30" stopOpacity=".12" />
        <stop offset="1" stopColor="#120a05" stopOpacity=".5" />
      </radialGradient>
    </defs>
    <rect width="400" height="300" fill="#6b5f50" />
    {[0, 1, 2, 3, 4, 5].map((row) => (
      <path
        key={row}
        d={`M0 ${row * 32 + 30}H400${Array.from({ length: 6 }, (_, i) => `M${i * 76 + (row % 2) * 38} ${row * 32 - 2}v32`).join('')}`}
        stroke="#4c4338"
        strokeWidth="2"
      />
    ))}
    <path d="M8 200V120Q46 78 84 120V200Z" fill="#241810" />
    <path d="M22 200Q26 160 44 138Q48 158 58 150Q72 174 70 200Z" fill="#d8803a" />
    <path d="M34 200Q38 176 46 164Q58 182 56 200Z" fill="#ffd77a" />
    <path d="M0 200H400V300H0Z" fill="#7a5232" />
    <path d="M0 200H400V212H0Z" fill="#9a6e44" />
    <path d="M176 236V196H164V180H236V196H224V236Z" fill="#6d7173" stroke="#2f2a26" strokeWidth="3" />
    <path d="M190 180V166H210V180Z" fill="#8b9093" stroke="#2f2a26" strokeWidth="2.5" />
    {/* The hammer springs back after the blow. */}
    <g className={isStruck ? 'mint-hammer' : 'mint-hammer-up'}>
      <path d="M206 142L306 116L310 126L210 154Z" fill="#94683a" stroke="#2f1e0f" strokeWidth="2.5" />
      <path d="M180 126L212 118L222 156L190 164Z" fill="#7d8386" stroke="#2f2a26" strokeWidth="3" />
    </g>
    <ellipse cx="312" cy="258" rx="74" ry="22" fill="#4e321c" stroke="#2a180c" strokeWidth="3" />
    <ellipse cx="312" cy="254" rx="64" ry="17" fill="#3a2414" />
    {Array.from({ length: coins }, (_, i) => (
      <g key={i} transform={`translate(${276 + (i % 4) * 24} ${260 - Math.floor(i / 4) * 9})`}>
        <ellipse cy="3" rx="13" ry="6.5" fill="#8a6420" />
        <ellipse rx="13" ry="6.5" fill="#dcb45c" stroke="#a87c2c" />
        <path d="M-5 2.5Q-3 1 -3 -1Q0 -4.5 3 -1Q3 1 5 2.5Z" fill="#8a6420" />
      </g>
    ))}
    <rect width="400" height="300" fill="url(#mint-fire)" />
  </svg>
)
