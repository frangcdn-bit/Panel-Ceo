import React, { useMemo, useState } from 'react'
import {
  CLOSERS, SETTERS, COO, MANO_DERECHA, ENTRENADORES, COACHES_RENOVACION, BONO_RENOVACION,
  calcularTramoCOO, fmtEUR, fmtPct, nombreById
} from './model.js'
import { Card, StatCard, Select, Badge } from './ui.jsx'

export default function PanelComisiones({ clientes }) {
  const [mes, setMes] = useState('todos')

  const meses = useMemo(() => {
    const set = new Set(clientes.map(c => (c.fecha || '').slice(0, 7)).filter(Boolean))
    return Array.from(set).sort().reverse()
  }, [clientes])

  const filtrados = useMemo(() => {
    if (mes === 'todos') return clientes
    return clientes.filter(c => (c.fecha || '').slice(0, 7) === mes)
  }, [clientes, mes])

  const totales = useMemo(() => {
    const facturado = filtrados.reduce((s, c) => s + (Number(c.facturado) || 0), 0)
    const recolectado = filtrados.reduce((s, c) => s + (Number(c.recolectado) || 0), 0)
    return { facturado, recolectado }
  }, [filtrados])

  const comisionesCloser = useMemo(() => {
    return CLOSERS.map(closer => {
      const ventas = filtrados.filter(c => c.closer === closer.id)
      const facturado = ventas.reduce((s, c) => s + (Number(c.facturado) || 0), 0)
      return { ...closer, ventas: ventas.length, facturado, comision: facturado * closer.rate }
    }).sort((a, b) => b.comision - a.comision)
  }, [filtrados])

  const comisionesSetter = useMemo(() => {
    return SETTERS.map(setter => {
      const ventas = filtrados.filter(c => c.setter === setter.id)
      const facturado = ventas.reduce((s, c) => s + (Number(c.facturado) || 0), 0)
      return { ...setter, ventas: ventas.length, facturado, comision: facturado * setter.rate }
    }).sort((a, b) => b.comision - a.comision)
  }, [filtrados])

  const tramoCOO = calcularTramoCOO(totales.facturado, totales.recolectado)
  const comisionCOO = totales.recolectado * tramoCOO.rate

  // Bonos coaches por renovación: 20€ por cada renovación cerrada
  const comisionesCoaches = useMemo(() => {
    return COACHES_RENOVACION.map(coach => {
      const renovaciones = filtrados.filter(c => c.tipoVenta === 'renovacion' && c.coachRenovacion === coach.id)
      return { ...coach, renovaciones: renovaciones.length, comision: renovaciones.length * BONO_RENOVACION }
    }).sort((a, b) => b.renovaciones - a.renovaciones)
  }, [filtrados])

  const totalComisionesCoaches = comisionesCoaches.reduce((s, c) => s + c.comision, 0)
  const totalComisionesCloser = comisionesCloser.reduce((s, c) => s + c.comision, 0)
  const totalComisionesSetter = comisionesSetter.reduce((s, c) => s + c.comision, 0)
  const totalComisiones = totalComisionesCloser + totalComisionesSetter + comisionCOO + totalComisionesCoaches

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h3 className="font-display text-xl">Comisiones del equipo</h3>
        <Select value={mes} onChange={e => setMes(e.target.value)} className="w-44">
          <option value="todos">Todos los meses</option>
          {meses.map(m => <option key={m} value={m}>{m}</option>)}
        </Select>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="Total comisiones" value={fmtEUR(totalComisiones)} accent="coral" />
        <StatCard label="Comisión closers" value={fmtEUR(totalComisionesCloser)} accent="gold" sub="10% del facturado" />
        <StatCard label="Comisión setters" value={fmtEUR(totalComisionesSetter)} accent="sky" sub="5% del facturado" />
        <StatCard label="Bonos coaches" value={fmtEUR(totalComisionesCoaches)} accent="mint" sub={`${BONO_RENOVACION}€ por renovación`} />
        <StatCard label={`Comisión ${COO.nombre} (COO)`} value={fmtEUR(comisionCOO)} accent="violet" sub={tramoCOO.label} />
      </div>

      {/* Comisión COO con detalle de tramo */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <h4 className="font-display text-lg">{COO.nombre} — Jefa de Operaciones</h4>
          <Badge tone="violet">{fmtPct(tramoCOO.pct)} recolectado / facturado</Badge>
        </div>
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <div className="text-muted text-xs mb-1">Facturado periodo</div>
            <div className="tabular text-gold font-medium">{fmtEUR(totales.facturado)}</div>
          </div>
          <div>
            <div className="text-muted text-xs mb-1">Recolectado periodo</div>
            <div className="tabular text-mint font-medium">{fmtEUR(totales.recolectado)}</div>
          </div>
          <div>
            <div className="text-muted text-xs mb-1">Comisión aplicada</div>
            <div className="tabular text-violet font-medium">{fmtEUR(comisionCOO)} ({tramoCOO.rate ? fmtPct(tramoCOO.rate) : '0%'})</div>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-line text-xs text-muted flex flex-wrap gap-4">
          <span>30%–40% recolectado → 1%</span>
          <span>40%–50% recolectado → 2%</span>
          <span>&gt;50% recolectado → 3%</span>
        </div>
      </Card>

      {/* Closers */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <h4 className="font-display text-lg">Closers <span className="text-muted text-sm font-sans">— 10% del facturado</span></h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                <th className="px-5 py-3 font-medium">Closer</th>
                <th className="px-5 py-3 font-medium text-right">Ventas</th>
                <th className="px-5 py-3 font-medium text-right">Facturado</th>
                <th className="px-5 py-3 font-medium text-right">Comisión</th>
              </tr>
            </thead>
            <tbody>
              {comisionesCloser.map(c => (
                <tr key={c.id} className="border-b border-line/60">
                  <td className="px-5 py-3 font-medium">{c.nombre}</td>
                  <td className="px-5 py-3 text-right tabular text-muted">{c.ventas}</td>
                  <td className="px-5 py-3 text-right tabular text-gold">{fmtEUR(c.facturado)}</td>
                  <td className="px-5 py-3 text-right tabular text-coral font-medium">{fmtEUR(c.comision)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Setters */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <h4 className="font-display text-lg">Setters <span className="text-muted text-sm font-sans">— 5% del facturado</span></h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                <th className="px-5 py-3 font-medium">Setter</th>
                <th className="px-5 py-3 font-medium text-right">Agendas vendidas</th>
                <th className="px-5 py-3 font-medium text-right">Facturado</th>
                <th className="px-5 py-3 font-medium text-right">Comisión</th>
              </tr>
            </thead>
            <tbody>
              {comisionesSetter.map(s => (
                <tr key={s.id} className="border-b border-line/60">
                  <td className="px-5 py-3 font-medium">{s.nombre}</td>
                  <td className="px-5 py-3 text-right tabular text-muted">{s.ventas}</td>
                  <td className="px-5 py-3 text-right tabular text-gold">{fmtEUR(s.facturado)}</td>
                  <td className="px-5 py-3 text-right tabular text-coral font-medium">{fmtEUR(s.comision)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Coaches de renovación — 20€ por renovación */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-line">
          <h4 className="font-display text-lg">Coaches de renovación <span className="text-muted text-sm font-sans">— {BONO_RENOVACION}€ fijo por renovación</span></h4>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-muted border-b border-line">
                <th className="px-5 py-3 font-medium">Coach</th>
                <th className="px-5 py-3 font-medium text-right">Renovaciones</th>
                <th className="px-5 py-3 font-medium text-right">Bono total</th>
              </tr>
            </thead>
            <tbody>
              {comisionesCoaches.map(c => (
                <tr key={c.id} className="border-b border-line/60">
                  <td className="px-5 py-3 font-medium">{c.nombre}</td>
                  <td className="px-5 py-3 text-right tabular text-muted">{c.renovaciones}</td>
                  <td className="px-5 py-3 text-right tabular text-coral font-medium">{fmtEUR(c.comision)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Mano derecha del CEO - referencia de equipo, sin comisión por venta */}
      <Card className="p-5">
        <h4 className="font-display text-lg mb-1">{MANO_DERECHA.nombre}</h4>
        <p className="text-xs text-muted mb-3">{MANO_DERECHA.rol} — sin comisión variable por venta</p>
        <Badge tone="gold">{MANO_DERECHA.nombre}</Badge>
      </Card>

      {/* Entrenadores - referencia de equipo, sin comisión por venta */}
      <Card className="p-5">
        <h4 className="font-display text-lg mb-3">Entrenadores <span className="text-muted text-sm font-sans">— equipo de entrega, sin comisión por venta</span></h4>
        <div className="flex flex-wrap gap-2">
          {ENTRENADORES.map(e => (
            <Badge key={e.id}>{e.nombre}</Badge>
          ))}
        </div>
      </Card>
    </div>
  )
}
