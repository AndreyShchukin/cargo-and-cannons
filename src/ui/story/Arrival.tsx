import type { ReactNode } from 'react'
import { STARTING_GOLD } from '../../data/player.ts'
import { PORTS, type PortId } from '../../data/ports.ts'
import { daysFromIsland } from '../../engine/firstCourse.ts'
import type { GameState } from '../../state/game.ts'
import { formatDays, formatDucats } from '../format.ts'
import { GoodIcon } from '../GoodIcon.tsx'
import { useSceneArt } from '../sceneArt.ts'
import { SEAL_BUTTON } from '../theme.ts'
import { NEEDED, suppliesHere } from './firstSupplies.ts'
import { StoryFrame } from './StoryFrame.tsx'

type ArrivalProps = { game: GameState; portId: PortId; onDone: () => void }

/** The first voyage is over: the port the captain chose, and what to do in it. */
export const Arrival = ({ game, portId, onDone }: ArrivalProps) => {
  const art = useSceneArt('port', portId)
  return (
    <StoryFrame
      titleId="arrival-title"
      picture={
        // The picture is our own file from the repository, drawn without scripts or links.
        // An upright phone sees less than half of it, so it looks at the berth on the left.
        art && (
          <div
            className="story-picture absolute bottom-0 left-1/2 aspect-[1112/552] min-h-full min-w-full -translate-x-1/2 portrait:left-0 portrait:translate-x-[min(0px,calc(50vw-30%))] [&_svg]:h-full [&_svg]:w-full"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: art }}
          />
        )
      }
    >
      <div className="story-words flex flex-col gap-2">
        <h1
          id="arrival-title"
          className="text-2xl leading-tight font-bold sm:text-3xl short:text-2xl!"
        >
          {PORTS[portId].name}, {formatDays(daysFromIsland(portId))} по тому
        </h1>
        <p>
          «{game.captain.shipName}» стає біля причалу. У скрині {formatDucats(STARTING_GOLD)}, у
          трюмі порожньо. Ніхто тут не питає, звідки ти, і добре.
        </p>
        <ol className="grid gap-1.5 font-sans text-base sm:grid-cols-3 sm:gap-4 short:grid-cols-1 short:gap-1 short:text-sm">
          <Step title="Торгуй">Купуй, де дешево, продавай, де дорого.</Step>
          <Step title="Збери припаси" icons>
            Потрібні зерно й дерево. {suppliesHere(portId)}
          </Step>
          <Step title="Повертайся">Острів позначено на твоїй карті. Строків немає.</Step>
        </ol>
      </div>
      <button
        type="button"
        autoFocus
        onClick={onDone}
        className={`${SEAL_BUTTON} mt-auto min-h-11 self-stretch font-sans whitespace-nowrap sm:min-w-40 sm:self-end short:self-stretch`}
      >
        Зійти на берег
      </button>
    </StoryFrame>
  )
}

type StepProps = { title: string; icons?: boolean; children: ReactNode }

const Step = ({ title, icons = false, children }: StepProps) => (
  <li className="border-l-2 border-[#b89a6a] pl-3 leading-snug">
    <b className="flex items-center gap-1.5 text-stone-900">
      {title}
      {icons &&
        NEEDED.map(({ goodId }) => <GoodIcon key={goodId} goodId={goodId} className="h-5 w-5" />)}
    </b>
    {children}
  </li>
)
