import React, { useState, useEffect, useMemo } from 'react'
import { Card, StatCard, Select, Input, Badge, Button } from './ui.jsx'

// === CONFIGURACIÓN DE TRELLO ===
// Las claves se leen de variables de entorno (.env) — nunca se escriben en el código.
const TRELLO_API_KEY = import.meta.env.VITE_TRELLO_API_KEY
const TRELLO_TOKEN = import.meta.env.VITE_TRELLO_TOKEN
const TRELLO_BOARD_ID = import.meta.env.VITE_TRELLO_BOARD_ID

const AUTH = `key=${TRELLO_API_KEY}&token=${TRELLO_TOKEN}`

// Colores de portada de Trello → estado del cliente
const COLOR_ESTADO = {
  red: { label: 'Va mal', tone: 'coral' },
  yellow: { label: 'Va regular', tone: 'gold' },
  green: { label: 'Va bien', tone: 'mint' },
  orange: { label: 'Va regular', tone: 'gold' },
  purple: { label: 'Atención', tone: 'violet' },
  blue: { label: 'En seguimiento', tone: 'sky' },
}

function estadoDeTarjeta(card) {
  // Trello puede dar el color en cover.color o en labels si no hay portada de color sólido
  const color = card.cover?.color || null
  if (color && COLOR_ESTADO[color]) return COLOR_ESTADO[color]
  return { label: 'Sin estado', tone: 'default' }
}

function diasHasta(fechaISO) {
  if (!fechaISO) return null
  const hoy = new Date()
  const fecha = new Date(fechaISO)
  const diffMs = fecha.setHours(0,0,0,0) - hoy.setHours(0,0,0,0)
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

function fmtFecha(fechaISO) {
  if (!fechaISO) return '—'
  const f = new Date(fechaISO)
  return f.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })
}

