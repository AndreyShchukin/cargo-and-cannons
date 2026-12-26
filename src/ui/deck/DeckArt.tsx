const INK = '#1d0f06'

/** The mast, its shrouds and the furled sail over the deck. */
export const DeckRig = () => (
  <svg
    viewBox="0 0 400 150"
    preserveAspectRatio="xMidYMin slice"
    aria-hidden="true"
    className="crewdeck-rig"
  >
    <path d="M0 74Q50 68 100 74T200 74T300 74T400 74V150H0Z" fill="#4f6b75" />
    <path
      d="M20 88H60M110 96H150M250 90H300M340 98H380"
      stroke="#8fa3a3"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path d="M60 14Q200 34 340 14L336 30Q200 54 64 30Z" fill="#efe4c4" stroke={INK} strokeWidth="1.6" />
    <path
      d="M96 20L100 40M148 26L150 45M252 26L250 45M304 20L300 40"
      stroke="#b79a68"
      strokeWidth="2.4"
    />
    <path d="M44 9H356V16H44Z" fill="#8a5a30" stroke={INK} strokeWidth="1.6" />
    <path d="M192 0H208L211 150H189Z" fill="#8a5a30" stroke={INK} strokeWidth="1.8" />
    <path d="M191 62H209M190 104H210" stroke="#d8c08a" strokeWidth="4.5" />
    <g fill="none" stroke="#5b3a1a" strokeWidth="1.6">
      <path d="M4 150L186 0M28 150L190 0M52 150L194 0M396 150L214 0M372 150L210 0M348 150L206 0" />
      <path d="M40 120H80M76 90H109M113 60H137M360 120H320M324 90H291M287 60H263" />
    </g>
  </svg>
)

/** A sick man in his hammock. */
export const Hammock = () => (
  <svg viewBox="0 0 90 84" aria-hidden="true" className="deck-thing">
    <g stroke={INK} strokeWidth="1.8" strokeLinejoin="round">
      <path d="M4 84V22M86 84V22" stroke="#5b3a1a" strokeWidth="6" />
      <path d="M4 30L18 46M86 30L72 46" fill="none" strokeWidth="1.6" />
      <circle cx="29" cy="43" r="9" fill="#d9a57e" />
      <path d="M20 42Q22 32 31 33Q38 35 38 41Q28 36 20 42Z" fill="#efe4c4" />
      <path d="M14 44Q45 82 76 44Q74 64 46 71Q18 66 14 44Z" fill="#d6c596" />
      <path d="M36 50Q54 40 74 47Q62 62 44 60Z" fill="#7a6248" />
    </g>
  </svg>
)

/** The pay chest, its lid up. */
export const PayChest = () => (
  <svg viewBox="0 0 90 84" aria-hidden="true" className="deck-thing">
    <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
      <path d="M12 46L18 20Q20 14 28 14H64Q71 14 73 20L78 46Z" fill="#5b3a1a" />
      <path d="M16 48Q22 34 34 38Q42 28 54 36Q68 32 74 48Z" fill="#d9ab4c" />
      <path d="M26 43H32M42 38H48M56 43H62" stroke="#8a5f1c" strokeWidth="2.4" />
      <path d="M10 48H80V80H10Z" fill="#8a5a30" />
      <path d="M20 48H28V80H20ZM62 48H70V80H62Z" fill="#c99a3b" />
      <path d="M39 46H51V60Q45 65 39 60Z" fill="#c99a3b" />
      <path d="M45 52V57" stroke="#1d0f06" strokeWidth="2.6" />
    </g>
  </svg>
)
