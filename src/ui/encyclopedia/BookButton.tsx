type BookButtonProps = { onOpen: () => void; className: string }

/** Opens the encyclopedia from anywhere in the game: over the map and in port. */
export const BookButton = ({ onOpen, className }: BookButtonProps) => (
  <button
    type="button"
    onClick={onOpen}
    aria-label="Енциклопедія"
    aria-haspopup="dialog"
    title="Енциклопедія"
    className={className}
  >
    <svg
      viewBox="-10 -10 20 20"
      className="h-5 w-5"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M0 -5 Q-4 -8 -9 -6.5 V5.5 Q-4 4 0 7 Q4 4 9 5.5 V-6.5 Q4 -8 0 -5 Z"
        fill="currentColor"
        fillOpacity="0.25"
      />
      <path d="M0 -5 V7 M-6.5 -3 L-3 -2.4 M-6.5 0.5 L-3 1.1 M6.5 -3 L3 -2.4 M6.5 0.5 L3 1.1" />
    </svg>
  </button>
)
