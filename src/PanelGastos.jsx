import React, { useState, useMemo } from 'react'
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts'
import { CATEGORIAS_GASTO, CLOSERS, SETTERS, COACHES_RENOVACION, BONO_RENOVACION, calcularTramoCOO, fmtEUR, labelById } from './model.js'
import { Card, StatCard, Field, Input, Select, Button, Badge, Modal, EmptyState } from './ui.jsx'

const MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const CAT_TONE = {
  equipo: 'gold',
  software: 'sky',
  ads: 'coral',
  oficina: 'violet',
  otros: 'default',
}

function mesLabel(mesKey) {
  if (!mesKey) return '—'
  const [anio, mes] = mesKey.split('-')
  const idx = Number(mes) - 1
  const nombre = MESES_ES[idx] || mes
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${anio}`
}

// Comisiones de un conjunto de clientes — incluye bonos de coaches por renovación
function calcularComisiones(clientesDelMes) {
  const facturado = clientesDelMes.reduce((s, c) => s + (Number(c.facturado) || 0), 0)
  const recolectado = clientesDelMes.reduce((s, c) => s + (Number(c.recolectado) || 0), 0)
  const comCloser = CLOSERS.reduce((sum, closer) => {
    const f = clientesDelMes.filter(c => c.closer === closer.id).reduce((s, c) => s + (Number(c.facturado) || 0), 0)
    return sum + f * closer.rate
  }, 0)
  const comSetter = SETTERS.reduce((sum, setter) => {
    const f = clientesDelMes.filter(c => c.setter === setter.id).reduce((s, c) => s + (Number(c.facturado) || 0), 0)
    return sum + f * setter.rate
  }, 0)
  // Bonos de coaches por renovaciones: 20€ por cada renovación cerrada
  const renovaciones = clientesDelMes.filter(c => c.tipoVenta === 'renovacion' && c.coachRenovacion)
  const comCoaches = renovaciones.length * BONO_RENOVACION
  const tramo = calcularTramoCOO(facturado, recolectado)
  const comCOO = recolectado * tramo.rate
  return comCloser + comSetter + comCOO + comCoaches
}

function emptyForm() {
  return {
    concepto: '',
    categoria: 'equipo',
    importe: '',
    fecha: new Date().toISOString().slice(0, 10),
  }
}

function TooltipEvolucion({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null
  const row = payload[0]?.payload
  if (!row) return null
  return (
    <div style={{ background: '#151920', border: '1px solid #262C36', borderRadius: 10, padding: '10px 14px' }}>
      <p style={{ color: '#E7E9EE', fontWeight: 500, fontSize: 13, marginBottom: 6, textTransform: 'capitalize' }}>{row.label}</p>
      <p style={{ color: '#C9A24B', fontSize: 12, margin: '2px 0' }}>Facturado: {fmtEUR(row.facturado)}</p>
      <p style={{ color: '#E2654B', fontSize: 12, margin: '2px 0' }}>Salida total: {fmtEUR(row.salidaTotal)}</p>
      <p style={{ color: row.margen >= 0 ? '#3FCF8E' : '#E2654B', fontSize: 12, margin: '2px 0', fontWeight: 500 }}>Margen: {fmtEUR(row.margen)}</p>
    </div>
  )
}

export default function PanelGastos({ store, totalComisiones, clientes = [] }) {
  const { data, addGasto, deleteGasto } = store
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(emptyForm())
  const [mes, setMes] = useState('todos')

  const meses = useMemo(() => {
    const set = new Set(data.gastos.map(g => (g.fecha || '').slice(0, 7)).filter(Boolean))
    return Array.from(set).sort().reverse()
  }, [data.gastos])

  const filtrados = useMemo(() => {
    if (mes === 'todos') return data.gastos
    return data.gastos.filter(g => (g.fecha || '').slice(0, 7) === mes)
  }, [data.gastos, mes])

  const totalGastos = filtrados.reduce((s, g) => s + (Number(g.importe) || 0), 0)
  const gastosNoEquipo = filtrados.filter(g => g.categoria !== 'equipo').reduce((s, g) => s + (Number(g.importe) || 0), 0)
  const gastosEquipoManual = filtrados.filter(g => g.categoria === 'equipo').reduce((s, g) => s + (Number(g.importe) || 0), 0)

  const porCategoria = useMemo(() => {
    const map = {}
    for (const c of CATEGORIAS_GASTO) map[c.id] = 0
    for (const g of filtrados) map[g.categoria] = (map[g.categoria] || 0) + (Number(g.importe) || 0)
    return map
  }, [filtrados])

  // --- Resumen mensual: gastos + comisiones de CADA mes, no solo el global ---
  const resumenMensual = useMemo(() => {
    const mesesGastos = new Set(data.gastos.map(g => (g.fecha || '').slice(0, 7)).filter(Boolean))
    const mesesClientes = new Set(clientes.map(c => (c.fecha || '').slice(0, 7)).filter(Boolean))
    const todosLosMeses = new Set([...mesesGastos, ...mesesClientes])

    return Array.from(todosLosMeses)
      .sort()
      .reverse()
      .map(mesKey => {
        const gastosDelMes = data.gastos.filter(g => (g.fecha || '').slice(0, 7) === mesKey)
        const clientesDelMes = clientes.filter(c => (c.fecha || '').slice(0, 7) === mesKey)
        const totalGastosMes = gastosDelMes.reduce((s, g) => s + (Number(g.importe) || 0), 0)
        const comisionesMes = calcularComisiones(clientesDelMes)
        const facturadoMes = clientesDelMes.reduce((s, c) => s + (Number(c.facturado) || 0), 0)
        return {
          mesKey,
          label: mesLabel(mesKey),
          gastos: totalGastosMes,
          comisiones: comisionesMes,
          salidaTotal: totalGastosMes + comisionesMes,
          facturado: facturadoMes,
          margen: facturadoMes - (totalGastosMes + comisionesMes),
        }
      })
  }, [data.gastos, clientes])

  // Mismo resumen pero en orden cronológico (antiguo → reciente) para el gráfico
  const datosGrafico = useMemo(() => {
    return [...resumenMensual]
      .sort((a, b) => a.mesKey.localeCompare(b.mesKey))
      .map(m => ({
        ...m,
        labelCorta: m.label.replace(/^([A-Za-zÀ-ÿ]+)\s(\d{4})$/, (_, mes, anio) => `${mes.slice(0, 3)} ${anio.slice(2)}`),
      }))
  }, [resumenMensual])

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.concepto.trim() || !form.importe) return
    addGasto({ ...form, importe: Number(form.importe) || 0 })
    setForm(emptyForm())
    setModalOpen(false)
  }

  const totalSalidaReal = totalGastos + totalComisiones

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h3 className="font-display text-xl">Gastos operativos</h3>
        <Select value={mes} onChange={e => setMes(e.target.value)} className="w-44">
          <option value="todos">Todos los meses</option>
          {meses.map(m => <option key={m} value={m}>{m}</option>)}
        </Select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Gastos registrados" value={fmtEUR(totalGastos)} accent="coral" />
        <StatCard label="Gastos de equipo (manuales)" value={fmtEUR(gastosEquipoManual)} accent="gold" sub="Salarios fijos, bonos, etc." />
        <StatCard label="Otros gastos" value={fmtEUR(gastosNoEquipo)} accent="sky" />
        <StatCard label="Comisiones del periodo" value={fmtEUR(totalComisiones)} accent="violet" sub="Calculadas automáticamente" />
      </div>

      <Card className="p-5 border-gold/20">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted">Salida real estimada (gastos + comisiones)</span>
          <span className="font-display text-2xl tabular text-coral">{fmtEUR(totalSalidaReal)}</span>
        </div>
      </Card>

      {/* Evolución mes a mes: facturado vs salida vs margen */}
      {datosGrafico.length > 1 && (
        <Card className="p-5">
          <h4 className="font-display text-lg mb-1">Evolución mes a mes</h4>
          <p className="text-xs text-muted mb-4">Facturado y salida total en barras, margen en línea</p>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <ComposedChart data={datosGrafico} margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262C36" vertical={false} />
                <XAxis dataKey="labelCorta" tick={{ fill: '#7C8597', fontSize: 12 }} axisLine={{ stroke: '#262C36' }} tickLine={false} />
                <YAxis tick={{ fill: '#7C8597', fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip content={<TooltipEvolucion />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#7C8597' }} />
                <Bar dataKey="facturado" name="Facturado" fill="#C9A24B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="salidaTotal" name="Salida total" fill="#E2654B" radius={[4, 4, 0, 0]} />
                <Line type="monotone" dataKey="margen" name="Margen" stroke="#3FCF8E" strokeWidth={2.5} dot={{ r: 4, fill: '#3FCF8E' }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* Resumen mensual — cierre de mes de un vistazo */}
      {resumenMensual.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h4 className="font-display text-lg">Resumen mensual</h4>
            <p className="text-xs text-muted mt-0.5">Gastos + comisiones de cada mes, comparado con lo facturado — tu cierre de mes de un vistazo</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                  <th className="px-5 py-3 font-medium">Mes</th>
                  <th className="px-5 py-3 font-medium text-right">Gastos</th>
                  <th className="px-5 py-3 font-medium text-right">Comisiones</th>
                  <th className="px-5 py-3 font-medium text-right">Salida total</th>
                  <th className="px-5 py-3 font-medium text-right">Facturado</th>
                  <th className="px-5 py-3 font-medium text-right">Margen</th>
                </tr>
              </thead>
              <tbody>
                {resumenMensual.map(m => (
                  <tr key={m.mesKey} className="border-b border-line/60">
                    <td className="px-5 py-3 font-medium capitalize">{m.label}</td>
                    <td className="px-5 py-3 text-right tabular text-coral">{fmtEUR(m.gastos)}</td>
                    <td className="px-5 py-3 text-right tabular text-violet">{fmtEUR(m.comisiones)}</td>
                    <td className="px-5 py-3 text-right tabular font-medium text-coral">{fmtEUR(m.salidaTotal)}</td>
                    <td className="px-5 py-3 text-right tabular text-gold">{fmtEUR(m.facturado)}</td>
                    <td className={`px-5 py-3 text-right tabular font-medium ${m.margen >= 0 ? 'text-mint' : 'text-coral'}`}>{fmtEUR(m.margen)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Card className="p-5">
        <h4 className="font-display text-lg mb-4">Gastos por categoría</h4>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {CATEGORIAS_GASTO.map(c => (
            <div key={c.id} className="p-4 rounded-xl border border-line bg-panel2">
              <Badge tone={CAT_TONE[c.id]}>{c.label}</Badge>
              <div className="mt-2 font-display text-xl tabular">{fmtEUR(porCategoria[c.id])}</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex justify-end">
        <Button onClick={() => setModalOpen(true)}>+ Registrar gasto</Button>
      </div>

      <Card className="overflow-hidden">
        {filtrados.length === 0 ? (
          <EmptyState
            title="Sin gastos registrados"
            sub="Anota aquí los gastos operativos — equipo, software, publicidad, oficina — para tener una visión real de la rentabilidad sin depender de Excels sueltos."
            action={<Button onClick={() => setModalOpen(true)}>+ Registrar gasto</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">Concepto</th>
                  <th className="px-4 py-3 font-medium">Categoría</th>
                  <th className="px-4 py-3 font-medium text-right">Importe</th>
                  <th className="px-4 py-3 font-medium">Fecha</th>
                  <th className="px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {filtrados.map(g => (
                  <tr key={g.id} className="border-b border-line/60 hover:bg-panel2/50">
                    <td className="px-4 py-3 font-medium">{g.concepto}</td>
                    <td className="px-4 py-3"><Badge tone={CAT_TONE[g.categoria]}>{labelById(CATEGORIAS_GASTO, g.categoria)}</Badge></td>
                    <td className="px-4 py-3 text-right tabular text-coral">{fmtEUR(g.importe)}</td>
                    <td className="px-4 py-3 text-muted tabular">{g.fecha}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => { if (confirm(`¿Eliminar "${g.concepto}"?`)) deleteGasto(g.id) }} className="text-muted hover:text-coral text-xs focus-ring rounded">Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Registrar gasto operativo">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field label="Concepto">
            <Input required value={form.concepto} onChange={e => setForm({ ...form, concepto: e.target.value })} placeholder="Ej. Salario fijo Raquel, Suscripción GoHighLevel..." />
          </Field>
          <Field label="Categoría">
            <Select value={form.categoria} onChange={e => setForm({ ...form, categoria: e.target.value })}>
              {CATEGORIAS_GASTO.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
          </Field>
          <Field label="Importe (€)">
            <Input type="number" min="0" step="0.01" required value={form.importe} onChange={e => setForm({ ...form, importe: e.target.value })} />
          </Field>
          <Field label="Fecha">
            <Input type="date" value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-3 mt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit">Registrar</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
