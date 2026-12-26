import { useState } from 'react'
import { JOURNAL_PAGE_IDS, PAGE_XP, type JournalPageId } from '../../data/oldQuarter.ts'
import { daysToPage } from '../../engine/saldana.ts'
import type { GameState } from '../../state/game.ts'
import { hasPage, isPageRead, pagesToRead } from '../../state/oldQuarter.ts'
import { saldanaNow } from '../../state/saldana.ts'
import { formatDays } from '../format.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { EMPTY_SCHOOL } from './ending/endingText.ts'
import { BUILDING_ART } from './islandArt.ts'
import { Panel, Quote } from './IslandParts.tsx'
import { RESIDENTS } from './islandText.ts'
import { JOURNAL_LINE, PAGE_TEXT, pageNumber, PLACE_TEXT } from './oldQuarterText.ts'
import { RoomPicture } from './RoomPicture.tsx'
import { useIsGone } from './whoIsLeft.ts'

const TEXT = 'text-[15px] leading-snug sm:text-base short:text-sm!'

type SchoolViewProps = {
  game: GameState
  onRead: (page: JournalPageId) => void
  onQuarter: () => void
}

/** The school: the founder's journal lies open, and Beatris reads out what the captain brings. */
export const SchoolView = ({ game, onRead, onQuarter }: SchoolViewProps) => {
  const read = JOURNAL_PAGE_IDS.filter((page) => isPageRead(game, page))
  const [open, setOpen] = useState<JournalPageId>(
    () => pagesToRead(game)[0] ?? read.at(-1) ?? 'belfry',
  )
  const isEmpty = useIsGone('beatris')
  return (
    <Panel
      isWide
      title={isEmpty ? 'Порожня школа' : 'Школа'}
      picture={<RoomPicture art={BUILDING_ART.school} who="beatris" />}
    >
      <Quote
        line={{ text: JOURNAL_LINE[read.length] ?? '', who: RESIDENTS.beatris }}
        className="short:hidden"
      />
      {isEmpty && <p className={TEXT}>{EMPTY_SCHOOL}</p>}
      <div role="group" aria-label="Сторінки журналу" className="grid grid-cols-6 gap-1.5">
        {JOURNAL_PAGE_IDS.map((page) => (
          <PageTab
            key={page}
            page={page}
            isOpen={open === page}
            isFound={hasPage(game, page)}
            isRead={read.includes(page)}
            onOpen={() => setOpen(page)}
          />
        ))}
      </div>
      <JournalPage
        key={open}
        game={game}
        page={open}
        onRead={() => onRead(open)}
        onQuarter={onQuarter}
      />
    </Panel>
  )
}

type PageTabProps = {
  page: JournalPageId
  isOpen: boolean
  isFound: boolean
  isRead: boolean
  onOpen: () => void
}

/** A leaf of the journal: missing, brought but unread (sealed), or read. */
const PageTab = ({ page, isOpen, isFound, isRead, onOpen }: PageTabProps) => (
  <button
    type="button"
    aria-pressed={isOpen}
    aria-label={`Сторінка ${pageNumber(page)}, ${isRead ? 'прочитана' : isFound ? 'чекає' : 'не знайдена'}`}
    onClick={onOpen}
    className={`relative flex h-14 items-center justify-center border-2 font-serif text-xl font-bold outline-none focus-visible:ring-4 focus-visible:ring-[#e8c66e] short:h-11 ${
      isFound
        ? 'bg-[#e6d3a2] text-[#33241a] shadow-sm'
        : 'border-dashed bg-transparent text-stone-500'
    } ${isOpen ? 'border-[#5a3a20]' : 'border-[#b89a6a]'}`}
  >
    {pageNumber(page)}
    {isFound && !isRead && (
      <span className="absolute -top-1.5 -right-1 h-4 w-4 rounded-full border-2 border-[#5a2418] bg-[#8a3a1e]" />
    )}
  </button>
)

type JournalPageProps = {
  game: GameState
  page: JournalPageId
  onRead: () => void
  onQuarter: () => void
}

const JournalPage = ({ game, page, onRead, onQuarter }: JournalPageProps) => {
  const { title, lines } = PAGE_TEXT[page]
  const isEmpty = useIsGone('beatris')
  if (isPageRead(game, page))
    return (
      <section
        aria-label={`Сторінка ${pageNumber(page)}`}
        className="flex flex-col gap-1.5 border border-[#8a6a3c] bg-[#e6d3a2] px-3.5 py-2.5 font-serif text-[#33241a] shadow-inner"
      >
        <h3 className="font-bold">{title}</h3>
        {lines.map((line) => (
          <p key={line} className={`${TEXT} italic`}>
            {line}
          </p>
        ))}
      </section>
    )
  if (hasPage(game, page))
    return (
      <>
        <p className={TEXT}>
          Сторінка {pageNumber(page)}, «{title}».
          {!isEmpty && ' Беатріс розгладила її й чекає, доки всі сядуть.'}
        </p>
        <button
          type="button"
          onClick={onRead}
          className={`${SEAL_BUTTON} mt-auto min-h-11 w-full whitespace-nowrap`}
        >
          Прочитати, +{PAGE_XP} досвіду
        </button>
      </>
    )
  if (page === 'deal') return <p className={TEXT}>{dealNote(game)}</p>
  return (
    <>
      <p className={TEXT}>
        Цієї сторінки ще немає. Шукай її в старому кварталі: {PLACE_TEXT[page].name}.
      </p>
      <button
        type="button"
        onClick={onQuarter}
        className={`${INK_BUTTON} mt-auto min-h-11 w-full whitespace-nowrap`}
      >
        До старого кварталу
      </button>
    </>
  )
}

/** Where the sixth page is while nobody can read it. */
const dealNote = (game: GameState): string => {
  const saldana = saldanaNow(game)
  const days = saldana && daysToPage(saldana, game.day)
  return days === undefined
    ? 'Останню сторінку вирвали давно, і в кварталі її немає. Може, вона в чиємусь архіві.'
    : `Шосту сторінку Беатріс складає з уривків. Ще ${formatDays(days)}, якщо чайки не вкрадуть котрийсь.`
}
