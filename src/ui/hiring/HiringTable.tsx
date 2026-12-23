import { OFFICER_ROLES, OFFICERS, TEAM_BONUS } from '../../data/crew.ts'
import type { PortId } from '../../data/ports.ts'
import { isFullTeam, officersAboard } from '../../engine/crew.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import type { Post } from '../people/cast.ts'
import { Person, RoleFace } from '../people/Person.tsx'
import type { Guest } from './guests.ts'
import { HireStage, TableTop } from './HireStage.tsx'

type HiringTableProps = {
  game: GameState
  portId: PortId
  guests: readonly Guest[]
  onTalk: (post: Post) => void
}

/** Everyone looking for a post in this tavern today, sitting at one table. */
export const HiringTable = ({ game, portId, guests, onTalk }: HiringTableProps) => (
  <>
    <HireStage
      portId={portId}
      backdrop="shelves"
      className="h-[330px] sm:h-[clamp(260px,100dvh-520px,400px)] short:h-[calc(100dvh-7.5rem)]! short:min-h-[190px]"
    >
      <TableTop />
      {guests.length === 0 && (
        <p className="absolute inset-x-4 top-1/3 text-center font-serif text-lg text-amber-100 italic">
          Сьогодні за столом нікого. Завтра хтось може прийти.
        </p>
      )}
      <ul className={`hire-guests hire-guests-${guests.length}`}>
        {guests.map((guest) => (
          <li key={guest.post} className="relative min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onTalk(guest.post)}
              aria-label={`${guest.title} ${guest.name}: ${guest.isHired ? 'у команді' : 'поговорити'}`}
              className="hire-guest"
            >
              <Person
                post={guest.post}
                name={guest.name}
                portId={portId}
                className="hire-guest-figure"
              />
              {guest.isHired && <span className="hire-stamp">У КОМАНДІ</span>}
              <span className="hire-plate">
                <b>{guest.title}</b>
                <small className={guests.length > 2 ? 'hidden sm:block' : ''}>
                  {guest.name}
                  {!guest.isHired && (
                    <span className="whitespace-nowrap">
                      {' '}
                      · <Coin className="inline h-3.5 w-3.5 align-[-2px]" />{' '}
                      {formatAmount(guest.price)}
                    </span>
                  )}
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </HireStage>
    <TeamRow game={game} portId={portId} guests={guests} />
    <p className="text-xs text-stone-500 short:hidden">
      {guests.length > 0 && 'Торкнись людини, щоб поговорити. '}Усіх найнятих видно у верхньому
      меню: натисни на фігурку матроса.
    </p>
  </>
)

type TeamRowProps = { game: GameState; portId: PortId; guests: readonly Guest[] }

/** The five posts aboard: who holds them, who could today, and what a full set gives. */
const TeamRow = ({ game, portId, guests }: TeamRowProps) => {
  const { crew } = game
  return (
    <article className="rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm">
      <header className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="font-serif text-lg font-semibold text-stone-900">Твоя команда</h3>
        <p className="text-xs text-stone-500">
          {officersAboard(crew).length} з {OFFICER_ROLES.length} ·{' '}
          {isFullTeam(crew) ? `кожен дає +${TEAM_BONUS}%` : `усі п’ятеро: +${TEAM_BONUS}% кожному`}
        </p>
      </header>
      <ul className="grid grid-cols-5 gap-1 sm:gap-2.5">
        {OFFICER_ROLES.map((role) => {
          const holder = crew[role]
          const isHere = guests.some((guest) => guest.post === role)
          return (
            <li
              key={role}
              className="flex min-w-0 flex-col items-center gap-1 text-center md:flex-row md:gap-2.5 md:text-left"
            >
              <RoleFace role={role} name={holder?.name} portId={portId} />
              <span className="min-w-0 max-w-full">
                <b
                  className={`block truncate text-[13px] sm:text-[15px] ${!holder && isHere ? 'text-[#7a4a12]' : 'text-stone-900'}`}
                >
                  {OFFICERS[role].title}
                </b>
                <span className="block text-[11px] leading-tight text-stone-600 sm:text-xs">
                  {holder ? holder.name : isHere ? 'сьогодні тут' : 'місце вільне'}
                </span>
              </span>
            </li>
          )
        })}
      </ul>
    </article>
  )
}
