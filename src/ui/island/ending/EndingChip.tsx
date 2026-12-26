import type { EndingId } from '../../../data/endings.ts'
import { INK_BUTTON } from '../../theme.ts'
import { ENDING_NAME, FLAG_CHIP } from './endingText.ts'
import { Flag } from './Flag.tsx'

type EndingChipProps = { ending: EndingId; isOpen: boolean; onOpen: () => void }

/** The city's last flag in the head of the screen, where its secret used to be; tells who lives how. */
export const EndingChip = ({ ending, isOpen, onOpen }: EndingChipProps) => (
  <li className="flex flex-1 sm:flex-none short:flex-none">
    <button
      type="button"
      onClick={onOpen}
      aria-pressed={isOpen}
      aria-label={`${ENDING_NAME[ending]}: хто де тепер`}
      className={`${INK_BUTTON} flex min-h-11 w-full items-center justify-center gap-1.5 px-2! text-sm! whitespace-nowrap sm:px-3! sm:text-base! short:text-sm!`}
    >
      {ending !== 'ghost' && (
        <svg viewBox="-1 -3 32 25" className="h-4 w-5 shrink-0" aria-hidden="true">
          <Flag kind={ending} />
        </svg>
      )}
      <b>{FLAG_CHIP[ending]}</b>
    </button>
  </li>
)
