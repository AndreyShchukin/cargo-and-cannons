import { PIETER_BRANDY } from '../../data/raiders.ts'
import { krukEscorts, tributePrice, type KrukAnswer, type Raiders } from '../../engine/raiders.ts'
import type { GameState } from '../../state/game.ts'
import { answersNow, canPayPieter, isPieterAsking, raidersNow } from '../../state/raiders.ts'
import { hasBuilding } from '../../state/village.ts'
import { Figure } from '../people/Person.tsx'
import { INK_BUTTON } from '../theme.ts'
import { KRUK_ART } from './islandArt.ts'
import { KRUK_LOOK, PIETER_LOOK } from './islandLooks.ts'
import { Panel, Quote } from './IslandParts.tsx'
import type { Line } from './islandText.ts'
import {
  answerLabel,
  answerNote,
  krukFacts,
  KRUK_LINE,
  KRUK_TITLE,
  moodOf,
  PIETER_ASKS,
  pieterLine,
  PIETER_REPAID,
} from './raiderText.ts'

/** Pieter's face in a round frame, and what he says. */
const PieterSays = ({ line, className = '' }: { line: Line; className?: string }) => (
  <div className={`flex items-center gap-3 ${className}`}>
    <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border-2 border-[#8a6440] bg-[#cdb88e] short:h-11 short:w-11">
      <Figure
        look={PIETER_LOOK}
        className="absolute top-0 left-1/2 w-20 -translate-x-1/2 short:w-16"
      />
    </span>
    <Quote line={line} className="min-w-0 flex-1" />
  </div>
)

type KrukViewProps = {
  game: GameState
  raiders: Raiders
  onAnswer: (choice: KrukAnswer) => void
}

/** Kruk's ships in the bay: what he wants, and what the captain answers. */
export const KrukView = ({ game, raiders, onAnswer }: KrukViewProps) => {
  const mood = moodOf(raiders, game.day)
  const facts = krukFacts(raiders, game.day, hasBuilding(game, 'fort'))
  const answers = answersNow(game)
  const pieter = answers.includes('refused') ? pieterLine(raiders) : undefined
  const hasXebec = krukEscorts(raiders, game.day).length > 0
  return (
    <Panel
      isWide
      title={KRUK_TITLE[mood]}
      picture={
        <div
          className="relative h-full w-full overflow-hidden bg-cover bg-[center_78%] sm:bg-[70%_center] short:bg-[62%_center]!"
          style={{ backgroundImage: `url("${KRUK_ART}")` }}
        >
          <Figure
            look={KRUK_LOOK}
            className="absolute top-1 -left-3 w-36 sm:top-auto sm:-bottom-12 sm:-left-5 sm:w-52 lg:w-60 short:top-auto! short:-bottom-12! short:-left-8! short:w-40!"
          />
        </div>
      }
    >
      <Quote line={KRUK_LINE[mood]} />
      <p className="text-[15px] leading-snug sm:text-base short:text-sm!">{facts}</p>
      {pieter && (
        <PieterSays
          line={pieter}
          className="border-t border-dashed border-[#cdb88e] pt-2.5 short:pt-1.5"
        />
      )}
      <ul
        className={`mt-auto grid gap-2 ${
          answers.length === 3
            ? 'short:grid-cols-3'
            : answers.length === 2
              ? 'short:grid-cols-2'
              : ''
        }`}
      >
        {answers.map((choice) => (
          <li key={choice}>
            <button
              type="button"
              onClick={() => onAnswer(choice)}
              disabled={choice === 'tribute' && game.player.gold < tributePrice(raiders)}
              className={`${INK_BUTTON} flex h-full min-h-11 w-full flex-col items-start px-3.5! py-2! text-left short:px-2.5! short:py-1.5!`}
            >
              <span className="text-base font-semibold whitespace-nowrap sm:text-lg short:text-[15px]!">
                {answerLabel(choice, raiders)}
              </span>
              <span className="text-sm font-normal text-stone-600 short:text-xs!">
                {choice === 'tribute' && game.player.gold < tributePrice(raiders)
                  ? 'Бракує золота'
                  : answerNote(choice, hasXebec)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

/** Crooked Pieter at his table in the town's tavern. */
export const PieterCorner = ({ game, onPay }: { game: GameState; onPay: () => void }) => {
  const isAsking = isPieterAsking(game)
  if (!isAsking && raidersNow(game)?.pieter?.state !== 'repaid') return null
  return (
    <section
      aria-label="Кривий Пітер"
      className="flex flex-col gap-2 rounded border border-[#8a6440] bg-[#ecdcb6] px-2.5 py-2"
    >
      <PieterSays line={isAsking ? PIETER_ASKS : PIETER_REPAID} />
      {isAsking && (
        <button
          type="button"
          onClick={onPay}
          disabled={!canPayPieter(game)}
          className={`${INK_BUTTON} min-h-11 w-full whitespace-nowrap`}
        >
          {canPayPieter(game)
            ? `Віддати ${PIETER_BRANDY} бренді`
            : `Треба ${PIETER_BRANDY} бренді, є ${game.player.cargo.brandy.quantity}`}
        </button>
      )}
    </section>
  )
}
