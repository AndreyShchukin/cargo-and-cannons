import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './ui/App.tsx'
import { BattlePreview } from './ui/battle/BattlePreview.tsx'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element #root not found')

createRoot(rootElement).render(
  <StrictMode>
    {/* ?battle3d opens a trial battle on its own, to try the 3D sea. */}
    {new URLSearchParams(window.location.search).has('battle3d') ? <BattlePreview /> : <App />}
  </StrictMode>,
)
