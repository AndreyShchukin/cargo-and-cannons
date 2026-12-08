import { PORT_IDS, PORTS, type PortId } from '../data/ports.ts'

type TestControlsProps = {
  currentPortId: PortId
  onGoToPort: (portId: PortId) => void
  onNextDay: () => void
}

/** Temporary: instant travel and skipping days, until the map arrives (evening 5). */
export const TestControls = ({ currentPortId, onGoToPort, onNextDay }: TestControlsProps) => (
  <aside className="flex flex-wrap items-center gap-2 rounded border border-dashed border-slate-600 px-3 py-2 text-sm">
    <span className="mr-1 text-xs uppercase tracking-wide text-slate-500">
      Тест, до появи карти:
    </span>
    {PORT_IDS.map((portId) => (
      <button
        key={portId}
        type="button"
        onClick={() => onGoToPort(portId)}
        disabled={portId === currentPortId}
        className="rounded px-2 py-1 text-slate-300 hover:bg-slate-700 disabled:bg-slate-700 disabled:text-amber-100"
      >
        {PORTS[portId].name}
      </button>
    ))}
    <button
      type="button"
      onClick={onNextDay}
      className="ml-auto rounded bg-slate-700 px-3 py-1 text-slate-100 hover:bg-slate-600"
    >
      Наступний день
    </button>
  </aside>
)
