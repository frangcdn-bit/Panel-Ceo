import React, { useState, useMemo } from 'react'
import {
  FUENTES, TIPO_INBOUND, METODOS_PAGO, TIPO_VENTA, CLOSERS, SETTERS,
  COACHES_RENOVACION, AVATARES,
  fmtEUR, nombreById, labelById, uid
} from './model.js'
import { Card, StatCard, Field, Input, Select, Button, Badge, Modal, EmptyState } from './ui.jsx'

const FUENTE_TONE = {
  boca_a_boca: 'mint',
  google: 'sky',
  whatsapp: 'mint',
  inbound_ig: 'violet',
  fb_ads: 'coral',
  follow_up: 'gold',
  follow_me_ads: 'sky',
}

const TIPO_TONE = {
  nuevo: 'gold',
  renovacion: 'sky',
  suscripcion: 'violet',
}

const AVATAR_TONE = {
  perdida_grasa: 'coral',
  inflamacion: 'gold',
  menopausia: 'violet',
  digestivo: 'mint',
  sop: 'sky',
  otros: 'default',
}

function emptyForm() {
  return {
    nombre: '',
    ticket: '',
    avatar: AVATARES[0]?.id || '',
    fuente: 'fb_ads',
    tipoInbound: 'na',
    setter: SETTERS[0]?.id || '',
    closer: CLOSERS[0]?.id || '',
    coachRenovacion: COACHES_RENOVACION[0]?.id || '',
    facturado: '',
    recolectado: '',
    metodoPago: 'stripe',
    tipoVenta: 'nuevo',
    fecha: new Date().toISOString().slice(0, 10),
    notas: '',
  }
}

