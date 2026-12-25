/** A cut lump of ambergris: grey and waxy, marbled inside. */
export const AmbergrisArt = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
    <ellipse cx="50" cy="82" rx="38" ry="7" fill="#2f1e0f" opacity="0.18" />
    <g stroke="#2f1e0f" strokeWidth="2.4" strokeLinejoin="round">
      <path
        d="M12 66 Q8 42 28 32 Q36 14 58 20 Q82 20 86 44 Q96 62 82 74 Q50 88 22 80 Q14 76 12 66 Z"
        fill="#a89c80"
      />
      <path
        d="M34 74 Q26 54 44 42 Q62 34 78 46 Q90 60 78 72 Q56 82 34 74 Z"
        fill="#e3d6ae"
        strokeWidth="1.8"
      />
      <path
        d="M42 66 Q44 52 58 50 M50 70 Q56 58 70 58 M62 70 Q70 66 76 60"
        fill="none"
        stroke="#a5905e"
      />
      <path d="M22 50 q6 -8 14 -8 M40 28 q8 -4 16 -2" fill="none" stroke="#d8cdb0" />
    </g>
  </svg>
)
