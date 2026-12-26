/** A gun port with its lid up, and a cannon's muzzle in it if there is one. */
export const GunPort = ({ isArmed = false }: { isArmed?: boolean }) => (
  <svg viewBox="0 0 44 46" aria-hidden="true">
    <g stroke="#1d0f06" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M8 14L5 3H39L36 14Z" fill="#8a3a1e" />
      <path d="M8 14H36V40H8Z" fill="#1d0f06" />
      {isArmed && (
        <>
          <path d="M12 40Q22 32 32 40Z" fill="#7a4a22" />
          <circle cx="22" cy="28" r="9.5" fill="#4d4a45" />
          <circle cx="22" cy="28" r="4.6" fill="#15110d" />
          <path d="M15.5 23.5Q18 19.8 22 19.8" fill="none" stroke="#a5a096" strokeWidth="1.6" />
        </>
      )}
    </g>
  </svg>
)
