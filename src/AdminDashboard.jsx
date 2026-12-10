import { useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth } from './firebase'

const WORKER_URL = 'https://movval-routing.brightdeltta.workers.dev/admin/overview'

const sections = [
  {
    title: 'MOVVAL USERS',
    items: [
      ['users', 'Total users'],
      ['transporters', 'Transporters'],
      ['available', 'Free – open for jobs'],
      ['busy', 'Booked – on a job'],
    ],
  },
  {
    title: 'DELIVERIES',
    items: [
      ['moves', 'Total move requests'],
      ['openMoves', 'Open requests'],
      ['bookedMoves', 'Booked moves'],
      ['bookings', 'Total bookings'],
      ['activeBookings', 'Active bookings'],
    ],
  },
  {
    title: 'OFFERS',
    items: [
      ['offers', 'Total offers'],
      ['pendingOffers', 'Pending offers'],
    ],
  },
  {
    title: 'SUBSCRIPTIONS & PAYMENTS',
    items: [
      ['trial', 'Free trials'],
      ['activeSubscriptions', 'Active subscriptions'],
      ['gracePeriod', 'Grace period'],
      ['restricted', 'Restricted accounts'],
      ['paidPayments', 'Confirmed payment records'],
    ],
  },
]

export default function AdminDashboard() {
  const [user, setUser] = useState(null)
  const [authReady, setAuthReady] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    return onAuthStateChanged(auth, currentUser => {
      setUser(currentUser)
      setAuthReady(true)
      setMetrics(null)
      setError('')
    })
  }, [])

  useEffect(() => {
    if (!user) return

    let cancelled = false

    async function loadMetrics() {
      setLoading(true)
      setError('')

      try {
        const token = await user.getIdToken()
        const response = await fetch(WORKER_URL, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            response.status === 403
              ? 'Access denied. This account is not the authorised MOVVAL administrator.'
              : data.error || 'Unable to load dashboard.'
          )
        }

        if (!cancelled) setMetrics(data.metrics)
      } catch (err) {
        if (!cancelled) setError(err.message || 'Unable to connect to MOVVAL.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadMetrics()
    return () => { cancelled = true }
  }, [user])

  async function handleLogin(event) {
    event.preventDefault()
    setBusy(true)
    setError('')

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password)
      setPassword('')
    } catch (err) {
      setError(err.code === 'auth/invalid-credential'
        ? 'Incorrect email or password.'
        : err.message || 'Sign-in failed.')
    } finally {
      setBusy(false)
    }
  }

  const page = {
    minHeight: '100vh',
    background: '#f3f6f8',
    color: '#142b43',
    fontFamily: 'Arial, sans-serif',
    padding: '20px',
    boxSizing: 'border-box',
  }

  const panel = {
    background: '#fff',
    borderRadius: '12px',
    padding: '18px',
    boxShadow: '0 2px 10px rgba(0,0,0,0.05)',
  }

  if (!authReady) {
    return <main style={page}><p>Loading secure admin access...</p></main>
  }

  if (!user) {
    return (
      <main style={{ ...page, display: 'grid', placeItems: 'center' }}>
        <form onSubmit={handleLogin} style={{ ...panel, width: '100%', maxWidth: '380px', boxSizing: 'border-box' }}>
          <h1 style={{ marginTop: 0 }}>MOVVAL Admin</h1>
          <p>Private administrator sign-in</p>
          <label style={{ display: 'block', marginBottom: '6px' }}>Email address</label>
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={event => setEmail(event.target.value)}
            style={{ width: '100%', padding: '12px', marginBottom: '14px', boxSizing: 'border-box' }}
          />
          <label style={{ display: 'block', marginBottom: '6px' }}>Password</label>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={event => setPassword(event.target.value)}
            style={{ width: '100%', padding: '12px', marginBottom: '14px', boxSizing: 'border-box' }}
          />
          {error && <p role="alert" style={{ color: '#b42318' }}>{error}</p>}
          <button disabled={busy} style={{ width: '100%', padding: '13px', background: '#12304a', color: '#fff', border: 0, borderRadius: '8px' }}>
            {busy ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </main>
    )
  }

  return (
    <main style={page}>
      <header style={{ ...panel, marginBottom: '18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ margin: 0 }}>MOVVAL Admin</h1>
          <p style={{ marginBottom: 0, color: '#64748b' }}>Private platform overview · Read only</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button onClick={() => window.location.reload()} style={{ padding: '10px 14px' }}>Refresh</button>
          <button onClick={() => signOut(auth)} style={{ padding: '10px 14px' }}>Sign out</button>
        </div>
      </header>

      {loading && <p>Loading platform figures...</p>}
      {error && <div role="alert" style={{ ...panel, color: '#b42318', marginBottom: '16px' }}>{error}</div>}

      {metrics && sections.map(section => (
        <section key={section.title} style={{ marginBottom: '22px' }}>
          <h2 style={{ fontSize: '15px', letterSpacing: '0.5px' }}>{section.title}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '12px' }}>
            {section.items.map(([key, label]) => (
              <article key={key} style={panel}>
                <div style={{ color: '#64748b', fontSize: '13px', marginBottom: '12px' }}>{label}</div>
                <div style={{ fontSize: '27px', fontWeight: 700 }}>{metrics[key] ?? '—'}</div>
              </article>
            ))}
          </div>
        </section>
      ))}

      {!loading && !error && !metrics && (
        <div style={panel}>No dashboard data available yet.</div>
      )}
    </main>
  )
}
