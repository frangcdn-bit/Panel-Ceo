import React, { useState, useMemo } from 'react'
import { useAuth } from './useAuth.js'
import { useSupabaseStore } from './useSupabaseStore.js'
import { isSupabaseConfigured } from './supabaseClient.js'
import PanelVentas from './PanelVentas.jsx'
import PanelInversion from './PanelInversion.jsx'
import PanelComisiones from './PanelComisiones.jsx'
import PanelGastos from './PanelGastos.jsx'
import PanelEntrenadores from './PanelEntrenadores.jsx'
import PanelDelivery from './PanelDelivery.jsx'
import PanelEntrenadores2 from './PanelEntrenadores2.jsx'
import { Button, Card } from './ui.jsx'
import { CLOSERS, SETTERS, calcularTramoCOO } from './model.js'

const NAV_PRINCIPAL = [
  { id: 'ventas', label: 'Ventas y clientes' },
  { id: 'inversion', label: 'Inversión en ads' },
  { id: 'entrenadores', label: 'Entrenadores (Trello)' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'entrenadores2', label: 'Entrenadores' },
]

const NAV_SECUNDARIO = [
  { id: 'comisiones', label: 'Comisiones' },
  { id: 'gastos', label: 'Gastos operativos' },
]

function ConfigMissing() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <Card className="max-w-lg p-8 text-center">
        <div className="font-display text-2xl mb-3">Falta conectar Supabase</div>
        <p className="text-muted text-sm leading-relaxed">
          No se han encontrado las variables de entorno <code className="text-gold">VITE_SUPABASE_URL</code> y{' '}
          <code className="text-gold">VITE_SUPABASE_ANON_KEY</code>. Copia <code>.env.example</code> a{' '}
          <code>.env</code>, rellena los valores de tu proyecto de Supabase (Project Settings → API) y reinicia
          la app. Revisa el README para el paso a paso completo.
        </p>
      </Card>
    </div>
  )
}

function LoginGate({ onSignIn, errorMsg }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setSubmitting(true)
    await onSignIn(email, password)
    setSubmitting(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="font-display text-3xl tracking-tight">Panel <span className="text-gold">CEO</span></div>
          <p className="text-muted text-sm mt-2">Control de ventas, atribución y finanzas del equipo</p>
        </div>
        <form onSubmit={handleSubmit} className="bg-panel border border-line rounded-2xl p-6 flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted">Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="tu@empresa.com"
              className="bg-panel2 border border-line rounded-lg px-3 py-2 text-sm focus-ring focus:border-gold/50"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted">Contraseña</span>
            <input
              type="password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              className="bg-panel2 border border-line rounded-lg px-3 py-2 text-sm focus-ring focus:border-gold/50"
            />
          </label>
          {errorMsg && <div className="text-coral text-xs">{errorMsg}</div>}
          <Button type="submit" className="mt-2" disabled={submitting}>
            {submitting ? 'Entrando…' : 'Entrar al panel'}
          </Button>
        </form>
        <p className="text-center text-xs text-muted mt-4">
          Acceso solo para cuentas creadas por el administrador (CEO, COO, Mano Derecha).
        </p>
      </div>
    </div>
  )
}

export default function App() {
  if (!isSupabaseConfigured) {
    return <ConfigMissing />
  }
  return <AuthenticatedApp />
}

function AuthenticatedApp() {
  const { session, authLoading, signIn, signOut } = useAuth()
  const [loginError, setLoginError] = useState('')

  async function handleSignIn(email, password) {
    const error = await signIn(email, password)
    setLoginError(error ? 'Email o contraseña incorrectos.' : '')
  }

  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center text-muted text-sm">Cargando…</div>
  }

  if (!session) {
    return <LoginGate onSignIn={handleSignIn} errorMsg={loginError} />
  }

  return <Dashboard session={session} onSignOut={signOut} />
}

