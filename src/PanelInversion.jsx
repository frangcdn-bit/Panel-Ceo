import React, { useState, useMemo } from 'react'
import { CANALES_ADS, fmtEUR, labelById, uid } from './model.js'
import { Card, StatCard, Field, Input, Select, Button, Badge, Modal, EmptyState } from './ui.jsx'

const MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const ORDINAL = ['1ª', '2ª', '3ª', '4ª', '5ª']

// Agrupa por "semana del mes" (1ª–5ª) en vez de semana ISO, mucho
// más legible para una lectura rápida tipo "primera semana de junio".
function getSemanaInfo(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  const dia = d.getDate()
  const mes = d.getMonth()
  const anio = d.getFullYear()
  const numSemana = Math.min(Math.ceil(dia / 7), 5)
  const key = `${anio}-${String(mes + 1).padStart(2, '0')}-S${numSemana}`
  const label = `${ORDINAL[numSemana - 1]} semana de ${MESES_ES[mes]}`
  const mesKey = `${anio}-${String(mes + 1).padStart(2, '0')}`
  const mesLabel = `${MESES_ES[mes].charAt(0).toUpperCase()}${MESES_ES[mes].slice(1)} ${anio}`
  return { key, label, mesKey, mesLabel, numSemana }
}

function emptyForm() {
  return {
    canal: 'meta',
    importe: '',
    fecha: new Date().toISOString().slice(0, 10),
    notas: '',
  }
}

