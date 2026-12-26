import { useEffect, useRef, type ReactNode } from 'react'
import { RelicArt } from '../treasure/RelicArt.tsx'
import { achievement } from '../../data/achievements.ts'
import { AchievementSeal } from '../achievements/AchievementSeal.tsx'
import { SkillIcon } from '../map/SkillIcons.tsx'
import { INK_BUTTON } from '../theme.ts'
import { ArticleIcon } from './ArticleIcon.tsx'
import { HeadPicture, Thumbnail } from './ArticlePicture.tsx'
import { CHAPTER_LIST, CHAPTERS, findArticle } from './chapters.ts'
import type { Article, ArticleRef, Chapter, ChapterId } from './types.ts'

/** Where the book lies open: a chapter, the article marked in it, and whether a phone shows the article. */
export type Place = { chapter: ChapterId; article: string; isReading: boolean }

type EncyclopediaBookProps = {
  /** The open page, or nothing for the contents. Whoever keeps it reopens the book where it was left. */
  place: Place | undefined
  onTurn: (place: Place | undefined) => void
  /** `byKeyboard` tells the cabin to give the focus back to the book on the desk. */
  onClose: (byKeyboard: boolean) => void
}

/**
 * The encyclopedia over the cabin or the game: its contents as picture cards, then a
 * chapter with the list on the left and the article on the right. On an
 * upright phone the list and the article take turns.
 */
