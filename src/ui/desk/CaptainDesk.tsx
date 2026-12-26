import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { GOODS } from '../../data/goods.ts'
import { PORT_IDS, PORTS, type PortId } from '../../data/ports.ts'
import { dailyBudget, type BudgetLine } from '../../engine/budget.ts'
import { ERRAND_FAILURE_PENALTY, MAX_ERRANDS, type Errand } from '../../engine/errands.ts'
import { fareOn, standingFor, type Passage } from '../../engine/passengers.ts'
import { openTips, openWager } from '../../state/bar.ts'
import type { GameState } from '../../state/game.ts'
import { courseOf } from '../board/errandCourse.ts'
import { gistOf, headingOf, partyAbout, partyGreeting, partyKind, wordingOf } from '../board/boardText.ts'
import { NoticeArt } from '../board/NoticeArt.tsx'
import { PartyFigures } from '../board/PartyFigures.tsx'
import { daysLeftText, URGENT_DAYS } from '../errandReport.ts'
import { formatAmount, formatDays, formatDucats, formatPeople, formatSignedDucats } from '../format.ts'
import { Coin } from '../GoodIcon.tsx'
import { quoted } from '../hiring/talkText.ts'
import { CourseButton } from '../holdings/CourseButton.tsx'
import { SeaChart } from '../SeaChart.tsx'
import { GAIN_TEXT, LOSS_TEXT } from '../theme.ts'
import { AccountBook } from './AccountBook.tsx'
import { BagArt, BookArt, CoinHeap, MoneyChestArt, MugArt, ScalesArt } from './DeskArt.tsx'
import { errandPort, isSameSpot, leanOf, PAPER_NAMES, sumsOf, type DeskSpot } from './deskView.ts'
import '../board/board.css'
import '../hold/hold.css'
import './desk.css'

type CaptainDeskProps = {
  game: GameState
  /** What the captain came to the table for. */
  initialSpot: DeskSpot
  onGoTo: (portId: PortId) => void
}

const errandsOf = ({ player }: GameState): readonly Errand[] => player.errands ?? []
const partiesOf = ({ player }: GameState): readonly Passage[] => player.passengers ?? []

const isOnTable = (game: GameState, spot: DeskSpot): boolean => {
  if (spot.kind === 'errand') return errandsOf(game).some(({ id }) => id === spot.id)
  if (spot.kind === 'party') return partiesOf(game).some(({ id }) => id === spot.id)
  if (spot.kind === 'bar') return hasBarNote(game)
  return true
}

const hasBarNote = (game: GameState): boolean =>
  openWager(game) !== undefined || openTips(game).length > 0

