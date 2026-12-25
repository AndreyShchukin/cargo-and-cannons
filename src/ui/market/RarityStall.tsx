import type { ReactNode } from 'react'
import { PORTS, type PortId } from '../../data/ports.ts'
import { RELIC_IDS, RELICS, type RelicId } from '../../data/relics.ts'
import { relicPrice } from '../../engine/relics.ts'
import { ambergrisPrice, bestAmbergrisPort } from '../../engine/whale.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount, formatDucats } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { SELL_BUTTON } from '../theme.ts'
import { RelicArt } from '../treasure/RelicArt.tsx'
import { bestPortLine } from '../treasure/relicText.ts'
import { AmbergrisArt } from '../whale/AmbergrisArt.tsx'
import type { MarketSpotId } from './marketSpots.ts'
import { Merchant } from './Stall.tsx'

type FrameProps = { stall: MarketSpotId; portId: PortId; line: string; children: ReactNode }

/** The stall of a guest who only buys: the captain's rarities lie on his counter. */
const RarityStall = ({ stall, portId, line, children }: FrameProps) => (
  <section className="haggle is-rarity" aria-label={`Ятка: ${line}`}>
    <div className="haggle-stall">
      <div className="haggle-keeper">
        <Merchant stall={stall} portId={portId} className="haggle-figure" />
        <p className="haggle-speech" aria-live="polite">
          «{line}»
        </p>
      </div>
      <ul className="rarity-lots">{children}</ul>
    </div>
  </section>
)

type LotProps = { art: ReactNode; name: string; price: number; onSell: () => void }

const RarityLot = ({ art, name, price, onSell }: LotProps) => (
  <li className="rarity-lot">
    {art}
    {name}
    <button
      type="button"
      onClick={onSell}
      aria-label={`Продати: ${name}, ${formatDucats(price)}`}
      className={`inline-flex min-h-11 items-center gap-1.5 font-sans font-semibold whitespace-nowrap ${SELL_BUTTON}`}
    >
      Продати <Coin className="h-4 w-4" /> {formatAmount(price)}
    </button>
  </li>
)

type AntiquaryProps = { game: GameState; portId: PortId; onSell: (relic: RelicId) => void }

/** The antiquary, who comes out only for a captain with a relic to spare. */
export const AntiquaryStall = ({ game, portId, onSell }: AntiquaryProps) => {
  const spares = RELIC_IDS.filter((id) => game.spareRelics?.includes(id))
  const [first] = spares
  const line = first
    ? `Рідкісні речі! Дай роздивитися. ${spares.length === 1 ? bestPortLine(game, first) : ''}`.trim()
    : 'Більше нічого немає? Знайдеш іще, приходь.'
  return (
    <RarityStall stall="antiquary" portId={portId} line={line}>
      {spares.map((id) => {
        const count = (game.spareRelics ?? []).filter((each) => each === id).length
        return (
          <RarityLot
            key={id}
            art={<RelicArt id={id} />}
            name={`${RELICS[id].name}${count > 1 ? ` ×${count}` : ''}`}
            price={relicPrice(id, portId)}
            onSell={() => onSell(id)}
          />
        )
      })}
    </RarityStall>
  )
}

type ApothecaryProps = { game: GameState; portId: PortId; onSell: () => void }

/** The apothecary, who comes out only for a captain with ambergris. */
export const ApothecaryStall = ({ game, portId, onSell }: ApothecaryProps) => {
  const pounds = game.ambergris ?? 0
  const price = ambergrisPrice(portId)
  const best = bestAmbergrisPort(game.career.ports ?? [])
  const elsewhere =
    best === portId
      ? ' З відомих тобі портів тут платять найбільше.'
      : best && ambergrisPrice(best) > price
        ? ` Найдорожче з відомих портів: ${PORTS[best].name}, ${formatDucats(ambergrisPrice(best))}.`
        : ''
  return (
    <RarityStall
      stall="apothecary"
      portId={portId}
      line={pounds > 0 ? `Справжня амбра! Даю ${formatDucats(price)} за фунт.${elsewhere}` : 'Амбра хутко розійдеться на ліки й парфуми.'}
    >
      {pounds > 0 && (
        <RarityLot
          art={<AmbergrisArt />}
          name={`Амбра, фунтів: ${formatAmount(pounds)}`}
          price={pounds * price}
          onSell={onSell}
        />
      )}
    </RarityStall>
  )
}