export default function PanelEntrenadores() {
  const [listas, setListas] = useState([])
  const [tarjetas, setTarjetas] = useState([])
  const [etiquetas, setEtiquetas] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filtroLista, setFiltroLista] = useState('todas')
  const [filtroEstado, setFiltroEstado] = useState('todos')
  const [busqueda, setBusqueda] = useState('')
  const [ultimaActualizacion, setUltimaActualizacion] = useState(null)

  if (!TRELLO_API_KEY || !TRELLO_TOKEN || !TRELLO_BOARD_ID) {
    return (
      <Card className="p-6">
        <div className="text-coral font-medium mb-2">Falta conectar Trello</div>
        <p className="text-muted text-sm">
          No se han encontrado las variables <code className="text-gold">VITE_TRELLO_API_KEY</code>,{' '}
          <code className="text-gold">VITE_TRELLO_TOKEN</code> y <code className="text-gold">VITE_TRELLO_BOARD_ID</code>{' '}
          en tu archivo <code>.env</code>. Añádelas y reinicia la app.
        </p>
      </Card>
    )
  }

  async function cargarDatos() {
    setLoading(true)
    setError('')
    try {
      const [listasRes, tarjetasRes, labelsRes] = await Promise.all([
        fetch(`https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/lists?${AUTH}&fields=name`),
        fetch(`https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/cards?${AUTH}&fields=name,idList,due,dueComplete,labels,cover,desc,url&labels=true`),
        fetch(`https://api.trello.com/1/boards/${TRELLO_BOARD_ID}/labels?${AUTH}`),
      ])

      if (!listasRes.ok || !tarjetasRes.ok) {
        throw new Error('No se pudo conectar con Trello. Revisa la API Key, el Token o el ID del tablero.')
      }

      const listasData = await listasRes.json()
      const tarjetasData = await tarjetasRes.json()
      const labelsData = await labelsRes.json()

      setListas(listasData)
      setTarjetas(tarjetasData)
      setEtiquetas(labelsData)
      setUltimaActualizacion(new Date())
    } catch (e) {
      setError(e.message || 'Error al cargar Trello')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    cargarDatos()
    // Refresco automático cada 5 minutos
    const interval = setInterval(cargarDatos, 5 * 60 * 1000)
    return () => clearInterval(interval)
  }, [])

  const listaById = useMemo(() => {
    const map = {}
    for (const l of listas) map[l.id] = l.name
    return map
  }, [listas])

  const tarjetasFiltradas = useMemo(() => {
    return tarjetas.filter(c => {
      if (filtroLista !== 'todas' && c.idList !== filtroLista) return false
      if (filtroEstado !== 'todos') {
        const est = estadoDeTarjeta(c)
        if (filtroEstado === 'mal' && est.tone !== 'coral') return false
        if (filtroEstado === 'regular' && est.tone !== 'gold') return false
        if (filtroEstado === 'bien' && est.tone !== 'mint') return false
      }
      if (busqueda && !c.name.toLowerCase().includes(busqueda.toLowerCase())) return false
      return true
    })
  }, [tarjetas, filtroLista, filtroEstado, busqueda])

  // Renovaciones próximas (próximos 14 días, sin completar)
  const renovacionesProximas = useMemo(() => {
    return tarjetas
      .filter(c => c.due && !c.dueComplete)
      .map(c => ({ ...c, diasRestantes: diasHasta(c.due) }))
      .filter(c => c.diasRestantes !== null && c.diasRestantes <= 14)
      .sort((a, b) => a.diasRestantes - b.diasRestantes)
  }, [tarjetas])

  const stats = useMemo(() => {
    const mal = tarjetas.filter(c => estadoDeTarjeta(c).tone === 'coral').length
    const regular = tarjetas.filter(c => estadoDeTarjeta(c).tone === 'gold').length
    const bien = tarjetas.filter(c => estadoDeTarjeta(c).tone === 'mint').length
    return { total: tarjetas.length, mal, regular, bien, renovaciones: renovacionesProximas.length }
  }, [tarjetas, renovacionesProximas])

  if (loading) {
    return <div className="text-muted text-sm py-16 text-center">Cargando tablero de Trello…</div>
  }

  if (error) {
    return (
      <Card className="p-6">
        <div className="text-coral font-medium mb-2">No se pudo cargar Trello</div>
        <p className="text-muted text-sm mb-4">{error}</p>
        <Button onClick={cargarDatos}>Reintentar</Button>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Métricas */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="Clientes en Trello" value={stats.total} accent="sky" />
        <StatCard label="Van mal" value={stats.mal} accent="coral" />
        <StatCard label="Van regular" value={stats.regular} accent="gold" />
        <StatCard label="Van bien" value={stats.bien} accent="mint" />
        <StatCard label="Renovaciones próx. 14 días" value={stats.renovaciones} accent="violet" />
      </div>

      {/* Renovaciones próximas — destacado arriba */}
      {renovacionesProximas.length > 0 && (
        <Card className="p-5">
          <h3 className="font-display text-lg mb-4">Próximas renovaciones</h3>
          <div className="flex flex-col gap-2">
            {renovacionesProximas.map(c => {
              const est = estadoDeTarjeta(c)
              const urgente = c.diasRestantes <= 3
              return (
                <a
                  key={c.id}
                  href={c.url}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex items-center justify-between p-3 rounded-lg border transition-colors hover:border-gold/40 ${urgente ? 'border-coral/30 bg-coral/5' : 'border-line bg-panel2'}`}
                >
                  <div className="flex items-center gap-3">
                    <Badge tone={est.tone}>{est.label}</Badge>
                    <span className="font-medium text-sm">{c.name}</span>
                  </div>
                  <div className={`text-xs tabular ${urgente ? 'text-coral font-medium' : 'text-muted'}`}>
                    {c.diasRestantes === 0 ? 'Hoy' : c.diasRestantes === 1 ? 'Mañana' : `En ${c.diasRestantes} días`} · {fmtFecha(c.due)}
                  </div>
                </a>
              )
            })}
          </div>
        </Card>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Buscar cliente…"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          className="w-56"
        />
        <Select value={filtroLista} onChange={e => setFiltroLista(e.target.value)} className="w-56">
          <option value="todas">Todas las fases</option>
          {listas.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
        </Select>
        <Select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)} className="w-44">
          <option value="todos">Todos los estados</option>
          <option value="mal">Va mal</option>
          <option value="regular">Va regular</option>
          <option value="bien">Va bien</option>
        </Select>
        <div className="flex-1" />
        <Button variant="ghost" onClick={cargarDatos}>↻ Actualizar</Button>
      </div>

      {/* Tablero agrupado por lista */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {listas.map(lista => {
          const cards = tarjetasFiltradas.filter(c => c.idList === lista.id)
          if (filtroLista !== 'todas' && filtroLista !== lista.id) return null
          return (
            <Card key={lista.id} className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-display text-sm">{lista.name}</h4>
                <span className="text-xs text-muted tabular">{cards.length}</span>
              </div>
              <div className="flex flex-col gap-2 max-h-[480px] overflow-y-auto">
                {cards.length === 0 ? (
                  <div className="text-xs text-muted py-4 text-center">Sin tarjetas</div>
                ) : cards.map(c => {
                  const est = estadoDeTarjeta(c)
                  const dias = c.due ? diasHasta(c.due) : null
                  return (
                    <a
                      key={c.id}
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block p-3 rounded-lg border border-line bg-panel2 hover:border-gold/30 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="font-medium text-sm truncate">{c.name}</span>
                        <Badge tone={est.tone}>{est.label}</Badge>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1">
                          {c.labels?.map(l => (
                            <span key={l.id} className="text-[10px] px-1.5 py-0.5 rounded bg-line/40 text-muted">
                              {l.name || 'Plan'}
                            </span>
                          ))}
                        </div>
                        {dias !== null && !c.dueComplete && (
                          <span className={`text-[11px] tabular ${dias <= 3 ? 'text-coral' : 'text-muted'}`}>
                            {fmtFecha(c.due)}
                          </span>
                        )}
                      </div>
                    </a>
                  )
                })}
              </div>
            </Card>
          )
        })}
      </div>

      {ultimaActualizacion && (
        <p className="text-xs text-muted text-center">
          Última actualización: {ultimaActualizacion.toLocaleTimeString('es-ES')} · se actualiza solo cada 5 minutos
        </p>
      )}
    </div>
  )
}