/** The captain's table: accounts, money and promises, each thing on it to be picked up. */
export const CaptainDesk = ({ game, initialSpot, onGoTo }: CaptainDeskProps) => {
  const [chosen, setChosen] = useState<DeskSpot>(initialSpot)
  // A paper handed in or a party gone ashore while the table is open leaves the bag to look at.
  const spot: DeskSpot = isOnTable(game, chosen) ? chosen : { kind: 'bag' }
  const view = useRef<HTMLDivElement>(null)
  const pickedId = 'id' in spot ? spot.id : spot.kind
  // On a low screen the table gives way to the words: what was picked up stays in sight.
  useEffect(() => {
    view.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [pickedId])
  const { costs, income, net } = dailyBudget(game)
  const out = totalOf(costs)
  const back = totalOf(income)
  const errands = errandsOf(game)
  const parties = partiesOf(game)
  const thing = (own: DeskSpot) => ({
    isPicked: isSameSpot(own, spot),
    onPick: () => setChosen(own),
  })
  return (
    <div className="desk">
      <div className="desk-inner">
        <div className="desk-view" ref={view}>
          <div className="desk-top">
            <Thing {...thing({ kind: 'book' })} name="Книга" about="усі записи">
              <BookArt />
            </Thing>
            <Thing
              {...thing({ kind: 'scales' })}
              name="За день"
              about={formatSigned(net)}
              tone={net < 0 ? 'bad' : 'good'}
            >
              <ScalesArt lean={leanOf(out, back)} costs={out} income={back} />
            </Thing>
            <Thing {...thing({ kind: 'chest' })} name="Гроші" about={formatAmount(game.player.gold)}>
              <MoneyChestArt amount={game.player.gold} />
            </Thing>
            <Thing {...thing({ kind: 'bag' })} name="Сумка" about={`${errands.length} з ${MAX_ERRANDS}`}
              hint="доручення">
              <BagArt />
            </Thing>
            {errands.map((errand) => {
              const daysLeft = errand.dueDay - game.day
              return (
                <Thing
                  key={errand.id}
                  {...thing({ kind: 'errand', id: errand.id })}
                  name={PAPER_NAMES[errand.kind]}
                  about={daysLeftText(daysLeft)}
                  hint={gistOf(errand)}
                  tone={daysLeft <= URGENT_DAYS ? 'bad' : undefined}
                >
                  <span className="desk-paper">
                    <NoticeArt errand={errand} />
                  </span>
                </Thing>
              )
            })}
            {parties.map((passage) => {
              const daysLeft = passage.dueDay - game.day
              return (
                <Thing
                  key={passage.id}
                  {...thing({ kind: 'party', id: passage.id })}
                  name={PORTS[passage.to].name}
                  about={daysLeft < 0 ? 'запізнення' : formatDays(daysLeft)}
                  hint={`пасажири, ${formatPeople(passage.count)}`}
                  tone={daysLeft < 0 ? 'bad' : undefined}
                >
                  <PartyMedal passage={passage} />
                </Thing>
              )
            })}
            {hasBarNote(game) && (
              <Thing {...thing({ kind: 'bar' })} name="Шинквас" about="домовлено">
                <MugArt />
              </Thing>
            )}
          </div>
        </div>
        <div className="desk-told" key={pickedId}>
          <Told game={game} spot={spot} costs={costs} income={income} net={net} onGoTo={onGoTo} />
        </div>
      </div>
    </div>
  )
}

const totalOf = (lines: readonly BudgetLine[]): number =>
  lines.reduce((sum, { amount }) => sum + amount, 0)

const formatSigned = (value: number): string =>
  `${value < 0 ? '−' : '+'}${formatAmount(Math.abs(value))}`

type ThingProps = {
  isPicked: boolean
  onPick: () => void
  name: string
  about: string
  /** More for those who hear the table and do not see it. */
  hint?: string
  tone?: 'bad' | 'good' | undefined
  children: ReactNode
}

/** One thing on the table, with a brass plate under it. */
const Thing = ({ isPicked, onPick, name, about, hint, tone, children }: ThingProps) => (
  <button
    type="button"
    className="desk-thing"
    aria-pressed={isPicked}
    aria-label={[name, hint, about].filter(Boolean).join(', ')}
    onClick={onPick}
  >
    {children}
    <span className="desk-plate">
      <b>{name}</b>
      <span className={tone && `is-${tone}`}>{about}</span>
    </span>
  </button>
)

/** Where the party came aboard, which its id begins with: that port dresses them. */
const metIn = ({ id, to }: Passage): PortId =>
  PORT_IDS.find((portId) => id.startsWith(`${portId}-`)) ?? to

const PartyMedal = ({ passage }: { passage: Passage }) => (
  <span className="desk-medal">
    <PartyFigures portId={metIn(passage)} party={passage.id} count={1} isSmall />
  </span>
)

type ToldProps = {
  game: GameState
  spot: DeskSpot
  costs: readonly BudgetLine[]
  income: readonly BudgetLine[]
  net: number
  onGoTo: (portId: PortId) => void
}

const Told = ({ game, spot, costs, income, net, onGoTo }: ToldProps) => {
  switch (spot.kind) {
    case 'book':
      return <AccountBook ledger={game.ledger ?? []} />
    case 'scales':
      return <DayWeighed costs={costs} income={income} net={net} />
    case 'chest':
      return <Money game={game} />
    case 'bag':
      return <Bag game={game} />
    case 'bar':
      return <BarNote game={game} />
    case 'errand': {
      const errand = errandsOf(game).find(({ id }) => id === spot.id)
      return errand ? <Paper game={game} errand={errand} onGoTo={onGoTo} /> : null
    }
    case 'party': {
      const passage = partiesOf(game).find(({ id }) => id === spot.id)
      return passage ? <Party game={game} passage={passage} onGoTo={onGoTo} /> : null
    }
  }
}

type PileProps = {
  label: string
  amount: number
  sign?: string
  isDebt?: boolean | undefined
  isPicked: boolean
  onPick: () => void
}

/** One sum as a pile of coins with its name; touched, it tells the rest. */
const Pile = ({ label, amount, sign = '', isDebt = false, isPicked, onPick }: PileProps) => (
  <button type="button" className="desk-pile" aria-pressed={isPicked} onClick={onPick}>
    <CoinHeap amount={Math.abs(amount)} isDebt={isDebt} />
    <b className={isDebt || sign === '−' ? LOSS_TEXT : sign ? GAIN_TEXT : ''}>
      {sign}
      {formatAmount(Math.abs(amount))}
    </b>
    <span>{label}</span>
  </button>
)

const DayWeighed = ({ costs, income, net }: Pick<ToldProps, 'costs' | 'income' | 'net'>) => {
  const [picked, setPicked] = useState<string | undefined>(undefined)
  const sides = [
    { id: 'out', title: 'Щодня йде', lines: costs, sign: '−', empty: 'Нічого.' },
    {
      id: 'in',
      title: 'Щодня приходить, приблизно',
      lines: income,
      sign: '+',
      empty: 'Поки нічого: заробляє тільки твоя торгівля.',
    },
  ] as const
  // Fleet costs and fleet earnings go by one name, so the side is part of the key.
  const line = sides
    .flatMap(({ id, lines }) => lines.map((each) => ({ key: `${id}/${each.label}`, ...each })))
    .find(({ key }) => key === picked)
  return (
    <>
      <h4>
        За день{' '}
        <span className={net < 0 ? LOSS_TEXT : GAIN_TEXT}>{formatSignedDucats(net)}</span>
      </h4>
      {sides.map(({ id, title, lines, sign, empty }) => (
        <section key={id}>
          <h5>{title}</h5>
          {lines.length === 0 ? (
            <p>{empty}</p>
          ) : (
            <div className="desk-piles">
              {lines.map(({ label, amount }) => {
                const key = `${id}/${label}`
                const own = amount < 0 ? '−' : sign
                return (
                  <Pile
                    key={key}
                    label={label}
                    amount={amount}
                    sign={own}
                    isPicked={key === picked}
                    onPick={() => setPicked(key === picked ? undefined : key)}
                  />
                )
              })}
            </div>
          )}
        </section>
      ))}
      <p aria-live="polite" className="desk-note">
        {line
          ? `${line.label}: ${formatDucats(Math.abs(line.amount))} на день${line.note ? `, ${line.note}` : ''}.`
          : 'Без твоєї власної торгівлі. Майстерні складають товар у склад, а гроші за нього приходять, коли його продаси ти чи управитель.'}
      </p>
    </>
  )
}

const Money = ({ game }: { game: GameState }) => {
  const sums = sumsOf(game)
  const [picked, setPicked] = useState('Гаманець')
  const sum = sums.find(({ label }) => label === picked) ?? sums[0]
  return (
    <>
      <h4>Гроші зараз</h4>
      <div className="desk-piles">
        {sums.map(({ label, amount, isDebt }) => (
          <Pile
            key={label}
            label={label}
            amount={amount}
            isDebt={isDebt}
            isPicked={label === sum?.label}
            onPick={() => setPicked(label)}
          />
        ))}
      </div>
      {sum && (
        <p aria-live="polite" className="desk-note">
          {sum.label}: {formatDucats(sum.amount)}. {sum.note}
        </p>
      )}
    </>
  )
}

const Bag = ({ game }: { game: GameState }) => {
  const errands = errandsOf(game).length
  const people = partiesOf(game).reduce((sum, { count }) => sum + count, 0)
  return (
    <>
      <h4>Сумка з дорученнями</h4>
      <p>
        {errands === 0
          ? 'Доручень немає. Їх дає посланець магістрату в таверні будь-якого порту.'
          : `Доручень ${errands} з ${MAX_ERRANDS}. Торкни папір, щоб прочитати.`}{' '}
        {people === 0
          ? 'На борту пасажирів немає, їх беруть у таверні.'
          : `Пасажирів на борту: ${formatAmount(people)}.`}
      </p>
      <p className="desk-note">
        Не встигнеш з дорученням, і репутація впаде на {ERRAND_FAILURE_PENALTY}, а за недовезений
        казенний вантаж стягнуть його вартість. Пасажири за кожен день запізнення платять на десяту
        частину менше.
      </p>
    </>
  )
}

type PaperProps = { game: GameState; errand: Errand; onGoTo: (portId: PortId) => void }

const Paper = ({ game, errand, onGoTo }: PaperProps) => {
  const course = useMemo(() => courseOf(errand), [errand])
  const daysLeft = errand.dueDay - game.day
  const end = errandPort(errand)
  const isGathered = errand.kind === 'supply' || errand.kind === 'contract'
  return (
    <>
      <h4>
        {headingOf(errand)} <small>магістрат, {PORTS[errand.from].name}</small>
      </h4>
      {course && (
        <div className="desk-chart">
          <SeaChart stops={course} isSmall />
        </div>
      )}
      <p>{wordingOf(errand)}</p>
      {isGathered && (
        <p>
          У трюмі {formatAmount(game.player.cargo[errand.goodId].quantity)} з {errand.quantity}.
        </p>
      )}
      <Terms
        pay={errand.reward}
        term={daysLeftText(daysLeft)}
        isUrgent={daysLeft <= URGENT_DAYS}
      />
      {end && <CourseButton game={game} portId={end} onGoTo={onGoTo} />}
    </>
  )
}

type PartyProps = { game: GameState; passage: Passage; onGoTo: (portId: PortId) => void }

const Party = ({ game, passage, onGoTo }: PartyProps) => {
  const daysLeft = passage.dueDay - game.day
  return (
    <>
      <div className="desk-speaker">
        <PartyMedal passage={passage} />
        <div>
          <h4>
            {partyKind(passage).name} <small>{partyAbout(passage)}</small>
          </h4>
          <p className="font-serif italic">{quoted(partyGreeting(passage, true, game.day))}</p>
        </div>
      </div>
      <Terms
        pay={fareOn(passage, game.day)}
        term={daysLeft < 0 ? `запізнення ${formatDays(-daysLeft)}` : formatDays(daysLeft)}
        isUrgent={daysLeft < 0}
        standing={daysLeft < 0 ? undefined : standingFor(passage)}
      />
      <CourseButton game={game} portId={passage.to} onGoTo={onGoTo} />
    </>
  )
}

type TermsProps = { pay: number; term: string; isUrgent: boolean; standing?: number | undefined }

const Terms = ({ pay, term, isUrgent, standing }: TermsProps) => (
  <dl className="desk-terms">
    <div>
      <dt>Плата</dt>
      <dd>
        <Coin className="inline h-4 w-4 align-[-3px]" /> {formatAmount(pay)}
      </dd>
    </div>
    <div>
      <dt>Строк</dt>
      <dd className={isUrgent ? LOSS_TEXT : ''}>{term}</dd>
    </div>
    {standing !== undefined && (
      <div>
        <dt>Репутація</dt>
        <dd>+{standing}</dd>
      </div>
    )}
  </dl>
)

/** What was agreed at taverns' bars: the running bet and the words paid for. */
const BarNote = ({ game }: { game: GameState }) => {
  const wager = openWager(game)
  return (
    <>
      <h4>Із шинквасу</h4>
      {wager && (
        <p>
          Заклад: {PORTS[wager.portId].name} до дня {wager.by}. Виграш {formatDucats(wager.win)}{' '}
          віддасть тамтешній господар таверни.
        </p>
      )}
      {openTips(game).map(({ portId, goodId, from, until }) => (
        <p key={`${portId}:${from}`}>
          {PORTS[portId].name}: {game.day < from ? `з дня ${from} ` : ''}до дня {until} дорого
          купують {GOODS[goodId].name.toLowerCase()}.
        </p>
      ))}
    </>
  )
}
