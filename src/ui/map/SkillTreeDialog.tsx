import { ACHIEVEMENT_IDS } from '../../data/achievements.ts'
import { RELIC_IDS } from '../../data/relics.ts'
import { earnedOn, waitingRewards } from '../../state/achievements.ts'
import { AchievementSeal } from '../achievements/AchievementSeal.tsx'
import { WaitingBadge } from '../achievements/WaitingBadge.tsx'
import { RelicArt } from '../treasure/RelicArt.tsx'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BATTLE_XP, BRANCH_IDS, BRANCHES, DUCATS_PER_XP, MAX_LEVEL, NEW_PORT_XP, ROW_POINTS, WRECK_XP, SKILLS, type BranchId, type SkillId } from '../../data/skills.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { FIRST_WIN_XP } from '../../data/tavernGames.ts'
import { freePoints, type Career } from '../../engine/career.ts'
import { nicknameOf } from '../../engine/games/tavernTable.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount } from '../format.ts'
import { BranchCrest, CaptainPortrait, LevelSeal } from './CaptainArt.tsx'
import { SkillMedal } from './SkillMedal.tsx'
import {
  BRANCH_SKILLS,
  SKILL_STAGE,
  branchEdges,
  edgeLookOf,
  edgePath,
  firstOfInterest,
  firstShutRow,
  freePointsText,
  learntIn,
  levelProgressOf,
  lockReasonOf,
  nodeBox,
  openSkills,
  pointsWord,
  rankTotalsOf,
  ranksOf,
  requirementsOf,
  rowGatesOf,
  skillStateOf,
  treeSize,
  useSkillFit,
  type EdgeLook,
  type LevelProgress,
  type SkillLayout,
  type SkillState,
  type TreeGeometry,
} from './skillTree.ts'

type SkillTreeDialogProps = {
  game: GameState
  onLearn: (skill: SkillId) => void
  /** Opens the collection of relics over this window. */
  onOpenRelics: () => void
  /** Opens the window of achievements over this one. */
  onOpenAchievements: () => void
  onClose: () => void
  /** The skill to show first; by default the first one open to learn. */
  initialSkill?: SkillId | undefined
}

const GEOMETRY: Record<SkillLayout, TreeGeometry> = {
  desk: { column: 86, row: 95, medal: 50, nameSize: 12, nameLine: 14, gutter: 26 },
  tall: { column: 106, row: 64, medal: 40, nameSize: 12, nameLine: 12, gutter: 26 },
  wide: { column: 68, row: 96, medal: 36, nameSize: 11.5, nameLine: 13, gutter: 22, across: true },
}

const SANS = 'font-sans'
const CAPTION = `${SANS} text-[10.4px] tracking-[0.1em] text-stone-600`

/**
 * The captain's ledger of skills, over the map. On a computer the ledger
 * (portrait, level, the chosen skill) stands beside all three trees; on a
 * phone one tree shows at a time under tabs, its note below or beside it.
 * The window is drawn at a fixed size and scaled to fit the screen.
 */
