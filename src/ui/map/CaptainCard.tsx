import {
  BRANCH_IDS,
  BRANCHES,
  MAX_LEVEL,
  SKILL_IDS,
  SKILLS,
  type SkillId,
} from '../../data/skills.ts'
import { freePoints, hasSkill, levelOf, nextInBranch, xpForLevel } from '../../engine/career.ts'
import type { GameState } from '../../state/game.ts'
import { formatAmount } from '../format.ts'
import { PARCHMENT_CARD } from '../theme.ts'

type CaptainCardProps = {
  game: GameState
  onLearn: (skill: SkillId) => void
  onClose: () => void
}

/** The captain's level, experience and skill tree, opened from the ship's name in the HUD. */
export const CaptainCard = ({ game, onLearn, onClose }: CaptainCardProps) => {
  const { career, captain } = game
  const level = levelOf(career)
  const points = freePoints(career)
  const isMax = level >= MAX_LEVEL
  const from = xpForLevel(level)
  const to = xpForLevel(level + 1)
  const share = isMax ? 1 : (career.xp - from) / (to - from)
  return (
    <div
      className={`${PARCHMENT_CARD} flex max-h-[calc(100dvh-7rem)] flex-col gap-3 overflow-y-auto px-4 py-3 font-serif`}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="truncate font-semibold text-stone-900">Капітан {captain.name}</h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xl leading-none text-stone-500 hover:text-stone-900"
          aria-label="Закрити"
        >
          ×
        </button>
      </div>
      <div className="flex flex-col gap-1 font-sans text-sm">
        <p className="flex justify-between tabular-nums">
          <span className="font-semibold text-stone-900">Рівень {level}</span>
          <span className="text-stone-500">
            {isMax ? 'найвищий' : `${formatAmount(career.xp)} / ${formatAmount(to)} досвіду`}
          </span>
        </p>
        <div className="h-2 overflow-hidden rounded-full border border-amber-900/30 bg-[#efe1bd]">
          <div className="h-full bg-[#8a5a2b]" style={{ width: `${Math.round(share * 100)}%` }} />
        </div>
        <p className="text-xs text-stone-500">
          {points > 0
            ? `Вільних очок навичок: ${points}. Обери навичку нижче.`
            : 'Досвід дають прибуток від торгівлі, доручення, пасажири й виграні бої.'}
        </p>
      </div>
      {BRANCH_IDS.map((branch) => (
        <section key={branch} className="flex flex-col gap-1.5">
          <h4 className="text-xs tracking-wide text-stone-500 uppercase">
            {BRANCHES[branch].name}
            {BRANCHES[branch].isOpen ? '' : ' · скоро'}
          </h4>
          {BRANCHES[branch].isOpen && (
            <ol className="flex flex-col gap-1">
              {SKILL_IDS.filter((skill) => SKILLS[skill].branch === branch).map((skill) => (
                <SkillRow
                  key={skill}
                  skill={skill}
                  isLearnt={hasSkill(career, skill)}
                  canLearn={points > 0 && nextInBranch(career, skill)}
                  onLearn={() => onLearn(skill)}
                />
              ))}
            </ol>
          )}
        </section>
      ))}
    </div>
  )
}

type SkillRowProps = { skill: SkillId; isLearnt: boolean; canLearn: boolean; onLearn: () => void }

const SkillRow = ({ skill, isLearnt, canLearn, onLearn }: SkillRowProps) => {
  const { name, effect } = SKILLS[skill]
  const tone = isLearnt
    ? 'border-[#8a5a2b] bg-[#efe1bd]'
    : canLearn
      ? 'border-amber-900/40 bg-[#fbf5e4]'
      : 'border-amber-900/15 bg-transparent opacity-60'
  return (
    <li className={`flex items-center gap-2 rounded border px-2 py-1.5 font-sans ${tone}`}>
      <span aria-hidden="true" className="w-4 shrink-0 text-center text-[#5a3a1c]">
        {isLearnt ? '✓' : '·'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-stone-900">{name}</p>
        <p className="text-xs text-stone-600">{effect}</p>
      </div>
      {canLearn && (
        <button
          type="button"
          onClick={onLearn}
          className="shrink-0 rounded border border-amber-900/40 bg-[#efe1bd] px-2 py-1 text-xs font-semibold whitespace-nowrap text-[#5a3a1c] hover:bg-[#e6d3a3]"
        >
          Вивчити
        </button>
      )}
    </li>
  )
}
