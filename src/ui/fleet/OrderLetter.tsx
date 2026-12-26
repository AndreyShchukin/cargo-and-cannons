import { useState } from 'react'
import { OPEN_PORT_IDS, PORTS, portTo, type PortId } from '../../data/ports.ts'
import { convoyLoad, type Convoy, type ConvoyOrder, type ConvoyOrderKind } from '../../engine/convoys.ts'
import { tradeInValue } from '../../engine/shipyard.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { INK_BUTTON, INK_INPUT, SEAL_BUTTON } from '../theme.ts'
import { boundFor } from './fleetText.ts'

const KINDS = [
  { kind: 'recall', label: 'Чекати мене' },
  { kind: 'dismiss', label: 'Розпустити команду' },
  { kind: 'sell', label: 'Продати корабель' },
] as const satisfies readonly { kind: ConvoyOrderKind; label: string }[]

type OrderLetterProps = { game: GameState; convoy: Convoy; onSend: (order: ConvoyOrder) => void }

/** A letter to a captain who is elsewhere: pick the port and the wish, then seal it. */
export const OrderLetter = ({ game, convoy, onSend }: OrderLetterProps) => {
  const here = game.location.kind === 'port' ? game.location.portId : undefined
  const [port, setPort] = useState<PortId>(
    convoy.order?.port ?? here ?? convoy.port ?? boundFor(convoy) ?? 'lisbon',
  )
  const [kind, setKind] = useState<ConvoyOrderKind | undefined>(undefined)
  const price = tradeInValue(convoy.ship)
  const cargo = convoyLoad(convoy.cargo) > 0 ? ' Вантаж піде на ринок за будь-яку ціну.' : ''
  const words = {
    recall: 'Приплинеш туди й чекатимеш мого наказу.',
    dismiss: `Розрахуєш людей і залишиш корабель у порту.${cargo}`,
    sell: `Верф дасть приблизно ${formatDucats(price)}, гроші прийдуть мені.${cargo}`,
  } as const satisfies Record<ConvoyOrderKind, string>
  return (
    <form
      className="letter"
      onSubmit={(event) => {
        event.preventDefault()
        if (!kind) return
        onSend({ kind, port })
        setKind(undefined)
      }}
    >
      <p className="letter-line">
        Капітане, пливи в{' '}
        <select
          value={port}
          aria-label="Порт для наказу"
          onChange={(event) => setPort(event.target.value as PortId)}
          className={INK_INPUT}
        >
          {OPEN_PORT_IDS.map((id) => (
            <option key={id} value={id}>
              {PORTS[id].name}
            </option>
          ))}
        </select>
      </p>
      <div role="radiogroup" aria-label="Що там зробити" className="letter-wishes">
        {KINDS.map((each) => (
          <button
            key={each.kind}
            type="button"
            role="radio"
            aria-checked={kind === each.kind}
            onClick={() => setKind(each.kind)}
          >
            {each.label}
          </button>
        ))}
      </div>
      <p className="letter-words" aria-live="polite">
        {kind ? words[kind] : 'Обери, що капітан має там зробити.'}
      </p>
      <button type="submit" disabled={!kind} className="letter-seal">
        <Seal /> {kind ? `Відправити ${portTo(port)}` : 'Запечатати листа'}
      </button>
    </form>
  )
}

const Seal = () => (
  <svg viewBox="0 0 40 40" aria-hidden="true">
    <path
      d="M20 2Q26 1 28 6Q35 6 35 13Q40 18 36 23Q37 30 30 32Q27 39 20 37Q13 40 10 33Q3 31 5 24Q0 18 5 13Q5 6 12 6Q14 1 20 2Z"
      fill="#8a3a1e"
      stroke="#4a1d0d"
      strokeWidth="1.6"
    />
    <circle cx="20" cy="20" r="10.5" fill="none" stroke="#5e2512" strokeWidth="1.8" />
    <path d="M20 12V27M14 21Q15 27 20 27Q25 27 26 21M16 15H24" fill="none" stroke="#e2a98c" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)

type ShoreDealProps = { convoy: Convoy; onSettle: (kind: 'sell' | 'dismiss') => void }

/** What can be done on the spot with a ship lying beside the player: sell her or pay off her men. */
export const ShoreDeal = ({ convoy, onSettle }: ShoreDealProps) => {
  const [asked, setAsked] = useState<'sell' | 'dismiss' | undefined>(undefined)
  const price = tradeInValue(convoy.ship)
  return (
    <div className="letter">
      <p>
        Корабель тут, поруч із тобою. Верф дасть за нього {formatDucats(price)} (половину ціни без
        ремонту).{convoyLoad(convoy.cargo) > 0 ? ' Вантаж спершу піде на ринок.' : ''}
      </p>
      <div className="flex flex-wrap gap-2">
        {asked ? (
          <>
            <button
              type="button"
              className={`min-h-11 whitespace-nowrap ${SEAL_BUTTON}`}
              onClick={() => {
                onSettle(asked)
                setAsked(undefined)
              }}
            >
              {asked === 'sell' ? `Так, продати за ${formatAmount(price)}` : 'Так, розпустити команду'}
            </button>
            <button type="button" className={`min-h-11 ${INK_BUTTON}`} onClick={() => setAsked(undefined)}>
              Ні
            </button>
          </>
        ) : (
          <>
            <button type="button" className={`min-h-11 ${INK_BUTTON}`} onClick={() => setAsked('sell')}>
              Продати
            </button>
            {convoy.captain && (
              <button type="button" className={`min-h-11 ${INK_BUTTON}`} onClick={() => setAsked('dismiss')}>
                Розпустити команду
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
