
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .catch((error) => {
        console.error('MOVVAL service worker registration failed:', error)
      })
  })
}

import './firebase.js'
import React from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AdminDashboard from './AdminDashboard.jsx'


class MOVVALErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null, componentStack: '' }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('MOVVAL application crash:', error, info)
    this.setState({ componentStack: info.componentStack || '' })
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          padding: '24px',
          margin: '16px',
          background: '#fff',
          color: '#991b1b',
          borderRadius: '12px',
          overflowWrap: 'anywhere'
        }}>
          <h2>MOVVAL encountered an error</h2>
          <p>{this.state.error.message || 'Unknown application error'}</p>
          <pre style={{whiteSpace: 'pre-wrap', fontSize: '12px'}}>{this.state.error.stack}{'\n'}{this.state.componentStack}</pre>
          <button onClick={() => window.location.reload()}>
            Reload MOVVAL
          </button>
        </div>
      )
    }

    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <MOVVALErrorBoundary>{window.location.pathname === '/admin' ? <AdminDashboard /> : <App />}</MOVVALErrorBoundary>
)