export const SkillTreeDialog = ({
  game,
  onLearn,
  onOpenRelics,
  onOpenAchievements,
  onClose,
  initialSkill,
}: SkillTreeDialogProps) => {
  const { career } = game
  const fit = useSkillFit()
  const [chosen, setChosen] = useState<SkillId>(
    () => initialSkill ?? openSkills(career)[0] ?? firstOfInterest(career, 'merchant'),
  )
  const [branchShown, setBranchShown] = useState<BranchId>(SKILLS[chosen].branch)
  const showBranch = (branch: BranchId) => {
    setBranchShown(branch)
    setChosen(firstOfInterest(career, branch))
  }
  // Keys: Esc closes, 1–3 pick a branch, arrows walk the tree, Enter learns.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        return onClose()
      }
      const branch = BRANCH_IDS[Number(event.key) - 1]
      if (branch) return showBranch(branch)
      const step = ARROW_STEPS[event.key]
      if (step) {
        event.preventDefault()
        const next = neighbourOf(chosen, step, fit.layout === 'wide')
        if (next) setChosen(next)
        return
      }
      if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) {
        if (skillStateOf(career, chosen) === 'open') onLearn(chosen)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const stage = SKILL_STAGE[fit.layout]
  const parts: LedgerParts = {
    game,
    progress: levelProgressOf(career),
    points: freePoints(career),
    chosen,
    onChoose: setChosen,
    onLearn: () => onLearn(chosen),
    onOpenRelics,
    onOpenAchievements,
    branchShown,
    onShowBranch: showBranch,
  }

  return (
    <div
      className="skill-window fixed inset-0 z-30 flex items-center justify-center bg-[#1f130a]/70 safe-p-0"
      onClick={onClose}
      role="presentation"
    >
      <div style={{ width: stage.width * fit.scale, height: stage.height * fit.scale }}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Навички капітана"
          onClick={(event) => event.stopPropagation()}
          className="skill-sheet relative box-border origin-top-left overflow-hidden rounded-md border-4 border-double border-[#7b3306]/70 bg-[#f4e9cc] font-serif text-stone-800 shadow-[0_10px_15px_-3px_rgba(0,0,0,0.4)]"
          style={{ width: stage.width, height: stage.height, transform: `scale(${fit.scale})` }}
        >
          {fit.layout === 'desk' && <DeskLedger {...parts} />}
          {fit.layout === 'tall' && <TallLedger {...parts} />}
          {fit.layout === 'wide' && <WideLedger {...parts} />}
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="absolute top-1 right-1 flex h-11 w-11 items-center justify-center text-3xl leading-none text-stone-500 hover:text-stone-900"
          >
            ×
          </button>
        </div>
      </div>
    </div>
  )
}

const ARROW_STEPS: Record<string, { column: number; row: number } | undefined> = {
  ArrowUp: { column: 0, row: -1 },
  ArrowDown: { column: 0, row: 1 },
  ArrowLeft: { column: -1, row: 0 },
  ArrowRight: { column: 1, row: 0 },
}

/**
 * The skill one step away in the same branch, the nearest one that way; on a
 * tree lying on its side the arrows turn with it.
 */
const neighbourOf = (
  skill: SkillId,
  step: { column: number; row: number },
  isAcross: boolean,
): SkillId | undefined => {
  const { column, row } = isAcross ? { column: step.row, row: step.column } : step
  const from = SKILLS[skill].place
  return BRANCH_SKILLS[SKILLS[skill].branch]
    .filter((other) => {
      const at = SKILLS[other].place
      return (
        other !== skill &&
        (column === 0 || Math.sign(at.column - from.column) === column) &&
        (row === 0 || Math.sign(at.row - from.row) === row)
      )
    })
    .sort((a, b) => {
      const far = (id: SkillId) =>
        Math.abs(SKILLS[id].place.row - from.row) * (row === 0 ? 3 : 1) +
        Math.abs(SKILLS[id].place.column - from.column) * (column === 0 ? 3 : 1)
      return far(a) - far(b)
    })[0]
}

type LedgerParts = {
  game: GameState
  progress: LevelProgress
  points: number
  chosen: SkillId
  onChoose: (skill: SkillId) => void
  onLearn: () => void
  onOpenRelics: () => void
  onOpenAchievements: () => void
  branchShown: BranchId
  onShowBranch: (branch: BranchId) => void
}

const shipLine = (game: GameState) => `«${game.captain.shipName}» · ${SHIP_TYPES[game.ship.type].name}`

/** What sailors call the captain, once he has earned it. */
const Nickname = ({ game, className }: { game: GameState; className: string }) => {
  const nickname = nicknameOf(game.games)
  return nickname ? (
    <span className={`truncate font-semibold text-[#4f6b2a] ${className}`}>«{nickname}»</span>
  ) : null
}

