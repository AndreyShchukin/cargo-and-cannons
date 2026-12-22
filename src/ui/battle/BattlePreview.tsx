import { useState } from 'react'
import type { LiveOutcome } from '../../state/game.ts'
import { PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { LiveBattleScene } from './LiveBattleScene.tsx'

/** How each ending reads on the preview's closing card. */
const ENDINGS: Record<LiveOutcome['end'], string> = {
  sunk: 'Ворог пішов на дно.',
  captured: 'Ворога взято на абордаж.',
  beaten: 'Нас розбили.',
  withdrew: 'Ворог відійшов.',
  escaped: 'Ми відірвалися.',
}

/** ?battle3d&board starts the ships side by side, to try the fight for the deck at once. */
const alongside = new URLSearchParams(window.location.search).has('board')

/**
 * The battle on its own page (address ending in ?battle3d), for trying the 3D
 * sea without sailing out to meet a pirate: our fluyt against the Salé xebec.
 * Nothing here touches a saved game.
 */
export const BattlePreview = () => {
  const [round, setRound] = useState(1)
  const [outcome, setOutcome] = useState<LiveOutcome | undefined>(undefined)
  if (outcome)
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#5f736d] p-4 font-serif">
        <section className={`${PARCHMENT_CARD} flex w-full max-w-sm flex-col gap-3 px-4 py-4 text-center`}>
          <h2 className="text-xl font-bold text-stone-900">Бій скінчився</h2>
          <p className="text-stone-700">{ENDINGS[outcome.end]}</p>
          <button
            type="button"
            onClick={() => {
              setOutcome(undefined)
              setRound((n) => n + 1)
            }}
            className={`${SEAL_BUTTON} mx-auto w-44`}
          >
            Ще раз
          </button>
        </section>
      </div>
    )
  return (
    <LiveBattleScene
      key={round}
      setup={{
        foe: 'sale-rover',
        ship: { type: 'fluyt', hull: 110, cannons: 8 },
        sailors: alongside ? 40 : 22,
        speed: 100,
        charges: 120,
        seed: 1600 + round * 7919,
        alongside,
        // On the boarding trial some of the crew have seen fights before, so the ranks show.
        ...(alongside && { drill: { seasoned: 0.3, veteran: 0.2 } }),
      }}
      opening="Пробний бій: твій флейт проти шебеки корсарів із Сале."
      onFinish={setOutcome}
      view="3d"
    />
  )
}
