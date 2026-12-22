import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { ControlRoomGlassyWeb } from './control-room-glassy-web'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ minHeight: '100%', display: 'grid', placeItems: 'center', padding: 24 }}>
      <ControlRoomGlassyWeb theme="dark" />
    </div>
  </StrictMode>,
)
