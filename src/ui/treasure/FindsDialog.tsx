import { useState } from 'react'
import { DUTCHMAN_RELIC, KRAKEN_RELIC, RELIC_IDS, RELICS, type RelicId } from '../../data/relics.ts'
import { WRECK_SITES } from '../../data/galleon.ts'
import { LANDING_RANGE } from '../../data/treasure.ts'
import { portTo } from '../../data/ports.ts'
import type { Dutchman } from '../../engine/dutchman.ts'
import type { Galleon } from '../../engine/galleon.ts'
import type { TreasureMap } from '../../engine/treasure.ts'
import type { GameState } from '../../state/game.ts'
import { INK_BUTTON, SEAL_BUTTON } from '../theme.ts'
import { DutchmanScene } from '../dutchman/DutchmanScene.tsx'
import { DiveScene } from '../galleon/DiveScene.tsx'
import { CoastScrap } from './CoastScrap.tsx'
import { CloseButton, Overlay } from './Overlay.tsx'
import { RelicArt } from './RelicArt.tsx'
import { RelicSale } from './Antiquary.tsx'
import { FOUND_STORY, relicEffect, whereabouts } from './treasureText.ts'

/** A map just come by: the find, the scrap itself and how to read it. */
export const FoundMapCard = ({ map, onClose }: { map: TreasureMap; onClose: () => void }) => (
  <Overlay titleId="found-map-title" onClose={onClose} className="max-w-md short:max-w-2xl">
    <div className="flex flex-col items-center gap-3 text-center short:flex-row short:items-start short:gap-5 short:text-left">
      <CoastScrap map={map} className="w-64 max-w-full shrink-0 -rotate-2 sm:w-72 short:w-56" />
      <div className="flex flex-col items-center gap-3 short:items-start">
        <h2 id="found-map-title" className="text-2xl font-bold text-stone-900">
          Мапа скарбів!
        </h2>
        <p className="text-stone-700 italic">{FOUND_STORY[map.source]}</p>
        <Clue map={map} />
        <button type="button" onClick={onClose} autoFocus className={SEAL_BUTTON}>
          Сховати мапу
        </button>
      </div>
    </div>
  </Overlay>
)

const Clue = ({ map }: { map: TreasureMap }) => (
  <div className="flex flex-col gap-1 font-sans text-sm text-stone-700">
    <p>
      На звороті напис: <strong className="text-stone-900">«{whereabouts(map)}»</strong>.
    </p>
    <p>
      Знайди такий берег на морській карті. Коли підійдеш до хреста на {LANDING_RANGE} миль,
      марсовий його впізнає.
      {!map.hinted && ' Старий лоцман у будь-якій таверні може підказати відстань.'}
    </p>
  </div>
)

type FindsDialogProps = {
  game: GameState
  /** Opened from the captain's window: the collection alone, without the treasure map. */
  isRelicsOnly: boolean
  onDrop: () => void
  onDropGalleon: () => void
  onDropLetters: () => void
  onSellRelic: (relic: RelicId) => void
  onClose: () => void
}

/** The captain's rare finds: the treasure map in hand and every relic, found or still a shadow. */
export const FindsDialog = ({
  game,
  isRelicsOnly,
  onDrop,
  onDropGalleon,
  onDropLetters,
  onSellRelic,
  onClose,
}: FindsDialogProps) => {
  const map = isRelicsOnly ? undefined : game.wonders?.map
  const galleon = isRelicsOnly ? undefined : game.wonders?.galleon
  const dutchman = isRelicsOnly ? undefined : game.wonders?.dutchman
  const letters = dutchman?.stage === 'carrying' ? dutchman : undefined
  const found = game.career.relics ?? []
  const spares = game.spareRelics ?? []
  const [chosen, setChosen] = useState<RelicId>(spares[0] ?? found[0] ?? RELIC_IDS[0])
  return (
    <Overlay titleId="finds-title" onClose={onClose} className="max-w-3xl gap-3">
      <header className="flex items-center justify-between gap-3">
        <h2 id="finds-title" className="text-2xl font-bold text-stone-900">
          {isRelicsOnly ? 'Реліквії капітана' : 'Рідкісні знахідки'}
        </h2>
        <CloseButton onClose={onClose} />
      </header>
      <div className="flex flex-col gap-4 md:flex-row short:flex-row">
        {map && (
          <section
            aria-label="Мапа скарбів"
            className="flex flex-col items-center gap-3 md:w-72 md:shrink-0 short:w-60 short:shrink-0"
          >
            <CoastScrap map={map} className="w-64 max-w-full short:w-44" />
            <Clue map={map} />
            <GiveUp label="Викинути мапу" question="Точно викинути?" onDrop={onDrop} />
          </section>
        )}
        {galleon && <GalleonNote galleon={galleon} onDrop={onDropGalleon} />}
        {letters && <LettersNote port={letters.port} onDrop={onDropLetters} />}
        <section
          aria-label="Реліквії"
          className={`flex min-w-0 flex-1 flex-col gap-3 ${map || galleon || letters ? '' : 'short:flex-row short:gap-5'}`}
        >
          <div className="flex flex-col gap-2 short:flex-1">
            <h3 className="font-semibold text-stone-900">
              Зібрано{' '}
              <span className="font-sans text-sm font-normal text-stone-600 tabular-nums">
                {found.length} з {RELIC_IDS.length}
              </span>
            </h3>
            <ul className="grid grid-cols-5 gap-1.5 sm:gap-2">
              {RELIC_IDS.map((id) => (
                <li key={id}>
                  <RelicTile
                    id={id}
                    isFound={found.includes(id)}
                    spares={spares.filter((each) => each === id).length}
                    isChosen={chosen === id}
                    onChoose={() => setChosen(id)}
                  />
                </li>
              ))}
            </ul>
          </div>
          <div className="flex min-h-44 flex-col gap-3 short:min-h-0 short:flex-1">
            <RelicNote id={chosen} isMissing={!found.includes(chosen)} />
            <RelicSale game={game} id={chosen} onSell={() => onSellRelic(chosen)} />
          </div>
        </section>
      </div>
    </Overlay>
  )
}

