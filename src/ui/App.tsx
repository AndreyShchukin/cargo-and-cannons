import { PortScreen } from './PortScreen.tsx'
import { TestControls } from './TestControls.tsx'
import { useGame } from './useGame.ts'

export const App = () => {
  const { game, notice, buy, sell, nextDay, goToPort } = useGame()
  return (
    <main className="min-h-screen bg-slate-900 px-6 py-8 text-slate-200">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <TestControls currentPortId={game.portId} onGoToPort={goToPort} onNextDay={nextDay} />
        <PortScreen game={game} notice={notice} onBuy={buy} onSell={sell} />
      </div>
    </main>
  )
}
