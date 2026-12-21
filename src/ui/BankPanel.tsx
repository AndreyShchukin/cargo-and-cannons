import { useState } from 'react'
import { BANKS, GRACE_DAYS, type BankPortId } from '../data/bank.ts'
import { daysToDue, drawable, nextSeasonDay, seasonRates, withdrawalFee } from '../engine/bank.ts'
import type { GameState } from '../state/game.ts'
import { BankerDesk } from './bank/BankerDesk.tsx'
import { BankHall } from './bank/BankHall.tsx'
import type { BankSpotId } from './bank/bankSpots.ts'
import { ContractChest } from './bank/ContractChest.tsx'
import { RateBoard } from './bank/RateBoard.tsx'
import { formatDays, formatDucats } from './format.ts'
import { Coin } from './GoodIcon.tsx'
import { BUY_BUTTON, INK_INPUT, LOSS_TEXT, SELL_BUTTON } from './theme.ts'

export type BankActions = {
  deposit: (amount: number) => void
  withdraw: (amount: number) => void
  signDeposit: (amount: number, days: number) => void
  borrow: (amount: number, days: number) => void
  repay: (id: number, amount: number) => void
}

type BankPanelProps = {
  game: GameState
  portId: BankPortId
  bankActions: BankActions
  /** The place in the hall the player stands at; left out while looking over the whole hall. */
  spot: BankSpotId | undefined
  onSpot: (spot: BankSpotId) => void
}

const CARD = 'flex flex-col gap-3 rounded-md border border-amber-900/30 bg-[#fbf5e4] p-3 shadow-sm'
const LABEL = 'text-xs tracking-wide text-stone-500 uppercase'
const NOTE = 'text-xs text-stone-500'

/**
 * The counting-house: first the painted hall, then the place the player walks
 * up to: the chalk board of rates, the banker who writes contracts, the chest
 * of sealed scrolls, and the vault that keeps money safe for nothing.
 */
export const BankPanel = ({ game, portId, bankActions, spot, onSpot }: BankPanelProps) => {
  const until = nextSeasonDay(game.day)
  const isShut = seasonRates(portId, game.day).isMoratorium
  const late = daysToDue(game.bank, game.day)
  return (
    <div className="flex flex-col gap-3 font-sans">
      {isShut && (
        <p className={`rounded border border-[#8a3a1e]/40 bg-[#8a3a1e]/5 p-2 text-sm ${LOSS_TEXT}`}>
          {BANKS[portId].name} оголосив мораторій: цього сезону не приймає вкладів, а дозрілі
          договори виплатить лише з дня {until}.
        </p>
      )}
      {late !== undefined && late < 0 && (
        <p className={`rounded border border-[#8a3a1e]/40 bg-[#8a3a1e]/5 p-2 text-sm ${LOSS_TEXT}`}>
          Позику прострочено на {formatDays(-late)}. Через{' '}
          {formatDays(Math.max(0, GRACE_DAYS + late))} люди банку заберуть майно.
        </p>
      )}
      {!spot && <BankHall game={game} portId={portId} onPick={onSpot} />}
      {spot === 'board' && <RateBoard game={game} portId={portId} />}
      {spot === 'banker' && <BankerDesk game={game} portId={portId} actions={bankActions} />}
      {spot === 'chest' && <ContractChest game={game} actions={bankActions} />}
      {spot === 'vault' && <SafekeepingCard game={game} portId={portId} actions={bankActions} />}
    </div>
  )
}

type HereProps = { game: GameState; actions: BankActions; portId: BankPortId }

const SafekeepingCard = ({ game, portId, actions }: HereProps) => {
  const { bank, player } = game
  const onDeposit = drawable(bank)
  const [text, setText] = useState('')
  const amount = toAmount(text)
  const fee = withdrawalFee(bank, portId, amount || onDeposit)
  return (
    <article className={`${CARD} max-w-xl`}>
      <header>
        <p className={LABEL}>На зберіганні · 0%</p>
        <p className="font-serif text-2xl font-bold text-stone-900 tabular-nums">
          {formatDucats(onDeposit)}
        </p>
        <p className={NOTE}>
          Не росте, зате не забере ні пірат, ні шторм, і зняти можна будь-коли. В іншому місті — зі
          збором за вексель.
        </p>
      </header>
      <AmountInput
        text={text}
        onChange={setText}
        label="Сума"
        maxOptions={[
          { label: 'весь гаманець', value: Math.floor(player.gold) },
          { label: 'усе зі зберігання', value: onDeposit },
        ]}
      />
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={amount <= 0 || amount > player.gold}
          onClick={() => {
            actions.deposit(amount)
            setText('')
          }}
          className={`whitespace-nowrap py-1.5! ${BUY_BUTTON}`}
        >
          Покласти
        </button>
        <button
          type="button"
          disabled={amount <= 0 || amount > onDeposit}
          onClick={() => {
            actions.withdraw(amount)
            setText('')
          }}
          className={`whitespace-nowrap py-1.5! ${SELL_BUTTON}`}
        >
          Зняти
        </button>
      </div>
      {onDeposit > 0 && amount <= onDeposit && (bank.depositShares || fee > 0) && (
        <p className={NOTE}>
          Спершу знімаються місцеві гроші, далі ті, що з найменшим збором. Збір за{' '}
          {formatDucats(amount || onDeposit)}: {formatDucats(fee)}.
        </p>
      )}
    </article>
  )
}

const toAmount = (text: string): number => {
  const value = Number(text)
  return Number.isInteger(value) && value > 0 ? value : 0
}

type AmountInputProps = {
  text: string
  onChange: (text: string) => void
  label: string
  maxOptions: readonly { label: string; value: number }[]
}

const AmountInput = ({ text, onChange, label, maxOptions }: AmountInputProps) => (
  <div className="flex flex-col gap-1.5">
    <label className="flex items-center gap-2">
      <Coin className="h-5 w-5 shrink-0" />
      <input
        type="number"
        min={1}
        step={1}
        inputMode="numeric"
        placeholder="сума"
        value={text}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        className={`h-9 w-full min-w-0 ${INK_INPUT}`}
      />
    </label>
    <div className="flex flex-wrap gap-1">
      {maxOptions.map((option) => (
        <button
          key={option.label}
          type="button"
          disabled={option.value <= 0}
          onClick={() => onChange(String(option.value))}
          className="rounded px-1.5 py-0.5 text-xs whitespace-nowrap text-stone-600 hover:bg-amber-900/10 disabled:opacity-40"
        >
          {option.label}: {formatDucats(option.value)}
        </button>
      ))}
    </div>
  </div>
)
