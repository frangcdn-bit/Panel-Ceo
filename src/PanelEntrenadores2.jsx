import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { supabase, isSupabaseConfigured } from './supabaseClient.js'

// ── Design tokens ─────────────────────────────────────────────────────────────
// Font: Geist (loaded via index.html or CSS import)
// Palette: Zinc-950 base, single accent #e8c547 (warm gold, desaturated)
// Motion: MOTION_INTENSITY 6 — fluid CSS transitions only, cubic-bezier spring

const COACHES = ['Tamara', 'Raquel', 'Gonzalo', 'Arancha', 'Patrick', 'Noelia']

const SEMAFORO_CONFIG = {
  verde:      { label: 'Va bien',    fill: '#4ade80', ring: '#166534' },
  amarillo:   { label: 'Va regular', fill: '#facc15', ring: '#854d0e' },
  rojo:       { label: 'Va mal',     fill: '#f87171', ring: '#991b1b' },
  sin_marcar: { label: 'Sin marcar', fill: '#3f3f46', ring: '#52525b' },
}

const MESES_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

function hoy() { return new Date() }
function mesLabel(yyyy, mm) { return `${MESES_ES[mm - 1]} ${yyyy}` }
function currentMes() { const d = hoy(); return { y: d.getFullYear(), m: d.getMonth() + 1 } }
function nextMes() { const d = hoy(); d.setMonth(d.getMonth() + 1); return { y: d.getFullYear(), m: d.getMonth() + 1 } }
function fmtDate(s) { if (!s) return '—'; const d = new Date(s); return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) }
function diasHasta(s) { if (!s) return null; const hoy2 = new Date(); hoy2.setHours(0,0,0,0); const f = new Date(s); f.setHours(0,0,0,0); return Math.round((f-hoy2)/86400000) }
function padded(n) { return String(n).padStart(2,'0') }

// Skeleton loader
function Skeleton({ className = '' }) {
  return <div className={`animate-pulse bg-zinc-800 rounded-md ${className}`} />
}

// Semáforo SVG
function Semaforo({ valor, size = 16, onClick }) {
  const cfg = SEMAFORO_CONFIG[valor] || SEMAFORO_CONFIG.sin_marcar
  return (
    <button
      onClick={onClick}
      title={cfg.label}
      className="flex-shrink-0 transition-transform duration-150 active:scale-90 focus:outline-none"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox="0 0 16 16">
        <circle cx="8" cy="8" r="7" fill={cfg.fill} stroke={cfg.ring} strokeWidth="1.5" />
      </svg>
    </button>
  )
}

