import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Card, StatCard, Field, Input, Select, Button, Badge, Modal } from './ui.jsx'
import { supabase, isSupabaseConfigured } from './supabaseClient.js'
import { fmtEUR } from './model.js'

const GHL_TOKEN = import.meta.env.VITE_GHL_TOKEN
const GHL_LOCATION_ID = import.meta.env.VITE_GHL_LOCATION_ID
const GHL_BASE = 'https://services.leadconnectorhq.com'
const GHL_HEADERS = { 'Authorization': `Bearer ${GHL_TOKEN}`, 'Version': '2021-07-28' }

const SEMAFORO = [
  { id: 'sin_marcar', label: '—', color: '#444' },
  { id: 'verde', label: 'Va bien', color: '#34d399' },
  { id: 'amarillo', label: 'Va regular', color: '#fbbf24' },
  { id: 'rojo', label: 'Va mal', color: '#f87171' },
]
const ESTADOS = [
  { id: 'activo', label: 'Activo', tone: 'mint' },
  { id: 'pausado', label: 'Pausado', tone: 'gold' },
  { id: 'desaparecido', label: 'Desaparecido', tone: 'coral' },
  { id: 'baja', label: 'Baja', tone: 'default' },
]
const ESTADO_INC = [
  { id: 'abierta', label: 'Abierta', tone: 'coral' },
  { id: 'en_proceso', label: 'En proceso', tone: 'gold' },
  { id: 'resuelta', label: 'Resuelta', tone: 'mint' },
]
const TABS = [
  { id: 'clientes', label: 'Clientes' },
  { id: 'coaches', label: 'Coaches' },
  { id: 'renovaciones', label: 'Renovaciones' },
  { id: 'incidencias', label: 'Incidencias' },
  { id: 'bonus', label: 'Bonus' },
]

function fmtFecha(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
}
function diasHasta(d) {
  if (!d) return null
  const hoy = new Date(); hoy.setHours(0,0,0,0)
  const f = new Date(d); f.setHours(0,0,0,0)
  return Math.round((f - hoy) / 86400000)
}
function mesActual() { return new Date().toISOString().slice(0, 7) }
function mesSig() {
  const d = new Date(); d.setMonth(d.getMonth() + 1)
  return d.toISOString().slice(0, 7)
}

function SemaforoBtns({ valor, onChange }) {
  return (
    <div className="flex gap-1.5">
      {SEMAFORO.filter(s => s.id !== 'sin_marcar').map(s => (
        <button key={s.id} onClick={() => onChange(valor === s.id ? 'sin_marcar' : s.id)} title={s.label}
          className="flex-1 h-7 rounded-md border transition-all"
          style={{ backgroundColor: valor === s.id ? s.color : 'transparent', borderColor: s.color, opacity: valor === s.id ? 1 : 0.35 }} />
      ))}
    </div>
  )
}
function EstadoBtns({ valor, onChange }) {
  return (
    <div className="flex gap-1.5 flex-wrap">
      {ESTADOS.map(e => (
        <button key={e.id} onClick={() => onChange(e.id)}
          className={`text-[11px] px-2 py-0.5 rounded-md border transition-colors ${valor === e.id ? 'border-gold bg-gold/10 text-gold' : 'border-line text-muted hover:border-gold/30'}`}>
          {e.label}
        </button>
      ))}
    </div>
  )
}