function Dashboard({ session, onSignOut }) {
  const store = useSupabaseStore(session)
  const [seccion, setSeccion] = useState('principal')
  const [tabPrincipal, setTabPrincipal] = useState('ventas')
  const [tabSecundario, setTabSecundario] = useState('comisiones')

  const totalComisionesGlobal = useMemo(() => {
    const clientes = store.data.clientes
    const facturado = clientes.reduce((s, c) => s + (Number(c.facturado) || 0), 0)
    const recolectado = clientes.reduce((s, c) => s + (Number(c.recolectado) || 0), 0)
    const comCloser = CLOSERS.reduce((sum, closer) => {
      const f = clientes.filter(c => c.closer === closer.id).reduce((s, c) => s + (Number(c.facturado) || 0), 0)
      return sum + f * closer.rate
    }, 0)
    const comSetter = SETTERS.reduce((sum, setter) => {
      const f = clientes.filter(c => c.setter === setter.id).reduce((s, c) => s + (Number(c.facturado) || 0), 0)
      return sum + f * setter.rate
    }, 0)
    const tramo = calcularTramoCOO(facturado, recolectado)
    const comCOO = recolectado * tramo.rate
    return comCloser + comSetter + comCOO
  }, [store.data.clientes])

  const navActual = seccion === 'principal' ? NAV_PRINCIPAL : NAV_SECUNDARIO
  const tabActual = seccion === 'principal' ? tabPrincipal : tabSecundario
  const setTabActual = seccion === 'principal' ? setTabPrincipal : setTabSecundario

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-line sticky top-0 z-30 bg-ink/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="font-display text-xl">Panel <span className="text-gold">CEO</span></div>
            <span className="hidden sm:inline text-xs text-muted px-2 py-1 rounded-md bg-panel2 border border-line">
              {session.user.email}
            </span>
            <span className="flex items-center gap-1.5 text-[11px] text-mint">
              <span className="w-1.5 h-1.5 rounded-full bg-mint inline-block" />
              En vivo
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden md:flex items-center bg-panel2 border border-line rounded-lg p-1">
              <button
                onClick={() => setSeccion('principal')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${seccion === 'principal' ? 'bg-gold text-ink' : 'text-muted hover:text-[#E7E9EE]'}`}
              >
                Panel principal
              </button>
              <button
                onClick={() => setSeccion('secundario')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${seccion === 'secundario' ? 'bg-gold text-ink' : 'text-muted hover:text-[#E7E9EE]'}`}
              >
                Comisiones &amp; gastos
              </button>
            </div>
            <Button variant="ghost" onClick={store.exportJSON} className="hidden sm:inline-flex">Exportar copia</Button>
            <Button variant="ghost" onClick={onSignOut}>Salir</Button>
          </div>
        </div>
        <div className="md:hidden flex border-t border-line">
          <button
            onClick={() => setSeccion('principal')}
            className={`flex-1 py-2.5 text-xs font-medium ${seccion === 'principal' ? 'text-gold border-b-2 border-gold' : 'text-muted'}`}
          >
            Panel principal
          </button>
          <button
            onClick={() => setSeccion('secundario')}
            className={`flex-1 py-2.5 text-xs font-medium ${seccion === 'secundario' ? 'text-gold border-b-2 border-gold' : 'text-muted'}`}
          >
            Comisiones &amp; gastos
          </button>
        </div>
        <div className="max-w-7xl mx-auto px-6 flex gap-1 pb-2 overflow-x-auto">
          {navActual.map(t => (
            <button
              key={t.id}
              onClick={() => setTabActual(t.id)}
              className={`px-3 py-1.5 rounded-lg text-sm whitespace-nowrap transition-colors ${tabActual === t.id ? 'bg-panel2 text-gold border border-gold/30' : 'text-muted hover:text-[#E7E9EE] border border-transparent'}`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {store.error && (
        <div className="max-w-7xl mx-auto w-full px-6 pt-4">
          <div className="bg-coral/10 border border-coral/30 text-coral text-sm rounded-lg px-4 py-2.5 flex items-center justify-between">
            <span>{store.error}</span>
            <button onClick={store.clearError} className="text-coral/70 hover:text-coral">×</button>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {store.loading ? (
          <div className="text-muted text-sm py-16 text-center">Cargando datos…</div>
        ) : (
          <>
            {seccion === 'principal' && tabPrincipal === 'ventas' && <PanelVentas store={store} />}
            {seccion === 'principal' && tabPrincipal === 'inversion' && (
              <PanelInversion store={store} clientesFiltrados={store.data.clientes} />
            )}
            {seccion === 'principal' && tabPrincipal === 'entrenadores' && <PanelEntrenadores />}
            {seccion === 'principal' && tabPrincipal === 'delivery' && <PanelDelivery />}
            {seccion === 'principal' && tabPrincipal === 'entrenadores2' && <PanelEntrenadores2 />}
            {seccion === 'secundario' && tabSecundario === 'comisiones' && (
              <PanelComisiones clientes={store.data.clientes} />
            )}
            {seccion === 'secundario' && tabSecundario === 'gastos' && (
              <PanelGastos store={store} totalComisiones={totalComisionesGlobal} clientes={store.data.clientes} />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-line py-4">
        <div className="max-w-7xl mx-auto px-6 text-xs text-muted flex justify-between flex-wrap gap-2">
          <span>Datos compartidos en tiempo real entre CEO, COO y Mano Derecha.</span>
          <span>Panel CEO — uso interno</span>
        </div>
      </footer>
    </div>
  )
}
