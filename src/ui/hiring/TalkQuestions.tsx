import type { Question } from './guests.ts'

type TalkQuestionsProps = {
  questions: readonly Question[]
  asked: string | undefined
  onAsk: (ask: string) => void
}

/** What one can ask in a talk; the answer shows in the person's speech above. */
export const TalkQuestions = ({ questions, asked, onAsk }: TalkQuestionsProps) => {
  // On a phone an odd one out takes the whole row.
  const isOdd = questions.length % 2 === 1
  return (
    <ul
      className={`grid grid-cols-1 gap-1.5 min-[340px]:max-sm:grid-cols-2 ${isOdd ? 'short:grid-cols-3!' : 'short:grid-cols-2!'}`}
    >
      {questions.map(({ ask }, index) => (
        <li
          key={ask}
          className={isOdd && index === 0 ? 'min-[340px]:max-sm:col-span-2 short:col-span-1!' : ''}
        >
          <button
            type="button"
            onClick={() => onAsk(ask)}
            aria-pressed={asked === ask}
            className={`flex min-h-11 w-full items-center gap-2 rounded-md border border-[#c9ad7a] bg-[#f3e6c6] px-3 text-left font-serif text-[15px] text-stone-900 hover:bg-[#f7ecd0] sm:text-[17px] short:px-2 short:text-sm! ${asked === ask ? 'opacity-60' : ''}`}
          >
            <span aria-hidden="true" className="text-[#8a5a2e]">
              {asked === ask ? '✓' : '›'}
            </span>
            {ask}
          </button>
        </li>
      ))}
    </ul>
  )
}
