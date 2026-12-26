import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { App } from './ui/App.tsx'
import { KrakenPreview } from './ui/battle/KrakenPreview.tsx'
import {
  BoardingPreview,
  DivePreview,
  StormPreview,
  WhalePreview,
} from './ui/adventure/AdventurePreviews.tsx'
import { BattlePreview } from './ui/battle/BattlePreview.tsx'

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element #root not found')

const query = new URLSearchParams(window.location.search)

/** Trial pages by the end of the address: a battle in 3D, the Kraken, a dive to the galleon, the whale's back, the Dutchman's deck, a storm. */
const pageOf = () => {
  if (query.has('battle3d')) return <BattlePreview />
  if (query.has('kraken')) return <KrakenPreview />
  if (query.has('dive')) return <DivePreview />
  if (query.has('whale')) return <WhalePreview />
  if (query.has('storm')) return <StormPreview />
  if (query.has('dutchman')) return <BoardingPreview />
  return <App />
}

const show = () => createRoot(rootElement).render(<StrictMode>{pageOf()}</StrictMode>)

// Spelled out here, not as IS_APP, so the website's build leaves the phone's code out.
if (import.meta.env.MODE === 'app') void import('./platform/start.ts').then(({ startApp }) => startApp()).then(show)
else show()
