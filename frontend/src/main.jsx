/**
 * FILE PURPOSE:
 * Main client entry point for React application.
 * Mounts the `App` component into the `index.html` root DOM element.
 * 
 * CONNECTIONS & ROUTING:
 * - Bootstrapped automatically by Vite when starting the frontend application.
 * - Renders `frontend/src/App.jsx`.
 */

import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Register only built apps on origins that support secure service workers.
if(import.meta.env.PROD && window.isSecureContext && 'serviceWorker' in navigator){
  window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(error=>console.warn('[HostelHub] Offline notice setup unavailable:',error.message));});
}