// Checkbox cuadrado estilizado
function Checkbox({ checked, onChange, label }) {
  return (
    <label className="flex flex-col items-center gap-1 cursor-pointer group">
      <button
        onClick={() => onChange(!checked)}
        className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-all duration-200 active:scale-95
          ${checked
            ? 'bg-[#e8c547] border-[#e8c547] text-zinc-950'
            : 'bg-zinc-900 border-zinc-700 text-transparent group-hover:border-zinc-500'}`}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </button>
      {label && <span className="text-[10px] text-zinc-500 leading-tight text-center max-w-[48px]">{label}</span>}
    </label>
  )
}

// Pill de renovación
function RenovacionPill({ dias }) {
  if (dias === null) return <span className="text-zinc-600 text-xs">—</span>
  if (dias < 0) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-950 text-red-400 border border-red-800">Vencida</span>
  if (dias === 0) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-950 text-amber-400 border border-amber-800">Hoy</span>
  if (dias <= 7) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-950 text-amber-400 border border-amber-800">{dias}d</span>
  if (dias <= 30) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-zinc-800 text-zinc-300 border border-zinc-700">{dias}d</span>
  return <span className="text-zinc-500 text-xs tabular-nums">{fmtDate(new Date(Date.now() + dias*86400000).toISOString())}</span>
}

// Modal para añadir/editar cliente
function ModalCliente({ open, onClose, onSave, inicial }) {
  const [form, setForm] = useState(inicial || {
    nombre: '', email: '', coach: COACHES[0], plan: '', pago_total: '', metodo_pago: '',
    fecha_inicio: '', fecha_renovacion: '', semaforo: 'sin_marcar',
    google_review: false, testimonio_video: false, num_renovaciones: 0, notas: ''
  })
  useEffect(() => { if (open) setForm(inicial || { nombre: '', email: '', coach: COACHES[0], plan: '', pago_total: '', metodo_pago: '', fecha_inicio: '', fecha_renovacion: '', semaforo: 'sin_marcar', google_review: false, testimonio_video: false, num_renovaciones: 0, notas: '' }) }, [open, inicial])
  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-lg mx-4 p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
        <h3 className="font-semibold text-zinc-100 mb-5">{inicial ? 'Editar cliente' : 'Nuevo cliente'}</h3>
        <div className="grid grid-cols-2 gap-3">
          {[['nombre','Nombre','text'],['email','Email','email'],['plan','Plan contratado','text'],['pago_total','Importe (€)','number'],['metodo_pago','Método de pago','text'],['fecha_inicio','Fecha de inicio','date'],['fecha_renovacion','Fecha de renovación','date'],['num_renovaciones','Nº renovaciones','number']].map(([k,l,t]) => (
            <div key={k} className={k === 'nombre' || k === 'email' ? 'col-span-2' : ''}>
              <label className="block text-xs text-zinc-500 mb-1">{l}</label>
              <input type={t} value={form[k] || ''} onChange={e => setForm(p => ({...p, [k]: e.target.value}))}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:border-[#e8c547] outline-none transition-colors" />
            </div>
          ))}
          <div>
            <label className="block text-xs text-zinc-500 mb-1">Entrenador</label>
            <select value={form.coach} onChange={e => setForm(p => ({...p, coach: e.target.value}))}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:border-[#e8c547] outline-none">
              {COACHES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-500 mb-1">Estado inicial</label>
            <select value={form.semaforo} onChange={e => setForm(p => ({...p, semaforo: e.target.value}))}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:border-[#e8c547] outline-none">
              {Object.entries(SEMAFORO_CONFIG).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </div>
          <div className="col-span-2">
            <label className="block text-xs text-zinc-500 mb-1">Notas</label>
            <textarea value={form.notas || ''} onChange={e => setForm(p => ({...p, notas: e.target.value}))} rows={2}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:border-[#e8c547] outline-none resize-none transition-colors" />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors">Cancelar</button>
          <button onClick={() => onSave(form)}
            className="px-4 py-2 text-sm font-medium bg-[#e8c547] text-zinc-950 rounded-lg hover:bg-[#f0d060] active:scale-95 transition-all">
            Guardar
          </button>
        </div>
      </div>
    </div>
  )
}

// Modal sesión de psicología
function ModalSesion({ open, onClose, sesion, onSave }) {
  const [link, setLink] = useState(sesion?.link || '')
  const [resumen, setResumen] = useState(sesion?.resumen || '')
  useEffect(() => { setLink(sesion?.link || ''); setResumen(sesion?.resumen || '') }, [sesion, open])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md mx-4 p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
        <h3 className="font-semibold text-zinc-100 mb-4">Sesión de psicología — Mes {sesion?.mes}</h3>
        <div className="flex flex-col gap-3">
          <div>
            <label className="block text-xs text-zinc-500 mb-1">Link de la sesión</label>
            <input type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:border-[#e8c547] outline-none transition-colors" />
          </div>
          <div>
            <label className="block text-xs text-zinc-500 mb-1">Resumen / notas de la sesión</label>
            <textarea value={resumen} onChange={e => setResumen(e.target.value)} rows={4} placeholder="Resumen de la sesión..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-sm text-zinc-100 focus:border-[#e8c547] outline-none resize-none transition-colors" />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <button onClick={onClose} className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200 transition-colors">Cancelar</button>
          <button onClick={() => onSave({ link, resumen })}
            className="px-4 py-2 text-sm font-medium bg-[#e8c547] text-zinc-950 rounded-lg hover:bg-[#f0d060] active:scale-95 transition-all">
            Guardar sesión
          </button>
        </div>
      </div>
    </div>
  )
}

// Fila de cliente en tabla del entrenador
function FilaCliente({ cliente, onUpdate, onOpenSesion }) {
  const dias = diasHasta(cliente.fecha_renovacion)
  const cicloActual = cliente.ciclo_actual || 1 // mes del programa
  const revisiones = cliente.revisiones_semana || {} // { 'YYYY-WW': bool }
  const revMensuales = cliente.revisiones_mes || {} // { 'YYYY-MM': bool }
  const psicologia = cliente.sesiones_psicologia || {} // { '1': {link, resumen, hecha}, '2': ... }

  const semanas = useMemo(() => {
    const hoy2 = new Date()
    const res = []
    for (let i = -1; i <= 2; i++) {
      const d = new Date(hoy2)
      d.setDate(d.getDate() + i * 7)
      const y = d.getFullYear()
      const startOfYear = new Date(y, 0, 1)
      const week = Math.ceil(((d - startOfYear) / 86400000 + startOfYear.getDay() + 1) / 7)
      res.push(`${y}-${padded(week)}`)
    }
    return [...new Set(res)]
  }, [])

  const { y: cy, m: cm } = currentMes()
  const mesKey = `${cy}-${padded(cm)}`

  return (
    <div className="border-t border-zinc-800/60 py-4">
      <div className="grid grid-cols-[1fr_auto] gap-4 items-start">
        {/* Col izquierda: info + controles */}
        <div className="min-w-0">
          {/* Cabecera del cliente */}
          <div className="flex items-center gap-3 mb-3">
            <Semaforo
              valor={cliente.semaforo}
              size={18}
              onClick={() => {
                const orden = ['sin_marcar','verde','amarillo','rojo']
                const idx = orden.indexOf(cliente.semaforo || 'sin_marcar')
                onUpdate({ semaforo: orden[(idx + 1) % orden.length] })
              }}
            />
            <div className="min-w-0">
              <p className="font-medium text-zinc-100 text-sm truncate">{cliente.nombre}</p>
              <p className="text-xs text-zinc-500 truncate">{cliente.email || '—'}</p>
            </div>
          </div>

          {/* Datos del cliente en grid compacto */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1 text-xs mb-3">
            <div><span className="text-zinc-600">Plan </span><span className="text-zinc-300">{cliente.plan || '—'}</span></div>
            <div><span className="text-zinc-600">Pago </span><span className="text-zinc-300">{cliente.pago_total ? `${Number(cliente.pago_total).toLocaleString('es-ES')}€` : '—'}</span></div>
            <div><span className="text-zinc-600">Método </span><span className="text-zinc-300">{cliente.metodo_pago || '—'}</span></div>
            <div><span className="text-zinc-600">Renov. </span><span className="text-zinc-300">{cliente.num_renovaciones || 0}</span></div>
          </div>

          {/* Renovación */}
          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs text-zinc-600">Próx. renovación:</span>
            <RenovacionPill dias={dias} />
            {cliente.fecha_renovacion && <span className="text-xs text-zinc-600 tabular-nums">{fmtDate(cliente.fecha_renovacion)}</span>}
          </div>

          {/* Revisiones semanales — clic rápido */}
          <div className="mb-3">
            <p className="text-[11px] text-zinc-600 mb-1.5">Revisiones semanales</p>
            <div className="flex gap-1.5 flex-wrap">
              {semanas.map(semKey => {
                const hecha = !!revisiones[semKey]
                return (
                  <button
                    key={semKey}
                    onClick={() => onUpdate({ revisiones_semana: { ...revisiones, [semKey]: !hecha } })}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-medium border transition-all duration-200 active:scale-95
                      ${hecha
                        ? 'bg-[#e8c547] border-[#e8c547] text-zinc-950'
                        : 'bg-zinc-900 border-zinc-700 text-zinc-500 hover:border-zinc-500'}`}
                  >
                    S{semKey.split('-')[1]}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Revisión mensual */}
          <div className="mb-3">
            <p className="text-[11px] text-zinc-600 mb-1.5">Revisión mensual ({MESES_ES[cm - 1]})</p>
            <button
              onClick={() => onUpdate({ revisiones_mes: { ...revMensuales, [mesKey]: !revMensuales[mesKey] } })}
              className={`h-7 px-3 rounded-md text-[11px] font-medium border transition-all duration-200 active:scale-95
                ${revMensuales[mesKey]
                  ? 'bg-[#e8c547] border-[#e8c547] text-zinc-950'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-500 hover:border-zinc-500'}`}
            >
              {revMensuales[mesKey] ? 'Completada' : 'Marcar completada'}
            </button>
          </div>

          {/* Sesiones de psicología */}
          <div>
            <p className="text-[11px] text-zinc-600 mb-1.5">Psicología por mes</p>
            <div className="flex gap-1.5 flex-wrap">
              {[1,2,3,4,5,6].map(mes => {
                const sesion = psicologia[String(mes)] || {}
                const tieneLink = !!sesion.link
                const hecha = !!sesion.hecha
                return (
                  <button
                    key={mes}
                    onClick={() => onOpenSesion(mes)}
                    title={tieneLink ? sesion.link : `Mes ${mes} — sin sesión`}
                    className={`relative h-8 w-8 rounded-lg border text-[11px] font-medium transition-all duration-200 active:scale-95 flex items-center justify-center
                      ${hecha
                        ? 'bg-emerald-950 border-emerald-700 text-emerald-400'
                        : tieneLink
                          ? 'bg-amber-950 border-amber-700 text-amber-400'
                          : 'bg-zinc-900 border-zinc-700 text-zinc-600 hover:border-zinc-500'}`}
                  >
                    {mes}
                    {tieneLink && !hecha && (
                      <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-amber-400" />
                    )}
                  </button>
                )
              })}
              <span className="text-[10px] text-zinc-600 self-center ml-1">Verde=hecha · Ámbar=link · Gris=pendiente</span>
            </div>
          </div>
        </div>

        {/* Col derecha: checkboxes visuales */}
        <div className="flex flex-col gap-3 items-end">
          <Checkbox
            checked={!!cliente.google_review}
            onChange={v => onUpdate({ google_review: v })}
            label="G. Review"
          />
          <Checkbox
            checked={!!cliente.testimonio_video}
            onChange={v => onUpdate({ testimonio_video: v })}
            label="Vídeo"
          />
        </div>
      </div>
    </div>
  )
}

