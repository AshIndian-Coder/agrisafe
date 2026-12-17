import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './motion.css'
import App from './App'
import { CursorGlow } from './components/common/CursorGlow'
import { SheetDrag } from './components/common/SheetDrag'
import { MotionLayer } from './components/common/MotionLayer'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <CursorGlow />
    <MotionLayer />
    <SheetDrag />
  </StrictMode>,
)
