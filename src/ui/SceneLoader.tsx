import type { SceneKind } from './sceneArt.ts'

const WAITING_TEXT = {
  port: 'Швартуємось…',
  tavern: 'Заходимо в таверну…',
  yard: 'Йдемо до господарства…',
  market: 'Йдемо на ринок…',
} as const satisfies Record<SceneKind | 'yard' | 'market', string>

/** The compass rose of the chart, its needle swinging while the picture comes in. */
const CompassRose = () => (
  <svg viewBox="-50 -50 100 100" aria-hidden="true" className="h-14 w-14 sm:h-20 sm:w-20">
    <circle r="46" fill="none" stroke="#7a5a32" strokeWidth="1.5" />
    <circle r="40" fill="none" stroke="#7a5a32" strokeWidth="0.75" strokeDasharray="2 3" />
    <g className="scene-loader-rose">
      <path d="M-26 -26 L4 -4 L26 26 L-4 4Z" fill="#b89c6a" opacity="0.8" />
      <path d="M26 -26 L4 4 L-26 26 L-4 -4Z" fill="#b89c6a" opacity="0.8" />
      <path d="M-44 0 L0 -7 L44 0 L0 7Z" fill="#8a6a40" />
      <path d="M0 -44 L7 0 L0 44 L-7 0Z" fill="#5a3c20" />
      <path d="M0 -44 L7 0 L-7 0Z" fill="#9a3a22" />
    </g>
    <circle r="4" fill="#f3e6c8" stroke="#5a3c20" strokeWidth="1.5" />
  </svg>
)

type SceneLoaderProps = {
  kind: keyof typeof WAITING_TEXT
  /** Set once the picture is drawn underneath: the parchment fades away. */
  isGone: boolean
}

/** A sheet of parchment over a painted scene until its picture has arrived and been drawn. */
export const SceneLoader = ({ kind, isGone }: SceneLoaderProps) => (
  <div
    role="status"
    aria-hidden={isGone}
    className={`scene-loader ${isGone ? 'scene-loader-gone' : ''} absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#5a3c20]`}
  >
    <CompassRose />
    <span className="font-serif text-sm italic sm:text-base">{WAITING_TEXT[kind]}</span>
  </div>
)