type RelicTileProps = {
  id: RelicId
  isFound: boolean
  spares: number
  isChosen: boolean
  onChoose: () => void
}

const RelicTile = ({ id, isFound, spares, isChosen, onChoose }: RelicTileProps) => (
  <button
    type="button"
    onClick={onChoose}
    aria-pressed={isChosen}
    aria-label={`${RELICS[id].name}: ${isFound ? 'зібрано' : 'ще не знайдено'}${spares > 0 ? `, зайвих ${spares}` : ''}`}
    title={RELICS[id].name}
    className={`relative flex aspect-square w-full items-center justify-center rounded border p-1.5 hover:bg-amber-900/10 ${isChosen ? 'border-amber-900 bg-amber-900/15' : isFound ? 'border-amber-900/50 bg-[#fbf5e4]' : 'border-dashed border-amber-900/30 bg-[#efe1bd]/40'}`}
  >
    <RelicArt id={id} isShadow={!isFound} className="h-full w-full max-w-24" />
    {spares > 0 && (
      <span className="absolute right-0.5 bottom-0.5 rounded bg-[#5a3a1c] px-1 font-sans text-xs font-semibold text-amber-100">
        +{spares}
      </span>
    )}
  </button>
)

/** A relic's name, what it does and its tale. */
export const RelicNote = ({
  id,
  titleId,
  isShort = false,
  isMissing = false,
}: {
  id: RelicId
  titleId?: string
  /** Leaves the tale out on a phone held sideways, where there is no room for it. */
  isShort?: boolean
  /** Not found yet: where to look for it is told instead of the tale. */
  isMissing?: boolean
}) => (
  <div className="flex flex-col gap-1">
    <h4 id={titleId} className="text-lg font-semibold text-stone-900">
      {RELICS[id].name}
    </h4>
    <p className="font-sans text-sm font-semibold text-[#4f6b2a]">{relicEffect(id)}</p>
    <p className={`text-sm text-stone-700 italic ${isShort ? 'short:hidden' : ''}`}>
      {!isMissing
        ? RELICS[id].tale
        : id === KRAKEN_RELIC
          ? 'Ще не здобуте. Його можна взяти лише в переможеного Кракена.'
          : id === DUTCHMAN_RELIC
            ? 'Її віддає лише капітан «Летючого голландця».'
          : 'Ще не знайдена. Реліквії лежать на дні закопаних скринь.'}
    </p>
  </div>
)

/** The wreck in hand: where she lies, and what to do there. */
const GalleonNote = ({ galleon, onDrop }: { galleon: Galleon; onDrop: () => void }) => (
  <section
    aria-label="Затонулий галеон"
    className="flex flex-col items-center gap-3 md:w-72 md:shrink-0 short:w-60 short:shrink-0"
  >
    <DiveScene galleon={galleon} className="w-full rounded border border-amber-900/40" />
    <p className="font-sans text-sm text-stone-700">
      <strong className="text-stone-900">Затонулий галеон</strong> лежить{' '}
      {WRECK_SITES[galleon.site].where}. Місце позначено на морській карті, а водолазний дзвін уже
      в трюмі.
    </p>
    <GiveUp label="Забути про галеон" question="Точно забути?" onDrop={onDrop} />
  </section>
)

/** The letters of the dead in hand, and the port they are for. */
const LettersNote = ({ port, onDrop }: { port: Dutchman['port']; onDrop: () => void }) => (
  <section
    aria-label="Листи з «Летючого голландця»"
    className="flex flex-col items-center gap-3 md:w-72 md:shrink-0 short:w-60 short:shrink-0"
  >
    <DutchmanScene moment="letters" className="w-full rounded border border-amber-900/40" />
    <p className="font-sans text-sm text-stone-700">
      <strong className="text-stone-900">Листи з «Летючого голландця»</strong> треба довезти{' '}
      <strong className="text-stone-900">{portTo(port)}</strong>. Строку немає.
    </p>
    <GiveUp label="Віддати листи морю" question="Точно віддати?" onDrop={onDrop} />
  </section>
)

type GiveUpProps = { label: string; question: string; onDrop: () => void }

/** Giving an adventure up for good takes a second tap. */
const GiveUp = ({ label, question, onDrop }: GiveUpProps) => {
  const [isAsking, setAsking] = useState(false)
  return (
    <button
      type="button"
      onClick={() => (isAsking ? onDrop() : setAsking(true))}
      onBlur={() => setAsking(false)}
      className={`${INK_BUTTON} min-h-11`}
    >
      {isAsking ? question : label}
    </button>
  )
}