const DeskLedger = ({ game, progress, points, chosen, onChoose, onLearn, onOpenRelics, onOpenAchievements }: LedgerParts) => (
  <div className="flex h-full gap-[22px] px-[22px] py-[18px]">
    <aside className="flex min-h-0 w-[290px] shrink-0 flex-col gap-2 overflow-y-auto">
      <div className="flex flex-col gap-0.5">
        <h1 className="m-0 text-2xl leading-[30px] font-bold text-[#5a3a1c]">Навички капітана</h1>
      </div>
      <div className="flex items-center gap-3.5">
        <CaptainPortrait width={70} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] leading-4 text-stone-600 italic">{progress.title}</span>
          <span className="text-[22px] leading-[26px] font-bold break-words text-stone-900">
            {game.captain.name}
          </span>
          <Nickname game={game} className="text-sm leading-[18px]" />
          <span className="text-sm leading-[18px] text-[#5a3a1c] italic">{shipLine(game)}</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <LevelSeal level={progress.level} size={72} />
        <div className="flex flex-1 flex-col gap-[5px]">
          <span className="text-lg leading-[22px] font-semibold text-stone-900">
            Рівень {progress.level} з {MAX_LEVEL} · {progress.title}
          </span>
          <XpBar share={progress.share} height={12} />
          <span className={`${SANS} text-xs leading-4 text-stone-600 tabular-nums`}>
            {progress.isTop
              ? `${formatAmount(progress.xp)} досвіду · найвищий рівень`
              : `${formatAmount(progress.xp)} / ${formatAmount(progress.next)} досвіду · ще ${formatAmount(progress.missing)} до ${progress.level + 1} рівня`}
          </span>
        </div>
      </div>
      <PointsPlaque points={points} progress={progress} size="large" />
      <div className="flex shrink-0 flex-col gap-2 pr-1">
        <RelicsButton game={game} onOpen={onOpenRelics} />
        <AchievementsButton game={game} onOpen={onOpenAchievements} />
      </div>
      <div className="flex shrink-0 flex-col gap-2 rounded-md border border-[#7b3306]/40 bg-[#fbf5e4]/75 p-3.5">
        <SkillNote career={game.career} skill={chosen} layout="desk" onLearn={onLearn} />
      </div>
      {progress.nextTitle && (
        <span className="mt-auto text-[13px] leading-[17px] text-stone-700 italic">
          Звання «{progress.nextTitle.name}» — на {progress.nextTitle.level} рівні: відкриє більші
          кораблі на верфях
        </span>
      )}
      <details
        className={`group ${progress.nextTitle ? '' : 'mt-auto'} shrink-0 text-[13px] leading-[17px] text-stone-700`}
        onToggle={(event) => {
          if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' })
        }}
      >
        <summary
          className={`${CAPTION} flex min-h-8 cursor-pointer list-none items-center gap-1.5 select-none [&::-webkit-details-marker]:hidden`}
        >
          <span aria-hidden="true" className="transition-transform group-open:rotate-90">
            ▸
          </span>
          ЗВІДКИ БЕРЕТЬСЯ ДОСВІД
        </summary>
        <div className="flex flex-col gap-[3px] pt-1">
          <span>Торгівля — 1 за кожні {DUCATS_PER_XP} дукатів прибутку</span>
          <span>Доручення магістрату й пасажири</span>
          <span>Виграний бій — {BATTLE_XP}</span>
          <span>Перший захід у новий порт — {NEW_PORT_XP}</span>
          <span>Знайдені уламки — {WRECK_XP}</span>
          <span>Перша перемога в кожній грі таверн — {FIRST_WIN_XP}</span>
        </div>
      </details>
    </aside>
    <main className="grid min-w-0 flex-1 grid-cols-3 gap-3">
      {BRANCH_IDS.map((branch) => (
        <section
          key={branch}
          className="flex flex-col items-center gap-2 rounded-md border border-[#7b3306]/25 bg-[#efe1bd]/55 py-2.5"
        >
          <BranchHeading branch={branch} career={game.career} />
          <BranchTree
            branch={branch}
            career={game.career}
            geometry={GEOMETRY.desk}
            chosen={chosen}
            onChoose={onChoose}
          />
        </section>
      ))}
    </main>
  </div>
)

