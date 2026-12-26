import { useState } from 'react'
import { MAX_NAME_LENGTH } from '../../data/captain.ts'
import type { ApiError } from '../../net/regattaApi.ts'
import { formatAmount } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { INK_BUTTON, LOSS_TEXT, SEAL_BUTTON } from '../theme.ts'
import { Medal } from './RegattaParts.tsx'
import type { SharedView } from './useSharedTable.ts'

const ERRORS: Partial<Record<ApiError | 'offline', string>> = {
  offline: 'Немає зв’язку зі спільною таблицею. Заїзди збережено, вони надішлються пізніше.',
  'bad-name': 'Таке ім’я не підійде. Потрібно від 2 до 24 літер, без лайки.',
  'too-many': 'Забагато спроб поспіль. Зачекай хвилину.',
}
const OTHER_ERROR = 'Спільна таблиця зараз не відповідає. Заїзди збережено.'

/** Every captain's best race this week, and the way in for one who is not there yet. */
export const SharedTablePanel = ({ view, wantedName }: { view: SharedView; wantedName: string }) => {
  const { table, isBusy, error, name } = view
  return (
    <>
      {table && table.rows.length > 0 && (
        <ol className="flex shrink-0 flex-col">
          {table.rows.map(({ place, name, score, isMine }, i) => {
            const isApart = i > 0 && place - (table.rows[i - 1]?.place ?? 0) > 1
            return (
              <li
                key={place}
                aria-current={isMine ? 'true' : undefined}
                className={`flex min-h-11 items-center gap-2.5 px-2 ${
                  isMine ? 'rounded bg-[#5a3a1c] text-amber-100' : ''
                } ${i === 0 ? '' : isApart ? 'border-t-2 border-dotted border-[#8a6440]/60' : 'border-t border-[#8a6440]/25'}`}
              >
                <Medal place={place} />
                <span className="min-w-0 flex-1 truncate text-base font-semibold">
                  {isMine ? `Ти, ${name}` : name}
                </span>
                <span className="flex items-center gap-1 font-sans text-[15px] font-semibold tabular-nums">
                  <Coin className="h-4 w-4" />
                  {formatAmount(score)}
                </span>
              </li>
            )
          })}
        </ol>
      )}
      {table && table.rows.length === 0 && (
        <p className="text-[15px] leading-5 text-stone-600 italic">
          Цього тижня ще ніхто не фінішував. Перше місце вільне.
        </p>
      )}
      {!table && isBusy && (
        <p role="status" className="text-[15px] text-stone-600 italic">
          Читаємо таблицю…
        </p>
      )}
      {error && (
        <div role="alert" className="flex items-center gap-3">
          <p className={`flex-1 text-[15px] leading-5 ${LOSS_TEXT}`}>{ERRORS[error] ?? OTHER_ERROR}</p>
          {error !== 'bad-name' && (
            <button type="button" disabled={isBusy} onClick={view.retry} className={`${INK_BUTTON} min-h-11`}>
              Ще раз
            </button>
          )}
        </div>
      )}
      {name !== undefined && table && !table.rows.some(({ isMine }) => isMine) && (
        <p role="status" className="text-[15px] leading-5">
          Тебе записано як <b>{name}</b>. Місце з’явиться після першого фінішу.
        </p>
      )}
      {name === undefined ? <JoinForm view={view} wantedName={wantedName} /> : <LeaveButton view={view} />}
    </>
  )
}

const JoinForm = ({ view, wantedName }: { view: SharedView; wantedName: string }) => {
  const [name, setName] = useState(wantedName)
  return (
    <form
      className="flex shrink-0 flex-col gap-1.5"
      onSubmit={(event) => {
        event.preventDefault()
        void view.join(name)
      }}
    >
      <label htmlFor="regatta-name" className="text-[15px] font-bold">
        Твоє ім’я в таблиці
      </label>
      <div className="flex gap-2">
        <input
          id="regatta-name"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
          className="min-h-11 min-w-0 flex-1 rounded border border-[#8a6440]/60 bg-[#fbf3dc] px-3 text-base"
        />
        <button
          type="submit"
          disabled={view.isBusy || name.trim().length < 2}
          className={`${SEAL_BUTTON} min-h-11 whitespace-nowrap`}
        >
          Записатися
        </button>
      </div>
      <small className="font-sans text-[13px] leading-4 text-stone-600">
        Ім’я та рахунок побачать усі гравці. Пошта й пароль не потрібні.
      </small>
    </form>
  )
}

const LeaveButton = ({ view }: { view: SharedView }) => {
  const [isAsking, setAsking] = useState(false)
  return (
    <button
      type="button"
      disabled={view.isBusy}
      onClick={() => (isAsking ? void view.leave() : setAsking(true))}
      onBlur={() => setAsking(false)}
      className="min-h-11 self-start font-sans text-[13px] text-stone-600 underline"
    >
      {isAsking ? 'Точно вилучити ім’я та всі заїзди?' : 'Вийти зі спільної таблиці'}
    </button>
  )
}
