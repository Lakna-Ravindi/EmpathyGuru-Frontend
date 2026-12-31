// src/main.jsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import './i18n'
import { removeLegacyLocalStorage } from './utils/authSession'
import App from './App.jsx'
import './index.css'
import './components/common/appTheme.css'

removeLegacyLocalStorage()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