const TallLedger = ({ game, progress, points, chosen, onChoose, onLearn, onOpenRelics, onOpenAchievements, branchShown, onShowBranch }: LedgerParts) => (
  <div className="flex h-full flex-col gap-1.5 p-2.5">
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2.5 pr-9">
        <CaptainPortrait width={52} isPlain />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-lg leading-[22px] font-bold text-stone-900">{game.captain.name}</span>
          <Nickname game={game} className="text-[13px] leading-[17px]" />
          <span className="truncate text-[13px] leading-[17px] text-[#5a3a1c] italic">{shipLine(game)}</span>
        </div>
        <LevelSeal level={progress.level} size={52} />
      </div>
      <XpBar share={progress.share} height={10} />
      <div className={`${SANS} flex justify-between text-xs leading-4 text-stone-600 tabular-nums`}>
        <span>
          Рівень {progress.level} з {MAX_LEVEL} · {progress.title}
        </span>
        <span>
          {progress.isTop
            ? `${formatAmount(progress.xp)} · найвищий`
            : `${formatAmount(progress.xp)} / ${formatAmount(progress.next)}`}
        </span>
      </div>
      <PointsPlaque points={points} progress={progress} size="small" />
      <div className="grid grid-cols-[4fr_5fr] gap-2">
        <RelicsButton game={game} onOpen={onOpenRelics} />
        <AchievementsButton game={game} onOpen={onOpenAchievements} />
      </div>
    </div>
    <BranchTabs career={game.career} shown={branchShown} onShow={onShowBranch} />
    <BranchSlider
      career={game.career}
      geometry={GEOMETRY.tall}
      shown={branchShown}
      onShow={onShowBranch}
      chosen={chosen}
      onChoose={onChoose}
    />
    <NoteCard>
      <SkillNote career={game.career} skill={chosen} layout="tall" onLearn={onLearn} />
    </NoteCard>
  </div>
)

const WideLedger = ({ game, progress, points, chosen, onChoose, onLearn, onOpenRelics, onOpenAchievements, branchShown, onShowBranch }: LedgerParts) => (
  <div className="flex h-full gap-3 p-2.5">
    <div className="flex w-[180px] shrink-0 flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <LevelSeal level={progress.level} size={44} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[15px] leading-5 font-bold text-stone-900">{game.captain.name}</span>
          <Nickname game={game} className="text-[11px] leading-[14px]" />
          <span className={`${SANS} truncate text-[11px] leading-[14px] text-stone-600 tabular-nums`}>
            Рівень {progress.level} з {MAX_LEVEL} · {progress.title}
          </span>
        </div>
      </div>
      <XpBar share={progress.share} height={8} />
      <span className={`${SANS} text-[11px] leading-[14px] text-stone-600 tabular-nums`}>
        {progress.isTop
          ? `${formatAmount(progress.xp)} · найвищий рівень`
          : `${formatAmount(progress.xp)} / ${formatAmount(progress.next)} досвіду`}
      </span>
      <PointsPlaque points={points} progress={progress} size="small" isShort />
      <RelicsButton game={game} onOpen={onOpenRelics} />
      <AchievementsButton game={game} onOpen={onOpenAchievements} />
      <BranchTabs career={game.career} shown={branchShown} onShow={onShowBranch} isStacked />
    </div>
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <div>
        <BranchSlider
          career={game.career}
          geometry={GEOMETRY.wide}
          shown={branchShown}
          onShow={onShowBranch}
          chosen={chosen}
          onChoose={onChoose}
        />
      </div>
      <NoteCard>
        <SkillNote career={game.career} skill={chosen} layout="wide" onLearn={onLearn} />
      </NoteCard>
    </div>
  </div>
)

/** Opens the collection of relics: how many of them the captain has. */
const RelicsButton = ({ game, onOpen }: { game: GameState; onOpen: () => void }) => (
  <button
    type="button"
    onClick={onOpen}
    className="flex min-h-9 shrink-0 items-center gap-2 rounded border border-[#7b3306]/50 bg-[#efe1bd] px-3 py-1 text-[15px] leading-5 font-semibold whitespace-nowrap text-stone-900 shadow-sm hover:bg-[#f7ecd0]"
  >
    <RelicArt id="compass" className="h-6 w-6 shrink-0" />
    Реліквії
    <span className={`${SANS} ml-auto text-xs font-normal text-stone-600 tabular-nums`}>
      {game.career.relics?.length ?? 0}/{RELIC_IDS.length}
    </span>
  </button>
)

