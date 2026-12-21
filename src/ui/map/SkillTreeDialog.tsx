import { useEffect, useState, type ReactNode } from 'react'
import { BATTLE_XP, BRANCH_IDS, BRANCHES, DUCATS_PER_XP, MAX_LEVEL, NEW_PORT_XP, ROW_POINTS, WRECK_XP, SKILLS, type BranchId, type SkillId } from '../../data/skills.ts'
import { SHIP_TYPES } from '../../data/ships.ts'
import { freePoints, type Career } from '../../engine/career.ts'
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
  freePointsText,
  learntIn,
  levelProgressOf,
  lockReasonOf,
  openSkills,
  pointsWord,
  ranksOf,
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
  onClose: () => void
  /** The skill to show first; by default the first one open to learn. */
  initialSkill?: SkillId | undefined
}

const GEOMETRY: Record<SkillLayout, TreeGeometry> = {
  desk: { column: 94, row: 95, medal: 50, nameSize: 12, nameLine: 14 },
  tall: { column: 116, row: 68, medal: 40, nameSize: 12, nameLine: 12 },
  wide: { column: 150, row: 56, medal: 36, nameSize: 12, nameLine: 13 },
}

const SANS = 'font-sans'
const CAPTION = `${SANS} text-[10.4px] tracking-[0.1em] text-stone-600`

/**
 * The captain's ledger of skills, over the map. On a computer the ledger
 * (portrait, level, the chosen skill) stands beside all three trees; on a
 * phone one tree shows at a time under tabs, its note below or beside it.
 * The window is drawn at a fixed size and scaled to fit the screen.
 */
export const SkillTreeDialog = ({ game, onLearn, onClose, initialSkill }: SkillTreeDialogProps) => {
  const { career } = game
  const fit = useSkillFit()
  const [chosen, setChosen] = useState<SkillId>(
    () => initialSkill ?? openSkills(career)[0] ?? firstOfInterest(career, 'merchant'),
  )
  const [branchShown, setBranchShown] = useState<BranchId>(SKILLS[chosen].branch)
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const stage = SKILL_STAGE[fit.layout]
  const showBranch = (branch: BranchId) => {
    setBranchShown(branch)
    setChosen(firstOfInterest(career, branch))
  }
  const parts: LedgerParts = {
    game,
    progress: levelProgressOf(career),
    points: freePoints(career),
    chosen,
    onChoose: setChosen,
    onLearn: () => onLearn(chosen),
    branchShown,
    onShowBranch: showBranch,
  }

  return (
    <div
      className="skill-window fixed inset-0 z-30 flex items-center justify-center bg-[#1f130a]/70"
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

type LedgerParts = {
  game: GameState
  progress: LevelProgress
  points: number
  chosen: SkillId
  onChoose: (skill: SkillId) => void
  onLearn: () => void
  branchShown: BranchId
  onShowBranch: (branch: BranchId) => void
}

const shipLine = (game: GameState) => `«${game.captain.shipName}» · ${SHIP_TYPES[game.ship.type].name}`

const DeskLedger = ({ game, progress, points, chosen, onChoose, onLearn }: LedgerParts) => (
  <div className="flex h-full gap-[22px] px-[22px] py-[18px]">
    <aside className="flex min-h-0 w-[290px] shrink-0 flex-col gap-3 overflow-y-auto">
      <div className="flex flex-col gap-0.5">
        <span className={CAPTION}>РАХУНКОВА КНИГА · АРКУШ ВМІНЬ</span>
        <h1 className="m-0 text-2xl leading-[30px] font-bold text-[#5a3a1c]">Навички капітана</h1>
      </div>
      <div className="flex items-center gap-3.5">
        <CaptainPortrait width={84} />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] leading-4 text-stone-600 italic">{progress.title}</span>
          <span className="text-[22px] leading-[26px] font-bold break-words text-stone-900">
            {game.captain.name}
          </span>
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

const TallLedger = ({ game, progress, points, chosen, onChoose, onLearn, branchShown, onShowBranch }: LedgerParts) => (
  <div className="flex h-full flex-col gap-2 p-3">
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2.5 pr-9">
        <CaptainPortrait width={52} isPlain />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-lg leading-[22px] font-bold text-stone-900">{game.captain.name}</span>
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
    </div>
    <BranchTabs career={game.career} shown={branchShown} onShow={onShowBranch} />
    <div className="mx-auto">
      <BranchTree
        branch={branchShown}
        career={game.career}
        geometry={GEOMETRY.tall}
        chosen={chosen}
        onChoose={onChoose}
      />
    </div>
    <NoteCard>
      <SkillNote career={game.career} skill={chosen} layout="tall" onLearn={onLearn} />
    </NoteCard>
  </div>
)

const WideLedger = ({ game, progress, points, chosen, onChoose, onLearn, branchShown, onShowBranch }: LedgerParts) => (
  <div className="flex h-full gap-4 p-2.5">
    <div className="flex w-[330px] shrink-0 flex-col gap-1.5">
      <div className="flex items-center gap-2.5">
        <LevelSeal level={progress.level} size={44} />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base leading-5 font-bold text-stone-900">{game.captain.name}</span>
          <span className={`${SANS} truncate text-xs leading-4 text-stone-600 tabular-nums`}>
            Рівень {progress.level} з {MAX_LEVEL} · {progress.title} ·{' '}
            {progress.isTop
              ? 'найвищий'
              : `${formatAmount(progress.xp)} / ${formatAmount(progress.next)}`}
          </span>
        </div>
      </div>
      <XpBar share={progress.share} height={8} />
      <PointsPlaque points={points} progress={progress} size="small" />
      <BranchTabs career={game.career} shown={branchShown} onShow={onShowBranch} />
      <NoteCard>
        <SkillNote career={game.career} skill={chosen} layout="wide" onLearn={onLearn} />
      </NoteCard>
    </div>
    <div className="flex min-w-0 flex-1 items-center justify-center pt-1">
      <BranchTree
        branch={branchShown}
        career={game.career}
        geometry={GEOMETRY.wide}
        chosen={chosen}
        onChoose={onChoose}
      />
    </div>
  </div>
)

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
}: {
  points: number
  progress: LevelProgress
  size: 'large' | 'small'
}) => {
  const box = size === 'large' ? 'gap-2.5 px-3.5 py-[9px]' : 'gap-2 px-3 py-1.5'
  if (points > 0)
    return (
      <div
        className={`flex items-center rounded border border-[#2a170a] bg-[#5a3a1c] text-[#fef3c6] shadow-[0_1px_3px_rgba(0,0,0,0.25)] ${box}`}
      >
        <span className="skill-star text-xl leading-5 text-[#f2c45a]">★</span>
        <span className={`${size === 'large' ? 'text-base' : 'text-[15px]'} leading-5 font-semibold`}>
          {freePointsText(points)}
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
  const nextRow = ROW_POINTS.find((points) => points > count)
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
            : `Новий ряд — ще ${pointsWord(nextRow - count)}`}
        </span>
      </div>
    </div>
  )
}

