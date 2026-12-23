import { useState } from 'react'
import type { KrakenEnd, KrakenFight } from '../../engine/kraken.ts'
import { PARCHMENT_CARD, SEAL_BUTTON } from '../theme.ts'
import { KrakenScene } from './KrakenScene.tsx'

const ENDINGS: Record<KrakenEnd, string> = {
  slain: 'Кракен пішов на дно. Море знову чисте.',
  beaten: 'Кракен потрощив корабель, узяв своє і відпустив тебе на плаву.',
  escaped: 'Ти відірвався від Кракена.',
}

/** ?kraken&stage=grip starts with an arm seizing the ship, ?kraken&stage=head with the head coming up. */
const stage = new URLSearchParams(window.location.search).get('stage')

/**
 * The fight with the Kraken on its own page (address ending in ?kraken), for
 * trying it without waiting to meet the beast. Nothing here touches a saved game.
 */
export const KrakenPreview = () => {
  const [round, setRound] = useState(1)
  const [over, setOver] = useState<KrakenFight | undefined>(undefined)
  if (over?.end)
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#5f736d] p-4 font-serif">
        <section
          className={`${PARCHMENT_CARD} flex w-full max-w-sm flex-col gap-3 px-4 py-4 text-center`}
        >
          <h2 className="text-xl font-bold text-stone-900">Бій скінчився</h2>
          <p className="text-stone-700">{ENDINGS[over.end]}</p>
          <p className="font-sans text-sm text-stone-600">Втрачено моряків: {over.lost}</p>
          <button
            type="button"
            onClick={() => {
              setOver(undefined)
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
    <KrakenScene
      key={round}
      setup={{
        ship: { type: 'fluyt', hull: 110, cannons: 12 },
        sailors: 36,
        speed: 100,
        charges: 160,
        seed: 1600 + round * 7919,
        ...(stage === 'grip' && { seized: true }),
        ...(stage === 'head' && { armsLost: 2 }),
      }}
      opening="Вода темніє, риба тікає на поверхню. Навколо корабля здіймаються щупальця."
      onFinish={setOver}
    />
  )
}