/** Opens the achievements: how many are earned, and how many rewards wait. */
const AchievementsButton = ({ game, onOpen }: { game: GameState; onOpen: () => void }) => {
  const waiting = waitingRewards(game).length
  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative flex min-h-9 shrink-0 items-center gap-1.5 rounded border border-[#7b3306]/50 bg-[#efe1bd] px-2 py-1 text-[15px] leading-5 font-semibold whitespace-nowrap text-stone-900 shadow-sm hover:bg-[#f7ecd0]"
    >
      <span className={waiting > 0 ? 'reward-call relative' : undefined}>
        <AchievementSeal tier="gold" emblem="pardoned" isEarned size={26} />
      </span>
      Досягнення
      <span className={`${SANS} ml-auto text-xs font-normal text-stone-600 tabular-nums`}>
        {ACHIEVEMENT_IDS.filter((id) => earnedOn(game, id) !== undefined).length}/
        {ACHIEVEMENT_IDS.length}
      </span>
      <WaitingBadge count={waiting} />
    </button>
  )
}

const NoteCard = ({ children }: { children: ReactNode }) => (
  <div className="mt-auto flex flex-col gap-1.5 rounded-md border border-[#7b3306]/40 bg-[#fbf5e4] p-3 shadow-[0_-4px_10px_rgba(90,58,28,0.12)]">
    {children}
  </div>
)

/** Progress towards the next level: a brass bar with a light running over it. */
const XpBar = ({ share, height }: { share: number; height: number }) => (
  <div
    className="relative overflow-hidden rounded-full border border-[#7b3306]/40 bg-[#efe1bd]"
    style={{ height }}
  >
    <div
      className="relative h-full overflow-hidden bg-gradient-to-b from-[#a8763d] to-[#7a5a32]"
      style={{ width: `${Math.round(share * 100)}%` }}
    >
      <span className="skill-xp-sheen absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-[#fff0c8]/0 via-[#fff0c8]/55 to-[#fff0c8]/0" />
    </div>
  </div>
)

const PointsPlaque = ({
  points,
  progress,
  size,
  isShort = false,
}: {
  points: number
  progress: LevelProgress
  size: 'large' | 'small'
  /** «2 вільні очки» without «навичок», for a narrow column. */
  isShort?: boolean
}) => {
  const box = size === 'large' ? 'gap-2.5 px-3.5 py-[9px]' : 'gap-2 px-3 py-1.5'
  if (points > 0)
    return (
      <div
        className={`flex items-center rounded border border-[#2a170a] bg-[#5a3a1c] text-[#fef3c6] shadow-[0_1px_3px_rgba(0,0,0,0.25)] ${box}`}
      >
        <span className="skill-star text-xl leading-5 text-[#f2c45a]">★</span>
        <span className={`${size === 'large' ? 'text-base' : 'text-[15px]'} leading-5 font-semibold`}>
          {isShort ? freePointsText(points).replace(' навичок', '') : freePointsText(points)}
        </span>
      </div>
    )
  return (
    <div className={`flex items-center rounded border border-[#7b3306]/50 bg-[#efe1bd] text-stone-700 ${box}`}>
      <span className="text-xl leading-5 text-[#a8987a]">☆</span>
      <span className={`${size === 'large' ? 'text-[15px]' : 'text-sm'} leading-5`}>
        {size === 'large' && !progress.isTop
          ? `Вільних очок немає. Нове дасть ${progress.level + 1} рівень.`
          : 'Вільних очок немає'}
      </span>
    </div>
  )
}

const BranchHeading = ({ branch, career }: { branch: BranchId; career: Career }) => {
  const count = learntIn(career, branch)
  const shut = firstShutRow(career, branch)
  const nextRow = shut === undefined ? undefined : ROW_POINTS[shut]
  return (
    <div className="flex h-[50px] items-center gap-2.5">
      <BranchCrest branch={branch} size={40} />
      <div className="flex flex-col gap-0.5">
        <span className="text-lg leading-[22px] font-semibold text-stone-900">
          {BRANCHES[branch].name}{' '}
          <span className={`${SANS} text-xs font-normal text-stone-600 tabular-nums`}>
            {pointsWord(count)}
          </span>
        </span>
        <span className={`${SANS} text-[11px] leading-[14px] text-stone-600 tabular-nums`}>
          {nextRow === undefined
            ? 'Усі ряди відкрито'
            : `${(shut ?? 0) + 1}-й ряд — ще ${pointsWord(nextRow - count)}`}
        </span>
      </div>
    </div>
  )
}

