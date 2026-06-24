import { useState, useEffect, useCallback, useRef } from 'react'
import { supabase } from './supabaseClient.js'

// La base de datos usa snake_case; la app usa camelCase.
// Estas funciones traducen en ambas direcciones para que el
// resto de la interfaz no tenga que saber nada de Supabase.

function clienteFromDB(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    ticket: row.ticket || '',
    avatar: row.avatar || '',
    fuente: row.fuente,
    tipoInbound: row.tipo_inbound || 'na',
    setter: row.setter,
    closer: row.closer,
    coachRenovacion: row.coach_renovacion || null,
    facturado: row.facturado,
    recolectado: row.recolectado,
    metodoPago: row.metodo_pago,
    tipoVenta: row.tipo_venta || 'nuevo',
    fecha: row.fecha,
    notas: row.notas || '',
  }
}

function clienteToDB(c) {
  return {
    nombre: c.nombre,
    ticket: c.ticket || null,
    avatar: c.avatar || null,
    fuente: c.fuente,
    tipo_inbound: c.tipoInbound || null,
    setter: c.setter || null,
    closer: c.closer || null,
    coach_renovacion: c.coachRenovacion || null,
    facturado: Number(c.facturado) || 0,
    recolectado: Number(c.recolectado) || 0,
    metodo_pago: c.metodoPago || null,
    tipo_venta: c.tipoVenta || 'nuevo',
    fecha: c.fecha,
    notas: c.notas || null,
  }
}

function inversionFromDB(row) {
  return { id: row.id, canal: row.canal, importe: row.importe, fecha: row.fecha, notas: row.notas || '' }
}

function inversionToDB(i) {
  return { canal: i.canal, importe: Number(i.importe) || 0, fecha: i.fecha, notas: i.notas || null }
}

function gastoFromDB(row) {
  return { id: row.id, concepto: row.concepto, categoria: row.categoria, importe: row.importe, fecha: row.fecha }
}

function gastoToDB(g) {
  return { concepto: g.concepto, categoria: g.categoria, importe: Number(g.importe) || 0, fecha: g.fecha }
}

export function useSupabaseStore(session) {
  const [data, setData] = useState({ clientes: [], inversiones: [], gastos: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const channelsRef = useRef([])

  useEffect(() => {
    if (!session) return
    let cancelled = false

    async function loadAll() {
      setLoading(true)
      setError(null)
      const [c, i, g] = await Promise.all([
        supabase.from('clientes').select('*').order('fecha', { ascending: false }),
        supabase.from('inversiones').select('*').order('fecha', { ascending: false }),
        supabase.from('gastos').select('*').order('fecha', { ascending: false }),
      ])
      if (cancelled) return
      if (c.error || i.error || g.error) {
        setError(c.error?.message || i.error?.message || g.error?.message || 'Error cargando datos')
        setLoading(false)
        return
      }
      setData({
        clientes: c.data.map(clienteFromDB),
        inversiones: i.data.map(inversionFromDB),
        gastos: g.data.map(gastoFromDB),
      })
      setLoading(false)
    }

    loadAll()

    const chClientes = supabase
      .channel('public:clientes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'clientes' }, () => loadAll())
      .subscribe()

    const chInversiones = supabase
      .channel('public:inversiones')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inversiones' }, () => loadAll())
      .subscribe()

    const chGastos = supabase
      .channel('public:gastos')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'gastos' }, () => loadAll())
      .subscribe()

    channelsRef.current = [chClientes, chInversiones, chGastos]

    return () => {
      cancelled = true
      channelsRef.current.forEach(ch => supabase.removeChannel(ch))
      channelsRef.current = []
    }
  }, [session])

  const addCliente = useCallback(async (cliente) => {
    const payload = { ...clienteToDB(cliente), created_by: session?.user?.id }
    const { error } = await supabase.from('clientes').insert(payload)
    if (error) setError(error.message)
  }, [session])

  const updateCliente = useCallback(async (id, patch) => {
    const { error } = await supabase.from('clientes').update(clienteToDB(patch)).eq('id', id)
    if (error) setError(error.message)
  }, [])

  const deleteCliente = useCallback(async (id) => {
    const { error } = await supabase.from('clientes').delete().eq('id', id)
    if (error) setError(error.message)
  }, [])

  const addInversion = useCallback(async (inv) => {
    const payload = { ...inversionToDB(inv), created_by: session?.user?.id }
    const { error } = await supabase.from('inversiones').insert(payload)
    if (error) setError(error.message)
  }, [session])

  const deleteInversion = useCallback(async (id) => {
    const { error } = await supabase.from('inversiones').delete().eq('id', id)
    if (error) setError(error.message)
  }, [])

  const addGasto = useCallback(async (gasto) => {
    const payload = { ...gastoToDB(gasto), created_by: session?.user?.id }
    const { error } = await supabase.from('gastos').insert(payload)
    if (error) setError(error.message)
  }, [session])

  const deleteGasto = useCallback(async (id) => {
    const { error } = await supabase.from('gastos').delete().eq('id', id)
    if (error) setError(error.message)
  }, [])

  const exportJSON = useCallback(() => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `panel-ceo-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [data])

  return {
    data,
    loading,
    error,
    clearError: () => setError(null),
    addCliente, updateCliente, deleteCliente,
    addInversion, deleteInversion,
    addGasto, deleteGasto,
    exportJSON,
  }
}