export default function PanelVentas({ store }) {
  const { data, addCliente, updateCliente, deleteCliente } = store
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm())
  const [filtroFuente, setFiltroFuente] = useState('todas')
  const [filtroAvatar, setFiltroAvatar] = useState('todos')
  const [filtroTipo, setFiltroTipo] = useState('todos') // todos | nuevo | renovacion | suscripcion
  const [busqueda, setBusqueda] = useState('')
  const [mes, setMes] = useState('todos')

  const meses = useMemo(() => {
    const set = new Set(data.clientes.map(c => (c.fecha || '').slice(0, 7)).filter(Boolean))
    return Array.from(set).sort().reverse()
  }, [data.clientes])

  const filtrados = useMemo(() => {
    return data.clientes.filter(c => {
      if (filtroFuente !== 'todas' && c.fuente !== filtroFuente) return false
      if (filtroAvatar !== 'todos' && c.avatar !== filtroAvatar) return false
      if (filtroTipo !== 'todos' && c.tipoVenta !== filtroTipo) return false
      if (mes !== 'todos' && (c.fecha || '').slice(0, 7) !== mes) return false
      if (busqueda && !c.nombre.toLowerCase().includes(busqueda.toLowerCase())) return false
      return true
    })
  }, [data.clientes, filtroFuente, filtroAvatar, filtroTipo, busqueda, mes])

  // Totales por tipo de venta (sobre todos los clientes, sin filtro de tipo)
  const totalesPorTipo = useMemo(() => {
    const base = data.clientes.filter(c => {
      if (filtroFuente !== 'todas' && c.fuente !== filtroFuente) return false
      if (filtroAvatar !== 'todos' && c.avatar !== filtroAvatar) return false
      if (mes !== 'todos' && (c.fecha || '').slice(0, 7) !== mes) return false
      if (busqueda && !c.nombre.toLowerCase().includes(busqueda.toLowerCase())) return false
      return true
    })
    const result = {}
    for (const t of TIPO_VENTA) {
      const items = base.filter(c => c.tipoVenta === t.id)
      result[t.id] = {
        count: items.length,
        facturado: items.reduce((s, c) => s + (Number(c.facturado) || 0), 0),
        recolectado: items.reduce((s, c) => s + (Number(c.recolectado) || 0), 0),
      }
    }
    return result
  }, [data.clientes, filtroFuente, filtroAvatar, mes, busqueda])

  const totales = useMemo(() => {
    const facturado = filtrados.reduce((s, c) => s + (Number(c.facturado) || 0), 0)
    const recolectado = filtrados.reduce((s, c) => s + (Number(c.recolectado) || 0), 0)
    return { facturado, recolectado, contratado: filtrados.length, pendiente: facturado - recolectado }
  }, [filtrados])

  const porFuente = useMemo(() => {
    const map = {}
    for (const f of FUENTES) map[f.id] = { count: 0, facturado: 0 }
    for (const c of filtrados) {
      if (!map[c.fuente]) map[c.fuente] = { count: 0, facturado: 0 }
      map[c.fuente].count += 1
      map[c.fuente].facturado += Number(c.facturado) || 0
    }
    return map
  }, [filtrados])

  const porAvatar = useMemo(() => {
    const map = {}
    for (const a of AVATARES) map[a.id] = { count: 0, facturado: 0 }
    for (const c of filtrados) {
      const key = c.avatar || 'otros'
      if (!map[key]) map[key] = { count: 0, facturado: 0 }
      map[key].count += 1
      map[key].facturado += Number(c.facturado) || 0
    }
    return map
  }, [filtrados])

  function openNew() {
    setForm(emptyForm())
    setEditingId(null)
    setModalOpen(true)
  }

  function openEdit(cliente) {
    setForm({
      nombre: cliente.nombre, ticket: cliente.ticket,
      avatar: cliente.avatar || AVATARES[0]?.id || '',
      fuente: cliente.fuente,
      tipoInbound: cliente.tipoInbound || 'na',
      setter: cliente.setter,
      closer: cliente.closer || CLOSERS[0]?.id || '',
      coachRenovacion: cliente.coachRenovacion || COACHES_RENOVACION[0]?.id || '',
      facturado: cliente.facturado, recolectado: cliente.recolectado,
      metodoPago: cliente.metodoPago, tipoVenta: cliente.tipoVenta || 'nuevo',
      fecha: cliente.fecha, notas: cliente.notas || '',
    })
    setEditingId(cliente.id)
    setModalOpen(true)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.nombre.trim()) return
    const payload = {
      ...form,
      facturado: Number(form.facturado) || 0,
      recolectado: Number(form.recolectado) || 0,
      // Si es renovación, closer no aplica; si no, coachRenovacion no aplica
      setter: form.tipoVenta === 'nuevo' ? form.setter : null,
      closer: form.tipoVenta === 'nuevo' ? form.closer : null,
      coachRenovacion: form.tipoVenta === 'renovacion' ? form.coachRenovacion : null,
    }
    if (editingId) {
      updateCliente(editingId, payload)
    } else {
      addCliente(payload)
    }
    setModalOpen(false)
  }

  function getResponsable(c) {
    if (c.tipoVenta === 'renovacion' && c.coachRenovacion) {
      return { nombre: nombreById(COACHES_RENOVACION, c.coachRenovacion), tipo: 'coach' }
    }
    return { nombre: nombreById(CLOSERS, c.closer), tipo: 'closer' }
  }

  const esRenovacion = form.tipoVenta === 'renovacion'

  return (
    <div className="flex flex-col gap-6">
      {/* Métricas principales */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Facturado" value={fmtEUR(totales.facturado)} accent="gold" sub={`${totales.contratado} contratos`} />
        <StatCard label="Recolectado" value={fmtEUR(totales.recolectado)} accent="mint" sub={totales.facturado ? `${((totales.recolectado/totales.facturado)*100).toFixed(0)}% del facturado` : '—'} />
        <StatCard label="Pendiente de cobro" value={fmtEUR(totales.pendiente)} accent="coral" />
        <StatCard label="Clientes" value={totales.contratado} accent="sky" sub={mes === 'todos' ? 'histórico' : mes} />
      </div>

      {/* Pestañas por tipo de venta con sus totales */}
      <Card className="p-5">
        <h3 className="font-display text-lg mb-4">Por tipo de venta</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {/* Tarjeta "Todos" */}
          <button
            onClick={() => setFiltroTipo('todos')}
            className={`text-left p-4 rounded-xl border transition-colors ${filtroTipo === 'todos' ? 'border-gold bg-gold/5' : 'border-line bg-panel2 hover:border-gold/30'}`}
          >
            <Badge tone="default">Todos</Badge>
            <div className="mt-2 font-display text-2xl tabular">{data.clientes.length}</div>
            <div className="text-xs text-muted tabular">{fmtEUR(data.clientes.reduce((s,c)=>s+(Number(c.facturado)||0),0))}</div>
          </button>
          {TIPO_VENTA.map(t => {
            const d = totalesPorTipo[t.id] || { count: 0, facturado: 0 }
            return (
              <button
                key={t.id}
                onClick={() => setFiltroTipo(filtroTipo === t.id ? 'todos' : t.id)}
                className={`text-left p-4 rounded-xl border transition-colors ${filtroTipo === t.id ? 'border-gold bg-gold/5' : 'border-line bg-panel2 hover:border-gold/30'}`}
              >
                <Badge tone={TIPO_TONE[t.id]}>{t.label}</Badge>
                <div className="mt-2 font-display text-2xl tabular">{d.count}</div>
                <div className="text-xs text-muted tabular">{fmtEUR(d.facturado)}</div>
              </button>
            )
          })}
        </div>
      </Card>

      {/* De dónde viene el dinero */}
      <Card className="p-5">
        <h3 className="font-display text-lg mb-4">De dónde viene el dinero</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {FUENTES.map(f => {
            const d = porFuente[f.id] || { count: 0, facturado: 0 }
            const pctFact = totales.facturado > 0 ? ((d.facturado / totales.facturado) * 100).toFixed(0) : 0
            return (
              <button
                key={f.id}
                onClick={() => setFiltroFuente(filtroFuente === f.id ? 'todas' : f.id)}
                className={`text-left p-4 rounded-xl border transition-colors ${filtroFuente === f.id ? 'border-gold bg-gold/5' : 'border-line bg-panel2 hover:border-gold/30'}`}
              >
                <Badge tone={FUENTE_TONE[f.id]}>{f.label}</Badge>
                <div className="mt-2 font-display text-2xl tabular">{d.count}</div>
                <div className="text-xs text-gold tabular font-medium">{fmtEUR(d.facturado)}</div>
                <div className="text-xs text-muted">{pctFact}% del total</div>
              </button>
            )
          })}
        </div>
      </Card>

      {/* Avatar del cliente */}
      <Card className="p-5">
        <h3 className="font-display text-lg mb-4">Avatar del cliente</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {AVATARES.map(a => {
            const d = porAvatar[a.id] || { count: 0, facturado: 0 }
            return (
              <button
                key={a.id}
                onClick={() => setFiltroAvatar(filtroAvatar === a.id ? 'todos' : a.id)}
                className={`text-left p-4 rounded-xl border transition-colors ${filtroAvatar === a.id ? 'border-gold bg-gold/5' : 'border-line bg-panel2 hover:border-gold/30'}`}
              >
                <Badge tone={AVATAR_TONE[a.id]}>{a.label}</Badge>
                <div className="mt-2 font-display text-2xl tabular">{d.count}</div>
                <div className="text-xs text-muted tabular">{fmtEUR(d.facturado)}</div>
              </button>
            )
          })}
        </div>
      </Card>

      {/* Filtros + acción */}
      <div className="flex flex-wrap items-center gap-3">
        <Input
          placeholder="Buscar cliente…"
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          className="w-56"
        />
        <Select value={mes} onChange={e => setMes(e.target.value)} className="w-40">
          <option value="todos">Todos los meses</option>
          {meses.map(m => <option key={m} value={m}>{m}</option>)}
        </Select>
        {filtroFuente !== 'todas' && (
          <Button variant="ghost" onClick={() => setFiltroFuente('todas')}>Quitar filtro fuente</Button>
        )}
        {filtroAvatar !== 'todos' && (
          <Button variant="ghost" onClick={() => setFiltroAvatar('todos')}>Quitar filtro avatar</Button>
        )}
        {filtroTipo !== 'todos' && (
          <Button variant="ghost" onClick={() => setFiltroTipo('todos')}>Quitar filtro tipo</Button>
        )}
        <div className="flex-1" />
        <Button onClick={openNew}>+ Nuevo cliente</Button>
      </div>

      {/* Tabla de clientes */}
      <Card className="overflow-hidden">
        {filtrados.length === 0 ? (
          <EmptyState
            title="Todavía no hay clientes aquí"
            sub="Da de alta el primer cliente para empezar a ver de dónde vienen tus ventas y quién las cierra."
            action={<Button onClick={openNew}>+ Nuevo cliente</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">Cliente</th>
                  <th className="px-4 py-3 font-medium">Avatar</th>
                  <th className="px-4 py-3 font-medium">Ticket</th>
                  <th className="px-4 py-3 font-medium">Tipo</th>
                  <th className="px-4 py-3 font-medium">Fuente</th>
                  <th className="px-4 py-3 font-medium">Setter</th>
                  <th className="px-4 py-3 font-medium">Closer / Coach</th>
                  <th className="px-4 py-3 font-medium text-right">Facturado</th>
                  <th className="px-4 py-3 font-medium text-right">Recolectado</th>
                  <th className="px-4 py-3 font-medium">Pago</th>
                  <th className="px-4 py-3 font-medium">Fecha</th>
                  <th className="px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map(c => {
                  const responsable = getResponsable(c)
                  return (
                    <tr key={c.id} className="border-b border-line/60 hover:bg-panel2/50 transition-colors">
                      <td className="px-4 py-3 font-medium">{c.nombre}</td>
                      <td className="px-4 py-3">
                        <Badge tone={AVATAR_TONE[c.avatar] || 'default'}>{labelById(AVATARES, c.avatar)}</Badge>
                      </td>
                      <td className="px-4 py-3 text-muted">{c.ticket}</td>
                      <td className="px-4 py-3">
                        <Badge tone={TIPO_TONE[c.tipoVenta] || 'default'}>{labelById(TIPO_VENTA, c.tipoVenta)}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={FUENTE_TONE[c.fuente]}>{labelById(FUENTES, c.fuente)}</Badge>
                        {c.fuente === 'inbound_ig' && c.tipoInbound && c.tipoInbound !== 'na' && (
                          <div className="text-[11px] text-muted mt-1">{labelById(TIPO_INBOUND, c.tipoInbound)}</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted">{nombreById(SETTERS, c.setter)}</td>
                      <td className="px-4 py-3 text-muted">
                        {responsable.nombre}
                        {responsable.tipo === 'coach' && (
                          <span className="ml-1 text-[10px] text-sky">(coach)</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular text-gold">{fmtEUR(c.facturado)}</td>
                      <td className="px-4 py-3 text-right tabular text-mint">{fmtEUR(c.recolectado)}</td>
                      <td className="px-4 py-3 text-muted">{labelById(METODOS_PAGO, c.metodoPago)}</td>
                      <td className="px-4 py-3 text-muted tabular">{c.fecha}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button onClick={() => openEdit(c)} className="text-muted hover:text-gold text-xs mr-3 focus-ring rounded">Editar</button>
                        <button onClick={() => { if (confirm(`¿Eliminar a ${c.nombre}?`)) deleteCliente(c.id) }} className="text-muted hover:text-coral text-xs focus-ring rounded">Eliminar</button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editingId ? 'Editar cliente' : 'Nuevo cliente'} wide>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Nombre del cliente">
            <Input required value={form.nombre} onChange={e => setForm({ ...form, nombre: e.target.value })} placeholder="Ej. María López" />
          </Field>
          <Field label="Ticket / programa comprado">
            <Input value={form.ticket} onChange={e => setForm({ ...form, ticket: e.target.value })} placeholder="Ej. Programa 12 semanas" />
          </Field>

          <Field label="Avatar del cliente">
            <Select value={form.avatar} onChange={e => setForm({ ...form, avatar: e.target.value })}>
              {AVATARES.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
            </Select>
          </Field>
          <Field label="Tipo de venta">
            <Select value={form.tipoVenta} onChange={e => setForm({ ...form, tipoVenta: e.target.value })}>
              {TIPO_VENTA.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </Select>
          </Field>

          <Field label="Fuente">
            <Select value={form.fuente} onChange={e => setForm({ ...form, fuente: e.target.value })}>
              {FUENTES.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
            </Select>
          </Field>
          <Field label="Tipo de inbound (si aplica)">
            <Select value={form.tipoInbound} onChange={e => setForm({ ...form, tipoInbound: e.target.value })} disabled={form.fuente !== 'inbound_ig'}>
              {TIPO_INBOUND.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </Select>
          </Field>

          {form.tipoVenta === 'nuevo' && (
            <Field label="Setter (quién agendó)">
              <Select value={form.setter} onChange={e => setForm({ ...form, setter: e.target.value })}>
                {SETTERS.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </Select>
            </Field>
          )}

          {/* Closer (solo nuevo) o Coach (solo renovación) — en suscripción no aplica ninguno */}
          {esRenovacion && (
            <Field label="Coach (quién hizo la renovación)">
              <Select value={form.coachRenovacion} onChange={e => setForm({ ...form, coachRenovacion: e.target.value })}>
                {COACHES_RENOVACION.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </Select>
            </Field>
          )}
          {form.tipoVenta === 'nuevo' && (
            <Field label="Closer (quién vendió)">
              <Select value={form.closer} onChange={e => setForm({ ...form, closer: e.target.value })}>
                {CLOSERS.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </Select>
            </Field>
          )}

          <Field label="Facturado (€)">
            <Input type="number" min="0" step="0.01" value={form.facturado} onChange={e => setForm({ ...form, facturado: e.target.value })} placeholder="0" />
          </Field>
          <Field label="Recolectado (€)">
            <Input type="number" min="0" step="0.01" value={form.recolectado} onChange={e => setForm({ ...form, recolectado: e.target.value })} placeholder="0" />
          </Field>

          <Field label="Método de pago">
            <Select value={form.metodoPago} onChange={e => setForm({ ...form, metodoPago: e.target.value })}>
              {METODOS_PAGO.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
            </Select>
          </Field>
          <Field label="Fecha">
            <Input type="date" value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} />
          </Field>

          <Field label="Notas (opcional)" className="sm:col-span-2">
            <Input value={form.notas} onChange={e => setForm({ ...form, notas: e.target.value })} placeholder="Detalles adicionales" />
          </Field>

          <div className="sm:col-span-2 flex justify-end gap-3 mt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit">{editingId ? 'Guardar cambios' : 'Añadir cliente'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