const BranchTabs = ({
  career,
  shown,
  onShow,
  isStacked = false,
}: {
  career: Career
  shown: BranchId
  onShow: (branch: BranchId) => void
  /** One under another, for the narrow column of a phone lying down. */
  isStacked?: boolean
}) => (
  <nav aria-label="Гілки" className={`grid gap-1.5 ${isStacked ? 'grid-cols-1' : 'grid-cols-3'}`}>
    {BRANCH_IDS.map((branch) => {
      const isShown = branch === shown
      return (
        <button
          key={branch}
          type="button"
          onClick={() => onShow(branch)}
          aria-pressed={isShown}
          className={`flex min-h-11 items-center ${isStacked ? 'justify-between px-3' : 'justify-center px-0.5'} gap-0.5 rounded border text-[12.5px] leading-4 font-semibold tracking-[-0.01em] whitespace-nowrap ${
            isShown
              ? 'border-[#2a170a] bg-[#5a3a1c] text-[#fef3c6]'
              : 'border-[#7b3306]/50 bg-[#efe1bd] text-stone-800'
          }`}
        >
          {BRANCHES[branch].name}
          <span className={`${SANS} text-[10.5px] font-normal opacity-80 tabular-nums`}>
            {learntIn(career, branch)}
          </span>
        </button>
      )
    })}
  </nav>
)

/** Milliseconds the slider must lie still before the branch it settled on counts as shown. */
const SETTLE_MS = 120

/**
 * The three branches side by side as slides, one in view: a finger swipes
 * left or right to the next branch, the tabs and the dots below jump to it.
 */
const BranchSlider = ({
  career,
  geometry,
  shown,
  onShow,
  chosen,
  onChoose,
}: {
  career: Career
  geometry: TreeGeometry
  shown: BranchId
  onShow: (branch: BranchId) => void
  chosen: SkillId
  onChoose: (skill: SkillId) => void
}) => {
  const track = useRef<HTMLDivElement>(null)
  const settle = useRef<number | undefined>(undefined)
  const index = BRANCH_IDS.indexOf(shown)
  // A tab or a key picked another branch: glide to its slide.
  useEffect(() => {
    const element = track.current
    if (!element) return
    const left = index * element.clientWidth
    if (Math.abs(element.scrollLeft - left) > 1) element.scrollTo({ left, behavior: 'smooth' })
  }, [index])
  useEffect(() => () => window.clearTimeout(settle.current), [])
  const onScroll = () => {
    window.clearTimeout(settle.current)
    settle.current = window.setTimeout(() => {
      const element = track.current
      if (!element || element.clientWidth === 0) return
      const branch = BRANCH_IDS[Math.round(element.scrollLeft / element.clientWidth)]
      if (branch && branch !== shown) onShow(branch)
    }, SETTLE_MS)
  }
  return (
    <div className="flex flex-col items-center gap-1">
      <div
        ref={track}
        onScroll={onScroll}
        aria-label="Гілки навичок: гортай уліво чи вправо"
        className="skill-slider flex w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {BRANCH_IDS.map((branch) => (
          <section
            key={branch}
            aria-label={BRANCHES[branch].name}
            inert={branch !== shown}
            className="flex w-full shrink-0 snap-center snap-always justify-center overflow-hidden"
          >
            <BranchTree
              branch={branch}
              career={career}
              geometry={geometry}
              chosen={chosen}
              onChoose={onChoose}
            />
          </section>
        ))}
      </div>
      <div className="flex items-center gap-1" aria-hidden="true">
        {BRANCH_IDS.map((branch) => (
          <button
            key={branch}
            type="button"
            tabIndex={-1}
            onClick={() => onShow(branch)}
            className="flex h-4 w-6 items-center justify-center"
          >
            <span
              className={`block rounded-full transition-all ${branch === shown ? 'h-2 w-5 bg-[#5a3a1c]' : 'h-2 w-2 bg-[#7b3306]/35'}`}
            />
          </button>
        ))}
      </div>
    </div>
  )
}

