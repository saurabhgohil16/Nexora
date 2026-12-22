import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { GlassAdminWeb } from './glass-admin-web'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div style={{ minHeight: '100%', display: 'grid', placeItems: 'center', padding: 24 }}>
      <GlassAdminWeb theme="dark" />
    </div>
  </StrictMode>,
)
