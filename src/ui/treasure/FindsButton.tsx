type FindsButtonProps = { onOpen: () => void; className: string }

/** Opens the treasure map and the relics: a rolled sheet with a cross on it. */
export const FindsButton = ({ onOpen, className }: FindsButtonProps) => (
  <button
    type="button"
    onClick={onOpen}
    className={className}
    aria-label="Мапа скарбів і реліквії"
    title="Мапа скарбів і реліквії"
  >
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 4h14v13a3 3 0 0 1-3 3H7a2 2 0 0 1-2-2z" />
      <path d="M5 4a2 2 0 0 0-2 2v1h2M8 9q3-2 4 1" strokeDasharray="0" />
      <path d="M12.5 12l4 4m0-4l-4 4" />
    </svg>
  </button>
)
