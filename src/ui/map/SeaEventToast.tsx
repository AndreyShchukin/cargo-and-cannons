import { useEffect, useRef } from "react";
import type { ShipTypeId } from "../../data/ships.ts";
import type { SeaEvent } from "../../engine/events.ts";
import { PARCHMENT_CARD } from "../theme.ts";
import { describeSeaEvent } from "./seaEventText.ts";
import { SeaEventScene } from "./SeaEventScene.tsx";
import { SCENE_MS } from "./seaScene.ts";

/** How long the good news stays after its little scene has played, in milliseconds. */
export const TOAST_LINGER_MS = 1800;

type SeaEventToastProps = {
  event: SeaEvent;
  shipType: ShipTypeId;
  onClose: () => void;
};

/**
 * Good luck at sea in passing: a small card under the HUD with the scene in
 * miniature and what it brought. The clock keeps running; the card leaves on
 * its own, or at a tap.
 */
export const SeaEventToast = ({
  event,
  shipType,
  onClose,
}: SeaEventToastProps) => {
  const { title, outcome } = describeSeaEvent(event);
  // The map redraws many times a second under way; only a new event restarts the timer.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const timer = window.setTimeout(
      () => close.current(),
      SCENE_MS[event.kind] + TOAST_LINGER_MS,
    );
    return () => window.clearTimeout(timer);
  }, [event]);
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[calc(6rem+env(safe-area-inset-top))] z-20 flex justify-center px-3 sm:top-[calc(5rem+env(safe-area-inset-top))]">
      <button
        type="button"
        role="status"
        aria-live="polite"
        onClick={onClose}
        className={`${PARCHMENT_CARD} sea-toast pointer-events-auto flex w-full max-w-xs items-center gap-3 px-2 py-2 text-left font-serif`}
        style={{
          animationDuration: `${SCENE_MS[event.kind] + TOAST_LINGER_MS}ms`,
        }}
      >
        <span className="w-28 shrink-0 sm:w-32">
          <SeaEventScene event={event} shipType={shipType} still={false} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-base font-bold text-stone-900">{title}</span>
          {outcome.map((line) => (
            <span
              key={line}
              className="font-sans text-xs font-semibold text-stone-700"
            >
              {line}
            </span>
          ))}
        </span>
      </button>
    </div>
  );
};
