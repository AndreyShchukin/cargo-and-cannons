import type { PortId } from '../../data/ports.ts'
import { formatAmount } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { HireStage } from '../hiring/HireStage.tsx'
import { BarCounter } from './BarCounter.tsx'
import { BarFace, BarFigure } from './BarFigure.tsx'
import type { BarGuest, BarGuestId } from './barGuests.ts'

type BarSceneProps = {
  portId: PortId
  guests: readonly BarGuest[]
  onTalk: (id: BarGuestId) => void
}

/** The bar as one walks up to it: the keeper behind the counter, today's guests before it. */
export const BarScene = ({ portId, guests, onTalk }: BarSceneProps) => {
  const nearSide = guests.filter(({ kind }) => kind !== 'keeper')
  return (
    <div className="flex flex-col gap-3 short:flex-row short:items-start">
      <HireStage
        portId={portId}
        backdrop="bar"
        className={`bar-stage bar-stage-${nearSide.length} h-[290px] sm:h-[clamp(260px,100dvh-520px,400px)] short:sticky short:top-0 short:h-[calc(100dvh-5.5rem)]! short:min-h-[190px] short:w-[50%]!`}
      >
        <BarCounter />
        {/* The list below says the same to a keyboard or a screen reader, in larger print. */}
        <div aria-hidden="true">
          {guests.map((guest) => (
            <button
              key={guest.id}
              type="button"
              tabIndex={-1}
              onClick={() => onTalk(guest.id)}
              className={`bar-guest ${guest.kind === 'keeper' ? 'bar-keeper' : `bar-guest-${nearSide.indexOf(guest)}`}`}
            >
              <BarFigure guest={guest} portId={portId} className="bar-figure" />
              <span className="hire-plate bar-plate">
                <b>{guest.plate.title}</b>
                <small className="whitespace-nowrap">
                  {guest.plate.note}
                  {guest.price !== undefined && (
                    <>
                      {' '}
                      · <Coin className="inline h-3.5 w-3.5 align-[-2px]" />{' '}
                      {formatAmount(guest.price)}
                    </>
                  )}
                </small>
              </span>
            </button>
          ))}
        </div>
      </HireStage>
      <div className="min-w-0 flex-1">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 short:grid-cols-1! short:gap-1.5">
          {guests.map((guest) => (
            <li key={guest.id}>
              <GuestRow guest={guest} portId={portId} onTalk={() => onTalk(guest.id)} />
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-stone-500 short:hidden">
          Щодня тут інші моряки. Почуті ціни записуються і показуються на мапі, як після власного
          візиту.
        </p>
      </div>
    </div>
  )
}

type GuestRowProps = { guest: BarGuest; portId: PortId; onTalk: () => void }

const GuestRow = ({ guest, portId, onTalk }: GuestRowProps) => (
  <button
    type="button"
    onClick={onTalk}
    className="flex min-h-[60px] w-full items-center gap-3 rounded-md border border-[#c9ad7a] bg-[#fbf5e4] py-1.5 pr-3 pl-2 text-left shadow-sm hover:bg-[#fffaf0] active:scale-[0.99] short:min-h-11 short:py-1"
  >
    <BarFace guest={guest} portId={portId} />
    <span className="min-w-0 flex-1">
      <b className="block truncate font-serif text-[17px] leading-tight text-stone-900 short:text-[15px]">
        {guest.name}
        {guest.kind === 'sailor' && `, ${guest.about}`}
      </b>
      <span className="block text-[13px] leading-snug text-stone-600">{guest.offer}</span>
    </span>
    <span className="shrink-0 text-[13px] font-semibold whitespace-nowrap text-[#7a3a14] tabular-nums">
      {guest.price !== undefined ? (
        <>
          <Coin className="inline h-4 w-4 align-[-3px]" /> {formatAmount(guest.price)}
        </>
      ) : guest.kind === 'sailor' ? (
        'уже відомо'
      ) : (
        'поговорити'
      )}
    </span>
  </button>
)