export default function PanelInversion({ store, clientesFiltrados }) {
  const { data, addInversion, deleteInversion } = store
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState(emptyForm())

  // --- Agrupación por semana del mes ---
  const porSemana = useMemo(() => {
    const map = {}
    for (const inv of data.inversiones) {
      const info = getSemanaInfo(inv.fecha)
      if (!map[info.key]) map[info.key] = { ...info, total: 0, items: [] }
      map[info.key].total += Number(inv.importe) || 0
      map[info.key].items.push(inv)
    }
    const ventasMap = {}
    for (const c of clientesFiltrados) {
      const info = getSemanaInfo(c.fecha)
      if (!ventasMap[info.key]) ventasMap[info.key] = { count: 0, facturado: 0 }
      ventasMap[info.key].count += 1
      ventasMap[info.key].facturado += Number(c.facturado) || 0
    }
    return Object.values(map)
      .map(v => ({
        ...v,
        clientes: ventasMap[v.key]?.count || 0,
        facturado: ventasMap[v.key]?.facturado || 0,
      }))
      .sort((a, b) => b.key.localeCompare(a.key))
  }, [data.inversiones, clientesFiltrados])

  // --- Resumen mensual: suma de todas las semanas de cada mes ---
  const porMes = useMemo(() => {
    const map = {}
    for (const s of porSemana) {
      if (!map[s.mesKey]) map[s.mesKey] = { mesKey: s.mesKey, mesLabel: s.mesLabel, total: 0, semanas: 0, clientes: 0, facturado: 0 }
      map[s.mesKey].total += s.total
      map[s.mesKey].semanas += 1
      map[s.mesKey].clientes += s.clientes
      map[s.mesKey].facturado += s.facturado
    }
    return Object.values(map).sort((a, b) => b.mesKey.localeCompare(a.mesKey))
  }, [porSemana])

  const totalInvertido = useMemo(
    () => data.inversiones.reduce((s, i) => s + (Number(i.importe) || 0), 0),
    [data.inversiones]
  )

  const porCanal = useMemo(() => {
    const map = {}
    for (const c of CANALES_ADS) map[c.id] = 0
    for (const inv of data.inversiones) {
      map[inv.canal] = (map[inv.canal] || 0) + (Number(inv.importe) || 0)
    }
    return map
  }, [data.inversiones])

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.importe) return
    addInversion({ ...form, importe: Number(form.importe) || 0 })
    setForm(emptyForm())
    setModalOpen(false)
  }

  const facturadoTotalGlobal = clientesFiltrados.reduce((s, c) => s + (Number(c.facturado) || 0), 0)
  const roas = totalInvertido > 0 ? facturadoTotalGlobal / totalInvertido : 0

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard label="Invertido total" value={fmtEUR(totalInvertido)} accent="coral" />
        <StatCard label="ROAS aproximado" value={roas ? `${roas.toFixed(2)}x` : '—'} accent="gold" sub="Facturado ÷ invertido" />
        <StatCard label="Semanas registradas" value={porSemana.length} accent="sky" />
      </div>

      <Card className="p-5">
        <h3 className="font-display text-lg mb-4">Inversión por canal</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {CANALES_ADS.map(c => (
            <div key={c.id} className="p-4 rounded-xl border border-line bg-panel2">
              <Badge>{c.label}</Badge>
              <div className="mt-2 font-display text-xl tabular text-coral">{fmtEUR(porCanal[c.id])}</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex justify-end">
        <Button onClick={() => setModalOpen(true)}>+ Registrar inversión</Button>
      </div>

      {/* Resumen mensual: total de las semanas del mes */}
      {porMes.length > 0 && (
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-line">
            <h4 className="font-display text-lg">Resumen mensual</h4>
            <p className="text-xs text-muted mt-0.5">Suma de todas las semanas registradas en cada mes</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                  <th className="px-5 py-3 font-medium">Mes</th>
                  <th className="px-5 py-3 font-medium text-right">Semanas con datos</th>
                  <th className="px-5 py-3 font-medium text-right">Invertido total</th>
                  <th className="px-5 py-3 font-medium text-right">Clientes</th>
                  <th className="px-5 py-3 font-medium text-right">Facturado total</th>
                  <th className="px-5 py-3 font-medium text-right">ROAS del mes</th>
                </tr>
              </thead>
              <tbody>
                {porMes.map(m => (
                  <tr key={m.mesKey} className="border-b border-line/60">
                    <td className="px-5 py-3 font-medium capitalize">{m.mesLabel}</td>
                    <td className="px-5 py-3 text-right tabular text-muted">{m.semanas}</td>
                    <td className="px-5 py-3 text-right tabular text-coral font-medium">{fmtEUR(m.total)}</td>
                    <td className="px-5 py-3 text-right tabular text-muted">{m.clientes}</td>
                    <td className="px-5 py-3 text-right tabular text-gold">{fmtEUR(m.facturado)}</td>
                    <td className="px-5 py-3 text-right tabular text-mint font-medium">{m.total > 0 ? `${(m.facturado / m.total).toFixed(2)}x` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Detalle semana a semana */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <h4 className="font-display text-lg">Detalle por semana</h4>
        </div>
        {porSemana.length === 0 ? (
          <EmptyState
            title="Sin inversión registrada"
            sub="Anota cada semana cuánto se ha invertido en anuncios para comparar con las ventas que entran y decidir dónde meter presupuesto."
            action={<Button onClick={() => setModalOpen(true)}>+ Registrar inversión</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-[11px] uppercase tracking-wide text-muted">
                  <th className="px-4 py-3 font-medium">Semana</th>
                  <th className="px-4 py-3 font-medium text-right">Invertido</th>
                  <th className="px-4 py-3 font-medium text-right">Clientes (todas fuentes)</th>
                  <th className="px-4 py-3 font-medium text-right">Facturado total</th>
                  <th className="px-4 py-3 font-medium text-right">ROAS semana</th>
                </tr>
              </thead>
              <tbody>
                {porSemana.map(s => (
                  <tr key={s.key} className="border-b border-line/60 hover:bg-panel2/50">
                    <td className="px-4 py-3 font-medium capitalize">{s.label}</td>
                    <td className="px-4 py-3 text-right tabular text-coral">{fmtEUR(s.total)}</td>
                    <td className="px-4 py-3 text-right tabular text-muted">{s.clientes}</td>
                    <td className="px-4 py-3 text-right tabular text-gold">{fmtEUR(s.facturado)}</td>
                    <td className="px-4 py-3 text-right tabular text-mint">{s.total > 0 ? `${(s.facturado / s.total).toFixed(2)}x` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Registrar inversión en anuncios">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Field label="Canal">
            <Select value={form.canal} onChange={e => setForm({ ...form, canal: e.target.value })}>
              {CANALES_ADS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
          </Field>
          <Field label="Importe (€)">
            <Input type="number" min="0" step="0.01" required value={form.importe} onChange={e => setForm({ ...form, importe: e.target.value })} />
          </Field>
          <Field label="Fecha">
            <Input type="date" value={form.fecha} onChange={e => setForm({ ...form, fecha: e.target.value })} />
          </Field>
          <Field label="Notas (opcional)">
            <Input value={form.notas} onChange={e => setForm({ ...form, notas: e.target.value })} placeholder="Ej. Campaña remarketing IG" />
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
