import { useEffect, useState } from "react";
import { playSound } from "../../audio/sounds.ts";
import type { ShipTypeId } from "../../data/ships.ts";
import type { SeaEvent } from "../../engine/events.ts";
import { PARCHMENT_CARD, SEAL_BUTTON } from "../theme.ts";
import { describeSeaEvent } from "./seaEventText.ts";
import { SeaEventScene } from "./SeaEventScene.tsx";
import { SCENE_MS } from "./seaScene.ts";

type SeaEventCardProps = {
  event: SeaEvent;
  shipType: ShipTypeId;
  onClose: () => void;
};

const prefersStill = (): boolean =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/**
 * What happened at sea, on a parchment card in the middle of the map: first
 * the scene plays out with the player's own ship, then the outcome and «Далі»
 * appear. A tap on the scene skips to the end. Time waits for «Далі».
 */
export const SeaEventCard = ({
  event,
  shipType,
  onClose,
}: SeaEventCardProps) => {
  const { title, story, outcome } = describeSeaEvent(event);
  // A storm just steered through has been seen already.
  const isSeen = event.kind === "storm" && event.helm !== undefined;
  const [still] = useState(() => isSeen || prefersStill());
  const [done, setDone] = useState(still);
  const [skipped, setSkipped] = useState(false);
  useEffect(() => {
    if (done) return;
    const timer = window.setTimeout(() => setDone(true), SCENE_MS[event.kind]);
    return () => window.clearTimeout(timer);
  }, [done, event.kind]);
  const { kind } = event;
  useEffect(() => {
    if (kind === "storm" && !isSeen) playSound({ sound: "storm" });
  }, [kind, isSeen]);
  const skip = () => {
    if (done) return;
    setDone(true);
    setSkipped(true);
  };
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-stone-900/30 safe-p-3 sm:safe-p-4">
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="sea-event-title"
        className={`${PARCHMENT_CARD} sea-event-in flex max-h-full w-full max-w-md flex-col sm:max-w-lg items-center gap-3 overflow-y-auto px-4 py-4 text-center font-serif sm:px-5 sm:py-5`}
      >
        <h2 id="sea-event-title" className="text-2xl font-bold text-stone-900">
          {title}
        </h2>
        <div className="w-full cursor-pointer" onClick={skip}>
          <SeaEventScene
            event={event}
            shipType={shipType}
            still={still || skipped}
          />
        </div>
        <p className="text-stone-700 italic">{story}</p>
        {done ? (
          <>
            <ul className="sea-outcome-in flex flex-col gap-1 font-sans text-sm font-semibold text-stone-800">
              {outcome.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={onClose}
              autoFocus
              className={`${SEAL_BUTTON} sea-outcome-in mt-1 w-40`}
            >
              Далі
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={skip}
            autoFocus
            className="font-sans text-sm text-stone-600 underline decoration-dotted underline-offset-4"
          >
            Пропустити
          </button>
        )}
      </article>
    </div>
  );
};