const BranchTabs = ({
  career,
  shown,
  onShow,
}: {
  career: Career
  shown: BranchId
  onShow: (branch: BranchId) => void
}) => (
  <nav aria-label="Гілки" className="grid grid-cols-3 gap-1.5">
    {BRANCH_IDS.map((branch) => {
      const isShown = branch === shown
      return (
        <button
          key={branch}
          type="button"
          onClick={() => onShow(branch)}
          aria-pressed={isShown}
          className={`flex min-h-11 items-baseline justify-center gap-0.5 rounded border px-0.5 pt-3.5 text-[12.5px] leading-4 font-semibold tracking-[-0.01em] whitespace-nowrap ${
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
        const { column, row } = SKILLS[skill].place
        return (
          <div
            key={skill}
            className="absolute"
            style={{ left: column * geometry.column, top: row * geometry.row, width: geometry.column }}
          >
            <div className="flex justify-center">
              <SkillMedal
                skill={skill}
                state={skillStateOf(career, skill)}
                size={geometry.medal}
                isSelected={skill === chosen}
                rank={ranksOf(career, skill)}
                name={{ width: geometry.column, size: geometry.nameSize, line: geometry.nameLine }}
                onPick={() => onChoose(skill)}
              />
            </div>
          </div>
        )
      })}
    </div>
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

/** The chosen skill: what it does, what it needs, and the button to learn it. */
const SkillNote = ({ career, skill, layout, onLearn }: SkillNoteProps) => {
  const { name, effect, branch } = SKILLS[skill]
  const state = skillStateOf(career, skill)
  const isDesk = layout === 'desk'
  const rank = ranksOf(career, skill)
  const lock = lockReasonOf(career, skill)
  const status =
    state === 'locked' && lock
      ? `Закрито · ${lock.charAt(0).toLowerCase()}${lock.slice(1)}`
      : STATUS[state].text
  const rankLine = rank.of > 1 ? `Ранг ${rank.now} з ${rank.of}` : 'Один ранг'
  return (
    <>
      <div className="flex items-center gap-3">
        <SkillMedal
          skill={skill}
          state={state}
          rank={rank}
          size={isDesk ? 64 : layout === 'tall' ? 52 : 40}
        />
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
      <p className={`m-0 ${isDesk ? 'text-base leading-[22px]' : 'text-sm leading-[19px]'} text-stone-800`}>
        {effect}
      </p>
      {state !== 'learnt' && (
        <button
          type="button"
          onClick={onLearn}
          disabled={state !== 'open'}
          className={`${isDesk ? 'mt-1' : ''} min-h-11 rounded border border-[#2a170a] bg-[#5a3a1c] px-4 py-2 text-[15px] font-semibold whitespace-nowrap text-[#fef3c6] shadow-[0_1px_3px_rgba(0,0,0,0.25)] transition-[background-color,transform] hover:enabled:bg-[#6e4823] active:enabled:scale-[0.97] disabled:cursor-default disabled:opacity-40`}
        >
          {state === 'open' || isDesk
            ? rank.of > 1
              ? `Вивчити ${rank.now + 1}-й ранг · 1 очко`
              : 'Вивчити · 1 очко'
            : 'Поки недоступно'}
        </button>
      )}
    </>
  )
}