const EDGE_LOOK: Record<EdgeLook, { stroke: string; width: number; dash?: string; opacity: number; className?: string }> = {
  walked: { stroke: '#b7791f', width: 3, opacity: 1, className: 'skill-edge-walked' },
  next: { stroke: '#c2841f', width: 2.5, dash: '7 6', opacity: 1, className: 'skill-edge-next' },
  faint: { stroke: '#8a5a2e', width: 1.6, dash: '2 5', opacity: 0.5 },
}

type BranchTreeProps = {
  branch: BranchId
  career: Career
  geometry: TreeGeometry
  chosen: SkillId
  onChoose: (skill: SkillId) => void
}

/** One branch: medals in their rows, joined by lines that turn gold as the captain learns. */
const BranchTree = ({ branch, career, geometry, chosen, onChoose }: BranchTreeProps) => {
  const { width, height } = treeSize(geometry)
  return (
    <div className="relative" style={{ width, height }}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        className="absolute inset-0"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <RowGates branch={branch} career={career} geometry={geometry} width={width} height={height} />
        {branchEdges(branch).map(([from, to]) => {
          const look = EDGE_LOOK[edgeLookOf(career, from, to)]
          return (
            <path
              key={`${from}-${to}`}
              d={edgePath(from, to, geometry)}
              className={look.className}
              stroke={look.stroke}
              strokeWidth={look.width}
              strokeDasharray={look.dash}
              strokeOpacity={look.opacity}
            />
          )
        })}
      </svg>
      {BRANCH_SKILLS[branch].map((skill) => {
        const box = nodeBox(skill, geometry)
        const nameWidth = geometry.across ? box.width - 10 : box.width
        return (
          <div key={skill} className="absolute" style={{ left: box.left, top: box.top, width: box.width }}>
            <div className="flex justify-center">
              <SkillMedal
                skill={skill}
                state={skillStateOf(career, skill)}
                size={geometry.medal}
                isSelected={skill === chosen}
                rank={ranksOf(career, skill)}
                name={{ width: nameWidth, size: geometry.nameSize, line: geometry.nameLine }}
                onPick={() => onChoose(skill)}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * The points each row opens at, beside the row (or over it when the tree
 * lies on its side); the rows still shut are shaded, behind a dashed bar.
 */
const RowGates = ({
  branch,
  career,
  geometry,
  width,
  height,
}: {
  branch: BranchId
  career: Career
  geometry: TreeGeometry
  width: number
  height: number
}) => {
  const shut = firstShutRow(career, branch)
  const half = geometry.medal / 2
  const markAt = (row: number) =>
    geometry.across
      ? { x: row * geometry.row + geometry.row / 2, y: geometry.gutter / 2 }
      : { x: geometry.gutter / 2, y: row * geometry.row + half }
  const gap = geometry.across ? 0 : geometry.row - (geometry.medal + geometry.nameLine * 2 + 4)
  const barAt = shut === undefined ? undefined : shut * geometry.row - Math.max(3, gap / 2)
  return (
    <g>
      {barAt !== undefined &&
        (geometry.across ? (
          <path
            d={`M${barAt + Math.max(3, gap / 2)} 0 V${height}`}
            stroke="#8a5a2e"
            strokeWidth="1.4"
            strokeDasharray="5 4"
            strokeOpacity="0.7"
          />
        ) : (
          <path
            d={`M0 ${barAt} H${width}`}
            stroke="#8a5a2e"
            strokeWidth="1.4"
            strokeDasharray="5 4"
            strokeOpacity="0.7"
          />
        ))}
      {rowGatesOf(career, branch).map(({ row, points, isOpen }) => {
        const { x, y } = markAt(row)
        return (
          <g key={row} transform={`translate(${x} ${y})`}>
            <circle
              r="10"
              fill={isOpen ? '#5a3a1c' : '#efe1bd'}
              stroke={isOpen ? '#e9b866' : '#a8987a'}
              strokeWidth="1.2"
            />
            <text
              y="3.6"
              textAnchor="middle"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
              fill={isOpen ? '#fef3c6' : '#78716c'}
            >
              {points}
            </text>
          </g>
        )
      })}
    </g>
  )
}

const STATUS: Record<SkillState, { text: string; colour: string }> = {
  learnt: { text: '✓ Вивчено', colour: '#4f6b2a' },
  open: { text: 'Можна вивчити', colour: '#5a3a1c' },
  ready: { text: 'Відкрито · бракує очок', colour: '#57534e' },
  locked: { text: 'Закрито', colour: '#8a3a1e' },
}

const BRANCH_CAPTION: Record<BranchId, string> = {
  merchant: 'КУПЕЦЬ',
  sailor: 'МОРЕПЛАВЕЦЬ',
  warrior: 'ВОЇН',
}

type SkillNoteProps = {
  career: Career
  skill: SkillId
  layout: SkillLayout
  onLearn: () => void
}

/** The chosen skill: what it does, what it adds up to, what it needs, and the button to learn it. */
const SkillNote = ({ career, skill, layout, onLearn }: SkillNoteProps) => {
  const { name, effect, branch } = SKILLS[skill]
  const state = skillStateOf(career, skill)
  const isDesk = layout === 'desk'
  const isWide = layout === 'wide'
  const rank = ranksOf(career, skill)
  const totals = rankTotalsOf(career, skill)
  const needs = state === 'locked' ? requirementsOf(career, skill) : []
  // The list of what is missing says the rest; the desk has room to say it twice.
  const status =
    state === 'locked' && isDesk ? (lockReasonOf(career, skill) ?? STATUS.locked.text) : STATUS[state].text
  const rankLine = rank.of > 1 ? `Ранг ${rank.now}/${rank.of}` : 'Один ранг'
  const heading = (
    <div className="flex min-w-0 items-center gap-3">
      <SkillMedal skill={skill} state={state} rank={rank} size={isDesk ? 64 : 40} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {isDesk && (
          <span className={CAPTION}>
            {BRANCH_CAPTION[branch]} · {rankLine.toUpperCase()}
          </span>
        )}
        <span className={`${isDesk ? 'text-lg leading-[22px]' : 'text-[17px] leading-[21px]'} font-bold text-stone-900`}>
          {name}
        </span>
        <span className={`${SANS} text-xs leading-4 font-semibold`} style={{ color: STATUS[state].colour }}>
          {status}
        </span>
      </div>
    </div>
  )
  const body = (
    <div className="flex min-w-0 flex-col gap-1">
      <p className={`m-0 ${isDesk ? 'text-base leading-[22px]' : 'text-sm leading-[18px]'} text-stone-800`}>{effect}</p>
      {totals && (
        <p className={`${SANS} m-0 text-xs leading-4 font-semibold text-[#5a3a1c] tabular-nums`}>{totals}</p>
      )}
      {needs.length > 0 && (
        <ul className={`${SANS} m-0 flex list-none flex-col gap-0.5 p-0 text-xs leading-4`}>
          {needs.map((need) => (
            <li key={need.text} className={need.isMet ? 'text-[#4f6b2a]' : 'text-[#8a3a1e]'}>
              <span aria-hidden="true">{need.isMet ? '✓ ' : '✗ '}</span>
              <span className="sr-only">{need.isMet ? 'є: ' : 'бракує: '}</span>
              {need.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
  const button = state === 'open' && (
    <button
      type="button"
      onClick={onLearn}
      className={`${isDesk ? 'mt-1' : ''} min-h-11 shrink-0 rounded border border-[#2a170a] bg-[#5a3a1c] px-4 py-2 text-[15px] font-semibold whitespace-nowrap text-[#fef3c6] shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-[background-color,transform] hover:bg-[#6e4823] active:scale-[0.97]`}
    >
      {rank.of > 1 ? `Вивчити ${rank.now + 1}-й ранг · 1 очко` : 'Вивчити · 1 очко'}
    </button>
  )
  if (isWide)
    return (
      <div className="grid grid-cols-[190px_minmax(0,1fr)_auto] items-center gap-3">
        {heading}
        {body}
        {button || <span />}
      </div>
    )
  return (
    <>
      {heading}
      {body}
      {button}
    </>
  )
}