export default function PanelDelivery() {
  const [tab, setTab] = useState('clientes')
  const [contactosGHL, setContactosGHL] = useState([])
  const [seguimiento, setSeguimiento] = useState({})
  const [incidencias, setIncidencias] = useState([])
  const [bonusData, setBonusData] = useState([])
  const [loadingGHL, setLoadingGHL] = useState(true)
  const [errorGHL, setErrorGHL] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [filtroEstado, setFiltroEstado] = useState('todos')
  const [filtroCoach, setFiltroCoach] = useState('todos')
  const [filtroSem, setFiltroSem] = useState('todos')
  const [modalCliente, setModalCliente] = useState(null)
  const [modalInc, setModalInc] = useState(false)
  const [formInc, setFormInc] = useState({})
  const [mesFiltro, setMesFiltro] = useState(mesSig())

  const sinConfig = !GHL_TOKEN || !GHL_LOCATION_ID

  async function cargarGHL(pagina = 1, acum = []) {
    if (sinConfig) return []
    try {
      const res = await fetch(`${GHL_BASE}/contacts/?locationId=${GHL_LOCATION_ID}&limit=100&page=${pagina}`, { headers: GHL_HEADERS })
      if (!res.ok) throw new Error(`GHL ${res.status}: ${res.statusText}`)
      const data = await res.json()
      const todos = [...acum, ...(data.contacts || [])]
      if ((data.contacts || []).length === 100) return cargarGHL(pagina + 1, todos)
      return todos
    } catch (e) { setErrorGHL(e.message); return acum }
  }

  async function iniciar() {
    setLoadingGHL(true)
    const c = await cargarGHL()
    setContactosGHL(c)
    setLoadingGHL(false)
    if (!isSupabaseConfigured) return
    const [s, inc, bon] = await Promise.all([
      supabase.from('delivery_clientes').select('*'),
      supabase.from('delivery_incidencias').select('*').order('creado_en', { ascending: false }),
      supabase.from('delivery_bonus_coaches').select('*'),
    ])
    if (s.data) { const m = {}; for (const r of s.data) m[r.ghl_contact_id] = r; setSeguimiento(m) }
    if (inc.data) setIncidencias(inc.data)
    if (bon.data) setBonusData(bon.data)
  }

  useEffect(() => { iniciar() }, [])

  const guardar = useCallback(async (id, nombre, cambios) => {
    setSeguimiento(prev => ({ ...prev, [id]: { ...(prev[id] || {}), ...cambios } }))
    if (!isSupabaseConfigured) return
    const actual = seguimiento[id] || {}
    await supabase.from('delivery_clientes').upsert({ ghl_contact_id: id, nombre, ...actual, ...cambios, actualizado_en: new Date().toISOString() })
  }, [seguimiento])

  const clientes = useMemo(() => contactosGHL.map(c => {
    const seg = seguimiento[c.id] || {}
    const dias = seg.fecha_renovacion ? diasHasta(seg.fecha_renovacion) : null
    return {
      id: c.id,
      nombre: `${c.firstName || ''} ${c.lastName || ''}`.trim() || c.email || c.id,
      email: c.email, tags: c.tags || [],
      coach: seg.coach || '', fecha_inicio: seg.fecha_inicio || '',
      fecha_renovacion: seg.fecha_renovacion || '', objetivo: seg.objetivo || '',
      pct_cumplimiento: seg.pct_cumplimiento || 0, semaforo: seg.semaforo || 'sin_marcar',
      estado: seg.estado || 'activo', chat_semanal: seg.chat_semanal || false,
      ultima_revision: seg.ultima_revision || '', ultima_llamada: seg.ultima_llamada || '',
      testimonio_video: seg.testimonio_video || false, google_review: seg.google_review || false,
      num_renovaciones: seg.num_renovaciones || 0, notas: seg.notas || '', dias,
    }
  }), [contactosGHL, seguimiento])

  const coachesUnicos = useMemo(() => Array.from(new Set(clientes.map(c => c.coach).filter(Boolean))).sort(), [clientes])

  const clientesFiltrados = useMemo(() => clientes.filter(c => {
    if (busqueda && !c.nombre.toLowerCase().includes(busqueda.toLowerCase())) return false
    if (filtroEstado !== 'todos' && c.estado !== filtroEstado) return false
    if (filtroCoach !== 'todos' && c.coach !== filtroCoach) return false
    if (filtroSem !== 'todos' && c.semaforo !== filtroSem) return false
    return true
  }), [clientes, busqueda, filtroEstado, filtroCoach, filtroSem])

  const metricasCoaches = useMemo(() => {
    const m = {}
    for (const c of clientes) {
      if (!c.coach) continue
      if (!m[c.coach]) m[c.coach] = { coach: c.coach, total: 0, rojos: 0, amarillos: 0, verdes: 0, renovaciones: 0, testimonio: 0, reviews: 0, sinRevision: 0 }
      m[c.coach].total++
      if (c.semaforo === 'rojo') m[c.coach].rojos++
      if (c.semaforo === 'amarillo') m[c.coach].amarillos++
      if (c.semaforo === 'verde') m[c.coach].verdes++
      m[c.coach].renovaciones += c.num_renovaciones
      if (c.testimonio_video) m[c.coach].testimonio++
      if (c.google_review) m[c.coach].reviews++
      if (!c.ultima_revision) m[c.coach].sinRevision++
    }
    return Object.values(m).sort((a, b) => b.total - a.total)
  }, [clientes])

  const renovacionesMes = useMemo(() =>
    clientes.filter(c => c.fecha_renovacion && c.fecha_renovacion.slice(0, 7) === mesFiltro)
      .sort((a, b) => a.fecha_renovacion > b.fecha_renovacion ? 1 : -1)
  , [clientes, mesFiltro])

  const bonusAuto = useMemo(() => metricasCoaches.map(m => {
    const b = bonusData.find(x => x.coach === m.coach && x.mes === mesActual()) || {}
    const strikes = b.strikes || 0
    const bonusR = m.renovaciones * 20, bonusRev = m.reviews * 10, bonusT = m.testimonio * 15
    const descStrike = strikes * 25, extra = b.bonus_extra || 0
    return { ...m, strikes, bonusR, bonusRev, bonusT, descStrike, extra, total: bonusR + bonusRev + bonusT - descStrike + extra }
  }), [metricasCoaches, bonusData])

  async function guardarInc() {
    if (!isSupabaseConfigured) return
    await supabase.from('delivery_incidencias').insert({ ...formInc, fecha: formInc.fecha || new Date().toISOString().slice(0, 10) })
    setModalInc(false); setFormInc({})
    const { data } = await supabase.from('delivery_incidencias').select('*').order('creado_en', { ascending: false })
    if (data) setIncidencias(data)
  }
  async function actualizarInc(id, cambios) {
    await supabase.from('delivery_incidencias').update(cambios).eq('id', id)
    const { data } = await supabase.from('delivery_incidencias').select('*').order('creado_en', { ascending: false })
    if (data) setIncidencias(data)
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-1 border-b border-line">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t.id ? 'border-gold text-gold' : 'border-transparent text-muted hover:text-foreground'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {sinConfig && (
        <Card className="p-5">
          <p className="text-coral font-medium mb-1">Falta conectar GoHighLevel</p>
          <p className="text-muted text-sm">Añade <code className="text-gold">VITE_GHL_TOKEN</code> y <code className="text-gold">VITE_GHL_LOCATION_ID</code> a tu <code>.env</code> y en Vercel.</p>
        </Card>
      )}

      {tab === 'clientes' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard label="Total" value={clientes.length} accent="sky" />
            <StatCard label="Activos" value={clientes.filter(c => c.estado === 'activo').length} accent="mint" />
            <StatCard label="Van mal 🔴" value={clientes.filter(c => c.semaforo === 'rojo').length} accent="coral" />
            <StatCard label="Van regular 🟡" value={clientes.filter(c => c.semaforo === 'amarillo').length} accent="gold" />
            <StatCard label="Sin revisar" value={clientes.filter(c => !c.ultima_revision).length} accent="violet" />
          </div>
          <div className="flex flex-wrap gap-3 items-center">
            <Input placeholder="Buscar cliente…" value={busqueda} onChange={e => setBusqueda(e.target.value)} className="w-56" />
            <Select value={filtroEstado} onChange={e => setFiltroEstado(e.target.value)} className="w-36">
              <option value="todos">Todos los estados</option>
              {ESTADOS.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
            </Select>
            <Select value={filtroCoach} onChange={e => setFiltroCoach(e.target.value)} className="w-44">
              <option value="todos">Todos los coaches</option>
              {coachesUnicos.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select value={filtroSem} onChange={e => setFiltroSem(e.target.value)} className="w-36">
              <option value="todos">Todos</option>
              <option value="rojo">🔴 Van mal</option>
              <option value="amarillo">🟡 Van regular</option>
              <option value="verde">🟢 Van bien</option>
              <option value="sin_marcar">Sin marcar</option>
            </Select>
            <div className="flex-1" />
            <Button variant="ghost" onClick={iniciar}>↻</Button>
            <span className="text-xs text-muted">{clientesFiltrados.length} clientes</span>
          </div>
          {loadingGHL ? (
            <div className="text-muted text-sm text-center py-12">Cargando contactos de GHL…</div>
          ) : errorGHL ? (
            <Card className="p-5"><p className="text-coral">{errorGHL}</p></Card>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                    {['Cliente','Coach','Estado','Cómo va','F. Inicio','Renovación','Chat','Review','Vídeo','Renov.','Últ. revisión',''].map(h => (
                      <th key={h} className="px-3 py-2 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {clientesFiltrados.map(c => {
                    const ei = ESTADOS.find(e => e.id === c.estado) || ESTADOS[0]
                    const sem = SEMAFORO.find(s => s.id === c.semaforo) || SEMAFORO[0]
                    const urgente = c.dias !== null && c.dias <= 14
                    return (
                      <tr key={c.id} className="border-b border-line/50 hover:bg-panel2/40">
                        <td className="px-3 py-2 font-medium">{c.nombre}</td>
                        <td className="px-3 py-2 text-muted">{c.coach || <span className="text-xs text-coral/60">Sin asignar</span>}</td>
                        <td className="px-3 py-2"><Badge tone={ei.tone}>{ei.label}</Badge></td>
                        <td className="px-3 py-2"><div className="w-4 h-4 rounded-full" style={{ backgroundColor: sem.color }} title={sem.label} /></td>
                        <td className="px-3 py-2 text-xs text-muted tabular">{fmtFecha(c.fecha_inicio)}</td>
                        <td className="px-3 py-2">
                          <span className={`text-xs tabular ${urgente ? 'text-coral font-medium' : 'text-muted'}`}>
                            {fmtFecha(c.fecha_renovacion)}{urgente && c.dias !== null ? ` (${c.dias}d)` : ''}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-center">{c.chat_semanal ? '✓' : <span className="text-muted">—</span>}</td>
                        <td className="px-3 py-2 text-center">{c.google_review ? '✓' : <span className="text-muted">—</span>}</td>
                        <td className="px-3 py-2 text-center">{c.testimonio_video ? '✓' : <span className="text-muted">—</span>}</td>
                        <td className="px-3 py-2 text-center tabular text-muted">{c.num_renovaciones}</td>
                        <td className="px-3 py-2 text-xs text-muted tabular">{fmtFecha(c.ultima_revision)}</td>
                        <td className="px-3 py-2"><button onClick={() => setModalCliente(c)} className="text-xs text-muted hover:text-gold">Editar</button></td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'coaches' && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                {['Coach','Clientes','🔴 Mal','🟡 Regular','🟢 Bien','Renovaciones','Testimonios','G.Reviews','Sin revisión','% Renov.'].map(h => (
                  <th key={h} className="px-4 py-2 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {metricasCoaches.map(m => (
                <tr key={m.coach} className="border-b border-line/50 hover:bg-panel2/40">
                  <td className="px-4 py-3 font-medium">{m.coach}</td>
                  <td className="px-4 py-3 tabular">{m.total}</td>
                  <td className="px-4 py-3 tabular text-coral">{m.rojos}</td>
                  <td className="px-4 py-3 tabular text-gold">{m.amarillos}</td>
                  <td className="px-4 py-3 tabular text-mint">{m.verdes}</td>
                  <td className="px-4 py-3 tabular">{m.renovaciones}</td>
                  <td className="px-4 py-3 tabular">{m.testimonio}</td>
                  <td className="px-4 py-3 tabular">{m.reviews}</td>
                  <td className="px-4 py-3 tabular text-coral">{m.sinRevision}</td>
                  <td className="px-4 py-3 tabular">{m.total > 0 ? `${Math.round((m.renovaciones / m.total) * 100)}%` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'renovaciones' && (
        <>
          <div className="flex items-center gap-4">
            <h3 className="font-display text-lg">Renovaciones de</h3>
            <input type="month" value={mesFiltro} onChange={e => setMesFiltro(e.target.value)}
              className="bg-panel2 border border-line rounded-lg px-3 py-1.5 text-sm focus:border-gold outline-none" />
            <span className="text-muted text-sm">{renovacionesMes.length} clientes</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                  {['Cliente','Coach','Estado','Cómo va','Fecha renovación','Días','Llamada hecha','Renovaciones previas'].map(h => (
                    <th key={h} className="px-4 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {renovacionesMes.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-muted">No hay renovaciones este mes.</td></tr>
                ) : renovacionesMes.map(c => {
                  const ei = ESTADOS.find(e => e.id === c.estado) || ESTADOS[0]
                  const sem = SEMAFORO.find(s => s.id === c.semaforo) || SEMAFORO[0]
                  const urgente = c.dias !== null && c.dias <= 14
                  return (
                    <tr key={c.id} className="border-b border-line/50 hover:bg-panel2/40">
                      <td className="px-4 py-2 font-medium">{c.nombre}</td>
                      <td className="px-4 py-2 text-muted">{c.coach || '—'}</td>
                      <td className="px-4 py-2"><Badge tone={ei.tone}>{ei.label}</Badge></td>
                      <td className="px-4 py-2"><div className="w-4 h-4 rounded-full" style={{ backgroundColor: sem.color }} /></td>
                      <td className="px-4 py-2 text-sm tabular">{fmtFecha(c.fecha_renovacion)}</td>
                      <td className={`px-4 py-2 tabular text-sm ${urgente ? 'text-coral font-medium' : 'text-muted'}`}>{c.dias !== null ? `${c.dias}d` : '—'}</td>
                      <td className="px-4 py-2 text-center">
                        <input type="checkbox" checked={c.chat_semanal}
                          onChange={e => guardar(c.id, c.nombre, { chat_semanal: e.target.checked })}
                          className="w-4 h-4 accent-gold cursor-pointer" />
                      </td>
                      <td className="px-4 py-2 tabular text-center text-muted">{c.num_renovaciones}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'incidencias' && (
        <>
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">Incidencias</h3>
            <Button onClick={() => { setFormInc({}); setModalInc(true) }}>+ Nueva incidencia</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                  {['Cliente','Coach','Problema','Fecha','Estado','Responsable','Solución','F. Resolución'].map(h => (
                    <th key={h} className="px-3 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {incidencias.length === 0 ? (
                  <tr><td colSpan={8} className="px-4 py-8 text-center text-muted">Sin incidencias registradas.</td></tr>
                ) : incidencias.map(inc => (
                  <tr key={inc.id} className="border-b border-line/50 hover:bg-panel2/40">
                    <td className="px-3 py-2 font-medium">{inc.cliente_nombre}</td>
                    <td className="px-3 py-2 text-muted">{inc.coach}</td>
                    <td className="px-3 py-2">{inc.problema}</td>
                    <td className="px-3 py-2 text-xs text-muted tabular">{fmtFecha(inc.fecha)}</td>
                    <td className="px-3 py-2">
                      <Select value={inc.estado} onChange={e => actualizarInc(inc.id, { estado: e.target.value })} className="text-xs h-7 w-28">
                        {ESTADO_INC.map(e => <option key={e.id} value={e.id}>{e.label}</option>)}
                      </Select>
                    </td>
                    <td className="px-3 py-2 text-muted">{inc.responsable}</td>
                    <td className="px-3 py-2 text-muted max-w-[180px] truncate">{inc.solucion || '—'}</td>
                    <td className="px-3 py-2 text-xs text-muted tabular">{fmtFecha(inc.fecha_resolucion)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'bonus' && (
        <>
          <div className="flex items-center gap-3">
            <h3 className="font-display text-lg">Bonus — {mesActual()}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                  {['Coach','Renov. (+20€)','Reviews (+10€)','Testim. (+15€)','Strikes (-25€)','Bonus extra','Total'].map(h => (
                    <th key={h} className="px-4 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bonusAuto.map(b => (
                  <tr key={b.coach} className="border-b border-line/50 hover:bg-panel2/40">
                    <td className="px-4 py-3 font-medium">{b.coach}</td>
                    <td className="px-4 py-3 tabular text-mint">{fmtEUR(b.bonusR)}</td>
                    <td className="px-4 py-3 tabular text-mint">{fmtEUR(b.bonusRev)}</td>
                    <td className="px-4 py-3 tabular text-mint">{fmtEUR(b.bonusT)}</td>
                    <td className="px-4 py-3 tabular text-coral">
                      <input type="number" min="0" defaultValue={b.strikes}
                        onBlur={async e => {
                          await supabase.from('delivery_bonus_coaches').upsert({ coach: b.coach, mes: mesActual(), strikes: parseInt(e.target.value) || 0 }, { onConflict: 'coach,mes' })
                          const { data } = await supabase.from('delivery_bonus_coaches').select('*'); if (data) setBonusData(data)
                        }}
                        className="w-14 text-right bg-transparent border-b border-line focus:border-gold outline-none" />
                    </td>
                    <td className="px-4 py-3 tabular">
                      <input type="number" min="0" defaultValue={b.extra}
                        onBlur={async e => {
                          await supabase.from('delivery_bonus_coaches').upsert({ coach: b.coach, mes: mesActual(), bonus_extra: parseFloat(e.target.value) || 0 }, { onConflict: 'coach,mes' })
                          const { data } = await supabase.from('delivery_bonus_coaches').select('*'); if (data) setBonusData(data)
                        }}
                        className="w-20 text-right bg-transparent border-b border-line focus:border-gold outline-none" />
                    </td>
                    <td className={`px-4 py-3 tabular font-medium ${b.total >= 0 ? 'text-mint' : 'text-coral'}`}>{fmtEUR(b.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">Fórmula: renovaciones×20€ + reviews×10€ + testimonios×15€ − strikes×25€ + bonus extra manual</p>
        </>
      )}

      {/* Modal editar cliente */}
      {modalCliente && (
        <Modal open={!!modalCliente} onClose={() => setModalCliente(null)} title={modalCliente.nombre} wide>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Coach"><Input defaultValue={modalCliente.coach} onBlur={e => guardar(modalCliente.id, modalCliente.nombre, { coach: e.target.value })} placeholder="Nombre del coach" /></Field>
            <Field label="Objetivo"><Input defaultValue={modalCliente.objetivo} onBlur={e => guardar(modalCliente.id, modalCliente.nombre, { objetivo: e.target.value })} placeholder="Objetivo del cliente" /></Field>
            <Field label="Fecha de inicio"><Input type="date" defaultValue={modalCliente.fecha_inicio} onBlur={e => guardar(modalCliente.id, modalCliente.nombre, { fecha_inicio: e.target.value })} /></Field>
            <Field label="Fecha de renovación"><Input type="date" defaultValue={modalCliente.fecha_renovacion} onBlur={e => guardar(modalCliente.id, modalCliente.nombre, { fecha_renovacion: e.target.value })} /></Field>
            <Field label="% Cumplimiento"><Input type="number" min="0" max="100" defaultValue={modalCliente.pct_cumplimiento} onBlur={e => guardar(modalCliente.id, modalCliente.nombre, { pct_cumplimiento: parseInt(e.target.value) || 0 })} /></Field>
            <Field label="Nº renovaciones"><Input type="number" min="0" defaultValue={modalCliente.num_renovaciones} onBlur={e => guardar(modalCliente.id, modalCliente.nombre, { num_renovaciones: parseInt(e.target.value) || 0 })} /></Field>
            <Field label="Última revisión"><Input type="date" defaultValue={modalCliente.ultima_revision} onBlur={e => guardar(modalCliente.id, modalCliente.nombre, { ultima_revision: e.target.value })} /></Field>
            <Field label="Última llamada"><Input type="date" defaultValue={modalCliente.ultima_llamada} onBlur={e => guardar(modalCliente.id, modalCliente.nombre, { ultima_llamada: e.target.value })} /></Field>
            <Field label="Cómo va el cliente" className="sm:col-span-2">
              <SemaforoBtns valor={modalCliente.semaforo} onChange={v => { guardar(modalCliente.id, modalCliente.nombre, { semaforo: v }); setModalCliente(p => ({ ...p, semaforo: v })) }} />
            </Field>
            <Field label="Estado" className="sm:col-span-2">
              <EstadoBtns valor={modalCliente.estado} onChange={v => { guardar(modalCliente.id, modalCliente.nombre, { estado: v }); setModalCliente(p => ({ ...p, estado: v })) }} />
            </Field>
            <div className="sm:col-span-2 flex gap-6 flex-wrap">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" defaultChecked={modalCliente.chat_semanal} onChange={e => guardar(modalCliente.id, modalCliente.nombre, { chat_semanal: e.target.checked })} className="w-4 h-4 accent-gold" />Chat semanal al día
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" defaultChecked={modalCliente.google_review} onChange={e => guardar(modalCliente.id, modalCliente.nombre, { google_review: e.target.checked })} className="w-4 h-4 accent-gold" />Google review
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" defaultChecked={modalCliente.testimonio_video} onChange={e => guardar(modalCliente.id, modalCliente.nombre, { testimonio_video: e.target.checked })} className="w-4 h-4 accent-gold" />Testimonio en vídeo
              </label>
            </div>
            <Field label="Notas" className="sm:col-span-2">
              <Input defaultValue={modalCliente.notas} onBlur={e => guardar(modalCliente.id, modalCliente.nombre, { notas: e.target.value })} placeholder="Notas…" />
            </Field>
            <div className="sm:col-span-2 text-right"><Button onClick={() => setModalCliente(null)}>Cerrar</Button></div>
          </div>
        </Modal>
      )}

      {/* Modal nueva incidencia */}
      <Modal open={modalInc} onClose={() => setModalInc(false)} title="Nueva incidencia">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Cliente">
            <Select value={formInc.cliente_id || ''} onChange={e => { const c = clientes.find(x => x.id === e.target.value); setFormInc(p => ({ ...p, cliente_id: e.target.value, cliente_nombre: c?.nombre || '' })) }}>
              <option value="">Selecciona cliente…</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </Select>
          </Field>
          <Field label="Coach"><Input value={formInc.coach || ''} onChange={e => setFormInc(p => ({ ...p, coach: e.target.value }))} /></Field>
          <Field label="Problema" className="sm:col-span-2"><Input value={formInc.problema || ''} onChange={e => setFormInc(p => ({ ...p, problema: e.target.value }))} placeholder="Describe el problema…" /></Field>
          <Field label="Responsable"><Input value={formInc.responsable || ''} onChange={e => setFormInc(p => ({ ...p, responsable: e.target.value }))} /></Field>
          <Field label="Fecha"><Input type="date" value={formInc.fecha || new Date().toISOString().slice(0, 10)} onChange={e => setFormInc(p => ({ ...p, fecha: e.target.value }))} /></Field>
          <div className="sm:col-span-2 flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalInc(false)}>Cancelar</Button>
            <Button onClick={guardarInc}>Guardar</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