export const EncyclopediaBook = ({ place, onTurn, onClose }: EncyclopediaBookProps) => {
  const dialog = useRef<HTMLDivElement>(null)
  useEffect(() => dialog.current?.focus(), [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // Caught on its way down, so the port or a card under the book does not close with it.
      event.stopPropagation()
      event.preventDefault()
      onClose(true)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const openChapter = (chapter: ChapterId) =>
    onTurn({ chapter, article: CHAPTERS[chapter].articles[0]?.id ?? '', isReading: false })
  const openArticle = ({ chapter, article }: ArticleRef) =>
    onTurn({ chapter, article, isReading: true })

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 sm:p-4 short:p-0"
      onClick={() => onClose(false)}
      role="presentation"
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-label="Енциклопедія"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="flex h-full w-full max-w-6xl flex-col overflow-hidden bg-[#f4e9cc] pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] font-sans text-stone-800 shadow-2xl outline-none select-text sm:max-h-[860px] sm:rounded-xl sm:border sm:border-amber-900/50 short:max-w-none short:rounded-none short:border-0"
      >
        <header className="flex shrink-0 items-center gap-2 border-b border-amber-900/25 px-3 py-2 sm:px-4 short:py-1">
          {place && (
            <BackButton
              place={place}
              onList={() => onTurn({ ...place, isReading: false })}
              onContents={() => onTurn(undefined)}
            />
          )}
          <h2 className="min-w-0 flex-1 truncate font-serif text-xl font-bold text-[#5a3a1c]">
            {place ? CHAPTERS[place.chapter].name : 'Енциклопедія'}
          </h2>
          <button
            type="button"
            onClick={(event) => onClose(event.detail === 0)}
            aria-label="Закрити"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-3xl leading-none text-stone-600 hover:bg-amber-900/10 hover:text-stone-900"
          >
            ×
          </button>
        </header>
        {place ? (
          <>
            <ChapterTabs current={place.chapter} onOpen={openChapter} />
            <OpenChapter place={place} onOpen={openArticle} />
          </>
        ) : (
          <Contents onOpen={openChapter} />
        )}
      </div>
    </div>
  )
}

type BackButtonProps = { place: Place; onList: () => void; onContents: () => void }

/** Back a step: on an upright phone from the article to its list, everywhere else to the contents. */
const BackButton = ({ place, onList, onContents }: BackButtonProps) => {
  const look = `${INK_BUTTON} min-h-11 shrink-0 whitespace-nowrap`
  return (
    <>
      {place.isReading && (
        <button type="button" onClick={onList} className={`${look} md:hidden landscape:hidden`}>
          ← Список
        </button>
      )}
      <button
        type="button"
        onClick={onContents}
        className={`${look} ${place.isReading ? 'hidden md:block landscape:block' : ''}`}
      >
        ← Зміст
      </button>
    </>
  )
}

const Contents = ({ onOpen }: { onOpen: (chapter: ChapterId) => void }) => (
  <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3 sm:p-6 short:p-3">
    <p className="mb-4 text-center font-serif text-stone-600 italic short:hidden">
      Усе, що варто знати капітанові. Обери розділ.
    </p>
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:flex-1 md:auto-rows-fr md:grid-cols-3 landscape:flex-1 landscape:auto-rows-fr landscape:grid-cols-5">
      {CHAPTER_LIST.map((chapter) => (
        <li
          key={chapter.id}
          className="flex last:col-span-2 md:last:col-span-1 landscape:last:col-span-1"
        >
          <ChapterCard chapter={chapter} onOpen={() => onOpen(chapter.id)} />
        </li>
      ))}
    </ul>
  </div>
)

const ChapterCard = ({ chapter, onOpen }: { chapter: Chapter; onOpen: () => void }) => (
  <button
    type="button"
    onClick={onOpen}
    className="flex w-full flex-col items-center justify-center gap-1 rounded-xl border border-amber-900/25 bg-[#fbf5e4] p-3 text-center shadow-sm transition-[box-shadow,border-color] hover:border-amber-900/60 hover:shadow-md sm:p-5 short:p-2"
  >
    <Thumbnail
      picture={chapter.picture}
      className="h-20 w-20 sm:h-28 sm:w-28 lg:h-36 lg:w-36 short:h-16 short:w-16"
    />
    <span className="mt-1 font-serif text-lg leading-tight font-bold text-stone-900 short:text-base">
      {chapter.name}
    </span>
    <span className="text-[13px] leading-snug text-stone-600 short:hidden">{chapter.note}</span>
    <span className="mt-auto pt-1 text-xs text-stone-600 md:mt-0">
      Статей: {chapter.articles.length}
    </span>
  </button>
)

type ChapterTabsProps = { current: ChapterId; onOpen: (chapter: ChapterId) => void }

/** The other chapters a click away, where the window is roomy enough. */
const ChapterTabs = ({ current, onOpen }: ChapterTabsProps) => (
  <nav
    aria-label="Розділи"
    className="hidden shrink-0 gap-1 border-b border-amber-900/25 bg-[#ecdcb4] px-3 pt-2 lg:flex short:hidden"
  >
    {CHAPTER_LIST.map((chapter) => (
      <button
        key={chapter.id}
        type="button"
        onClick={() => onOpen(chapter.id)}
        aria-current={chapter.id === current}
        className={`flex min-h-11 flex-auto items-center justify-center gap-1.5 rounded-t-lg px-2 whitespace-nowrap text-sm font-semibold ${
          chapter.id === current
            ? 'bg-[#f4e9cc] text-stone-900 shadow-[0_-1px_3px_rgba(90,58,28,.25)]'
            : 'text-stone-600 hover:bg-[#f4e9cc]/60'
        }`}
      >
        <Thumbnail picture={chapter.picture} className="h-6 w-6 shrink-0" />
        {chapter.name}
      </button>
    ))}
  </nav>
)

type OpenChapterProps = { place: Place; onOpen: (to: ArticleRef) => void }

const OpenChapter = ({ place, onOpen }: OpenChapterProps) => {
  const chapter: Chapter = CHAPTERS[place.chapter]
  const article = findArticle(place)
  return (
    <div className="flex min-h-0 flex-1">
      <ArticleList chapter={chapter} place={place} onOpen={onOpen} />
      {article && (
        <div
          // A fresh page for every article, so it opens at the top.
          key={`${place.chapter}/${article.id}`}
          className={`min-w-0 flex-1 overflow-y-auto overscroll-contain ${place.isReading ? '' : 'hidden md:block landscape:block'}`}
        >
          <ArticlePage article={article} onOpen={onOpen} />
        </div>
      )}
    </div>
  )
}

type ArticleListProps = { chapter: Chapter; place: Place; onOpen: (to: ArticleRef) => void }

const ArticleList = ({ chapter, place, onOpen }: ArticleListProps) => {
  const marked = useRef<HTMLButtonElement>(null)
  // Keep the open article in sight when a link jumps to it or the list comes back.
  useEffect(() => {
    marked.current?.scrollIntoView({ block: 'nearest' })
  }, [place.chapter, place.article, place.isReading])
  const groups = [...new Set(chapter.articles.map(({ group }) => group))]
  return (
    <nav
      aria-label={chapter.name}
      className={`w-full shrink-0 overflow-y-auto overscroll-contain border-amber-900/25 p-2 md:block md:w-72 md:border-r landscape:block landscape:w-60 landscape:border-r landscape:lg:w-72 ${place.isReading ? 'hidden' : ''}`}
    >
      {groups.map((group) => (
        <section key={group ?? ''} className="mb-2">
          {group && (
            <h3 className="px-2 pt-2 pb-1 text-xs font-semibold tracking-wide text-stone-500 uppercase">
              {group}
            </h3>
          )}
          <ul className="flex flex-col gap-1">
            {chapter.articles
              .filter((article) => article.group === group)
              .map((article) => {
                const isMarked = article.id === place.article
                return (
                  <li key={article.id}>
                    <button
                      ref={isMarked ? marked : undefined}
                      type="button"
                      onClick={() => onOpen({ chapter: chapter.id, article: article.id })}
                      aria-current={isMarked}
                      className={`flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left ${
                        isMarked
                          ? 'md:bg-amber-900/15 landscape:bg-amber-900/15'
                          : 'hover:bg-amber-900/8'
                      }`}
                    >
                      <Thumbnail picture={article.picture} className="h-11 w-11 shrink-0" />
                      <span className="flex min-w-0 flex-col">
                        <span className="font-serif leading-tight font-bold text-stone-900">
                          {article.name}
                        </span>
                        <span className="truncate text-[13px] text-stone-600">{article.note}</span>
                      </span>
                      <span
                        className="ml-auto text-lg text-stone-400 md:hidden landscape:hidden"
                        aria-hidden="true"
                      >
                        ›
                      </span>
                    </button>
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
    </nav>
  )
}

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2">
    <h4 className="text-xs font-semibold tracking-wide text-stone-500 uppercase">{title}</h4>
    {children}
  </section>
)

type ArticlePageProps = { article: Article; onOpen: (to: ArticleRef) => void }

const ArticlePage = ({ article, onOpen }: ArticlePageProps) => (
  <article className="mx-auto flex max-w-3xl flex-col gap-5 p-4 pb-8 sm:p-6">
    <HeadPicture picture={article.picture} />
    <header>
      <h3 className="font-serif text-3xl leading-tight font-bold text-stone-900">{article.name}</h3>
      <p className="mt-1.5 text-base leading-relaxed text-stone-700">{article.about}</p>
    </header>

    {article.stats.length > 0 && (
      <dl
        className={`grid grid-cols-2 gap-2 ${article.stats.length === 4 ? 'sm:grid-cols-4' : article.stats.length === 2 ? '' : 'sm:grid-cols-3'}`}
      >
        {article.stats.map((stat) => (
          <div
            key={stat.label}
            className="flex items-center gap-2.5 rounded-lg border border-amber-900/15 bg-[#fbf5e4] p-2.5"
          >
            <ArticleIcon icon={stat.icon} className="h-7 w-7 text-[#5a3c20]" />
            <div className="flex min-w-0 flex-col-reverse">
              <dt className="text-xs leading-tight text-stone-600">{stat.label}</dt>
              <dd className="leading-tight font-bold text-stone-900 tabular-nums first-letter:uppercase">
                {stat.value}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    )}

    {article.links
      ?.filter(({ links }) => links.length > 0)
      .map(({ label, links }) => (
        <Section key={label} title={label}>
          <ul className="flex flex-wrap gap-2">
            {links.map(({ name, to }) => (
              <li key={`${to.chapter}/${to.article}`}>
                <LinkChip name={name} to={to} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </Section>
      ))}

    {article.tips.length > 0 && (
      <Section title="Головне">
        <ul className="grid gap-2 sm:grid-cols-2">
          {article.tips.map((tip) => (
            <li key={tip.title} className="flex gap-3 rounded-lg bg-[#ecdcb4]/70 p-3">
              <ArticleIcon icon={tip.icon} className="mt-0.5 h-6 w-6 text-[#5a3c20]" />
              <div>
                <p className="leading-snug font-bold text-stone-900">{tip.title}</p>
                <p className="text-sm leading-snug text-stone-700">{tip.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Section>
    )}

    {article.rules && (
      <Section title="Правила">
        <ol className="flex list-decimal flex-col gap-1.5 rounded-lg border border-amber-900/15 bg-[#fbf5e4] py-3 pr-3 pl-8 text-sm leading-snug text-stone-700 marker:font-bold marker:text-[#5a3c20]">
          {article.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
      </Section>
    )}

    {article.list && (
      <Section title={article.list.title}>
        <ul className="divide-y divide-amber-900/15 rounded-lg border border-amber-900/15 bg-[#fbf5e4]">
          {article.list.items.map((item) => (
            <li key={item.name} className="flex items-center gap-3 px-3 py-2">
              {item.relic && (
                <span className="mt-0.5 shrink-0">
                  <RelicArt id={item.relic} className="h-9 w-9" />
                </span>
              )}
              {item.achievement && (
                <AchievementSeal
                  tier={achievement(item.achievement).tier}
                  emblem={achievement(item.achievement).emblem}
                  isEarned
                  size={40}
                />
              )}
              {item.skill && (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#b7791f] bg-[#5a3a1c] text-[#f3d79b]">
                  <SkillIcon skill={item.skill} className="h-6 w-6" />
                </span>
              )}
              <div>
                <p className="leading-snug font-bold text-stone-900">{item.name}</p>
                <p className="text-sm leading-snug text-stone-700 first-letter:uppercase">
                  {item.text}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Section>
    )}

    {article.details.length > 0 && (
      <Section title="Докладно">
        <dl className="divide-y divide-amber-900/15 border-y border-amber-900/15">
          {article.details.map(({ label, text }) => (
            <div key={label} className="grid gap-x-4 py-2 sm:grid-cols-[11rem_1fr]">
              <dt className="text-sm font-bold text-stone-900">{label}</dt>
              <dd className="text-sm leading-snug text-stone-700 first-letter:uppercase">{text}</dd>
            </div>
          ))}
        </dl>
      </Section>
    )}

    {article.history && (
      <aside className="flex gap-3 rounded-lg border border-amber-900/25 bg-[#e6d3a3]/50 p-4">
        <ArticleIcon icon="scroll" className="mt-0.5 h-7 w-7" />
        <div>
          <h4 className="font-serif font-bold text-[#5a3a1c]">Як було насправді</h4>
          <p className="mt-1 font-serif leading-relaxed text-stone-800">{article.history}</p>
        </div>
      </aside>
    )}
  </article>
)

type LinkChipProps = { name: string; to: ArticleRef; onOpen: (to: ArticleRef) => void }

const LinkChip = ({ name, to, onOpen }: LinkChipProps) => {
  const picture = findArticle(to)?.picture
  return (
    <button
      type="button"
      onClick={() => onOpen(to)}
      className="flex min-h-11 items-center gap-2 rounded-full border border-amber-900/30 bg-[#fbf5e4] py-1 pr-4 pl-2 text-sm font-semibold text-stone-800 shadow-sm hover:border-amber-900/70 hover:bg-white/70"
    >
      {picture && <Thumbnail picture={picture} className="h-7 w-7 shrink-0" />}
      {name}
    </button>
  )
}
