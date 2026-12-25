/** A small gilt count of rewards still to be taken, on the corner of what leads to them. */
export const WaitingBadge = ({ count }: { count: number }) =>
  count > 0 ? (
    // A new count is a new badge: it pops in again.
    <span
      key={count}
      aria-label={`Нагород чекає: ${count}`}
      className="reward-badge absolute -top-1.5 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border border-[#80560f] bg-[#e9b866] px-1 font-sans text-[11px] leading-none font-bold text-[#3f2708] tabular-nums"
    >
      {count}
    </span>
  ) : null
