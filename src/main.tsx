import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './ui/App.tsx'
import { KrakenPreview } from './ui/battle/KrakenPreview.tsx'
import { BattlePreview } from './ui/battle/BattlePreview.tsx'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element #root not found')

const query = new URLSearchParams(window.location.search)

createRoot(rootElement).render(
  <StrictMode>
    {/* ?battle3d opens a trial battle on its own, to try the 3D sea; ?kraken the fight with the beast. */}
    {query.has('battle3d') ? <BattlePreview /> : query.has('kraken') ? <KrakenPreview /> : <App />}
  </StrictMode>,
)
