import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.jsx'
import AuthProvider from '@/contexts/AuthProvider'

// BrowserRouter active le routage : l'URL du navigateur décide de la page affichée
// AuthProvider rend l'utilisateur connecté accessible à toutes les pages (useAuth)
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)