// Bloque de un entrenador
function BloqueEntrenador({ coach, clientes, onUpdateCliente, onAbrirNuevo }) {
  const [expandido, setExpandido] = useState(true)
  const [modalSesion, setModalSesion] = useState(null) // { clienteId, mes }
  const rojos = clientes.filter(c => c.semaforo === 'rojo').length
  const amarillos = clientes.filter(c => c.semaforo === 'amarillo').length

  async function guardarSesion({ link, resumen }) {
    if (!modalSesion) return
    const { clienteId, mes } = modalSesion
    const c = clientes.find(x => x.id === clienteId)
    if (!c) return
    const psi = { ...(c.sesiones_psicologia || {}), [String(mes)]: { link, resumen, hecha: !!link } }
    onUpdateCliente(clienteId, { sesiones_psicologia: psi })
    setModalSesion(null)
  }

  return (
    <div className="border border-zinc-800 rounded-2xl overflow-hidden transition-all duration-300">
      {/* Header del bloque */}
      <button
        onClick={() => setExpandido(e => !e)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-zinc-900/50 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center text-sm font-semibold text-zinc-300">
            {coach[0]}
          </div>
          <span className="font-semibold text-zinc-100">{coach}</span>
          <span className="text-xs text-zinc-500">{clientes.length} clientes</span>
          {rojos > 0 && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-red-950 text-red-400 border border-red-900">{rojos} mal</span>}
          {amarillos > 0 && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] bg-amber-950 text-amber-400 border border-amber-900">{amarillos} reg.</span>}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={e => { e.stopPropagation(); onAbrirNuevo(coach) }}
            className="text-xs px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition-colors active:scale-95"
          >
            + Cliente
          </button>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={`text-zinc-500 transition-transform duration-300 ${expandido ? 'rotate-180' : ''}`}>
            <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </div>
      </button>

      {/* Lista de clientes */}
      {expandido && (
        <div className="px-5 pb-2">
          {clientes.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-zinc-600 text-sm">Sin clientes asignados.</p>
              <button onClick={() => onAbrirNuevo(coach)} className="mt-2 text-xs text-[#e8c547] hover:underline">Añadir el primero</button>
            </div>
          ) : clientes.map(c => (
            <FilaCliente
              key={c.id}
              cliente={c}
              onUpdate={cambios => onUpdateCliente(c.id, cambios)}
              onOpenSesion={mes => setModalSesion({ clienteId: c.id, mes })}
            />
          ))}
        </div>
      )}

      <ModalSesion
        open={!!modalSesion}
        onClose={() => setModalSesion(null)}
        sesion={modalSesion ? { mes: modalSesion.mes, ...(clientes.find(c => c.id === modalSesion.clienteId)?.sesiones_psicologia?.[String(modalSesion.mes)] || {}) } : null}
        onSave={guardarSesion}
      />
    </div>
  )
}

// ── Vista de Renovaciones ──────────────────────────────────────────────────────
function VistaRenovaciones({ clientes }) {
  const { y: cy, m: cm } = currentMes()
  const { y: ny, m: nm } = nextMes()

  const filtrarMes = (y, m) => clientes.filter(c => {
    if (!c.fecha_renovacion) return false
    const f = new Date(c.fecha_renovacion)
    return f.getFullYear() === y && (f.getMonth() + 1) === m
  }).sort((a,b) => new Date(a.fecha_renovacion) - new Date(b.fecha_renovacion))

  const renovacionesMesActual = filtrarMes(cy, cm)
  const renovacionesMesSiguiente = filtrarMes(ny, nm)

  function TablaRenovacion({ items, titulo, subtitulo }) {
    return (
      <div>
        <div className="flex items-baseline gap-3 mb-4">
          <h3 className="text-lg font-semibold text-zinc-100">{titulo}</h3>
          <span className="text-sm text-zinc-500">{subtitulo} · {items.length} clientes</span>
        </div>
        {items.length === 0 ? (
          <div className="border border-zinc-800 rounded-xl py-8 text-center text-zinc-600 text-sm">Sin renovaciones este mes.</div>
        ) : (
          <div className="border border-zinc-800 rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-800 text-left">
                  <th className="px-4 py-3 text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Cliente</th>
                  <th className="px-4 py-3 text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Entrenador</th>
                  <th className="px-4 py-3 text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Estado</th>
                  <th className="px-4 py-3 text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Fecha</th>
                  <th className="px-4 py-3 text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Días</th>
                  <th className="px-4 py-3 text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Plan</th>
                  <th className="px-4 py-3 text-[11px] uppercase tracking-wider text-zinc-500 font-medium">Renov. previas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {items.map(c => {
                  const dias = diasHasta(c.fecha_renovacion)
                  const cfg = SEMAFORO_CONFIG[c.semaforo || 'sin_marcar']
                  return (
                    <tr key={c.id} className="hover:bg-zinc-900/40 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <svg width="10" height="10" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill={cfg.fill} /></svg>
                          <span className="font-medium text-zinc-100">{c.nombre}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-zinc-400">{c.coach || '—'}</td>
                      <td className="px-4 py-3">
                        {dias !== null && dias < 0
                          ? <span className="text-xs px-2 py-0.5 rounded-full bg-red-950 text-red-400 border border-red-900">Vencida</span>
                          : dias === 0
                            ? <span className="text-xs px-2 py-0.5 rounded-full bg-amber-950 text-amber-400 border border-amber-900">Hoy</span>
                            : <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300 border border-zinc-700">Pendiente</span>
                        }
                      </td>
                      <td className="px-4 py-3 text-zinc-400 tabular-nums text-xs">{fmtDate(c.fecha_renovacion)}</td>
                      <td className="px-4 py-3"><RenovacionPill dias={dias} /></td>
                      <td className="px-4 py-3 text-zinc-400 text-xs">{c.plan || '—'}</td>
                      <td className="px-4 py-3 text-zinc-400 text-center tabular-nums">{c.num_renovaciones || 0}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <TablaRenovacion items={renovacionesMesActual} titulo={mesLabel(cy, cm)} subtitulo="mes en curso" />
      <TablaRenovacion items={renovacionesMesSiguiente} titulo={mesLabel(ny, nm)} subtitulo="próximo mes" />
    </div>
  )
}

// ── Métricas resumen ───────────────────────────────────────────────────────────
function MetricaCard({ label, value, sub, accent = false }) {
  return (
    <div className="border border-zinc-800 rounded-xl p-4">
      <p className="text-[11px] uppercase tracking-wider text-zinc-500 mb-1">{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${accent ? 'text-[#e8c547]' : 'text-zinc-100'}`}>{value}</p>
      {sub && <p className="text-xs text-zinc-600 mt-0.5">{sub}</p>}
    </div>
  )
}

// ── Panel principal ────────────────────────────────────────────────────────────
export default function PanelEntrenadores2() {
  const [tab, setTab] = useState('general') // 'general' | coach name
  const [clientes, setClientes] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalNuevo, setModalNuevo] = useState(null) // coach name o null
  const [editando, setEditando] = useState(null) // cliente objeto

  async function cargar() {
    setLoading(true)
    if (!isSupabaseConfigured) { setLoading(false); return }
    const { data } = await supabase.from('delivery_clientes').select('*').order('nombre')
    if (data) setClientes(data.map(r => ({
      ...r,
      revisiones_semana: r.revisiones_semana || {},
      revisiones_mes: r.revisiones_mes || {},
      sesiones_psicologia: r.sesiones_psicologia || {},
    })))
    setLoading(false)
  }

  useEffect(() => { cargar() }, [])

  const guardar = useCallback(async (id, cambios) => {
    setClientes(prev => prev.map(c => c.id === id ? { ...c, ...cambios } : c))
    if (!isSupabaseConfigured) return
    await supabase.from('delivery_clientes').update({ ...cambios, actualizado_en: new Date().toISOString() }).eq('id', id)
  }, [])

  async function crearCliente(form) {
    const payload = {
      ...form,
      pago_total: Number(form.pago_total) || 0,
      num_renovaciones: Number(form.num_renovaciones) || 0,
      ghl_contact_id: `manual-${Date.now()}`,
      revisiones_semana: {}, revisiones_mes: {}, sesiones_psicologia: {},
      actualizado_en: new Date().toISOString(),
    }
    if (!isSupabaseConfigured) { setClientes(prev => [...prev, { ...payload, id: payload.ghl_contact_id }]); setModalNuevo(null); return }
    const { data } = await supabase.from('delivery_clientes').insert(payload).select().single()
    if (data) setClientes(prev => [...prev, { ...data, revisiones_semana: {}, revisiones_mes: {}, sesiones_psicologia: {} }])
    setModalNuevo(null)
  }

  // Métricas globales
  const totalClientes = clientes.length
  const rojos = clientes.filter(c => c.semaforo === 'rojo').length
  const amarillos = clientes.filter(c => c.semaforo === 'amarillo').length
  const { y: cy, m: cm } = currentMes()
  const renovEstesMes = clientes.filter(c => {
    if (!c.fecha_renovacion) return false
    const f = new Date(c.fecha_renovacion)
    return f.getFullYear() === cy && (f.getMonth() + 1) === cm
  }).length

  const tabs = ['general', ...COACHES]

  if (loading) {
    return (
      <div className="flex flex-col gap-4 p-6">
        {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 w-full" />)}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6" style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>

      {/* Métricas resumen */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <MetricaCard label="Total clientes" value={totalClientes} />
        <MetricaCard label="Van mal" value={rojos} accent={rojos > 0} sub="semáforo rojo" />
        <MetricaCard label="Van regular" value={amarillos} sub="semáforo amarillo" />
        <MetricaCard label={`Renov. ${MESES_ES[cm-1]}`} value={renovEstesMes} accent sub="este mes" />
      </div>

      {/* Tabs de navegación */}
      <div className="flex gap-1 overflow-x-auto border-b border-zinc-800 pb-0 -mb-2">
        {tabs.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-all duration-200
              ${tab === t
                ? 'border-[#e8c547] text-[#e8c547]'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
          >
            {t === 'general' ? 'Renovaciones' : t}
            {t !== 'general' && (() => {
              const r = clientes.filter(c => c.coach === t && c.semaforo === 'rojo').length
              return r > 0 ? <span className="ml-1.5 text-[10px] text-red-400">●</span> : null
            })()}
          </button>
        ))}
      </div>

      {/* Contenido */}
      {tab === 'general' && <VistaRenovaciones clientes={clientes} />}

      {COACHES.includes(tab) && (
        <BloqueEntrenador
          coach={tab}
          clientes={clientes.filter(c => c.coach === tab)}
          onUpdateCliente={guardar}
          onAbrirNuevo={() => setModalNuevo(tab)}
        />
      )}

      {/* Modal nuevo cliente */}
      <ModalCliente
        open={!!modalNuevo}
        onClose={() => setModalNuevo(null)}
        onSave={crearCliente}
        inicial={modalNuevo ? { coach: modalNuevo } : null}
      />
    </div>
  )
}
