import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import { initOfflineSync } from '@/lib/offline/sync'
import { registerServiceWorker } from '@/lib/offline/serviceWorker'
import '@/index.css'

initOfflineSync()
registerServiceWorker()

ReactDOM.createRoot(document.getElementById('root')).render(
  <App />
)