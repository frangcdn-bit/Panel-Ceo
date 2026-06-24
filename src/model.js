export const FUENTES = [
  { id: 'boca_a_boca', label: 'Boca a boca' },
  { id: 'google', label: 'Google' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'inbound_ig', label: 'Inbound Instagram' },
  { id: 'fb_ads', label: 'Facebook / Meta Ads' },
  { id: 'follow_up', label: 'Follow up' },
  { id: 'follow_me_ads', label: 'Follow Me Ads' },
]

export const TIPO_INBOUND = [
  { id: 'mensaje', label: 'Mensaje directo' },
  { id: 'foto', label: 'Foto / Story' },
  { id: 'comentario', label: 'Comentario' },
  { id: 'na', label: 'No aplica' },
]

export const METODOS_PAGO = [
  { id: 'transferencia', label: 'Transferencia' },
  { id: 'stripe', label: 'Stripe' },
  { id: 'wise', label: 'Wise' },
  { id: 'hotmart', label: 'Hotmart' },
]

export const TIPO_VENTA = [
  { id: 'nuevo', label: 'Cliente nuevo' },
  { id: 'renovacion', label: 'Renovación' },
  { id: 'suscripcion', label: 'Suscripción mensual' },
]

export const AVATARES = [
  { id: 'perdida_grasa', label: 'Pérdida de grasa' },
  { id: 'inflamacion', label: 'Inflamación' },
  { id: 'menopausia', label: 'Menopausia' },
  { id: 'digestivo', label: 'Digestivo' },
  { id: 'sop', label: 'SOP' },
  { id: 'otros', label: 'Otros' },
]

export const ENTRENADORES = [
  { id: 'raquel', nombre: 'Raquel' },
  { id: 'arancha', nombre: 'Arancha' },
  { id: 'alex', nombre: 'Alex' },
  { id: 'tamara', nombre: 'Tamara' },
  { id: 'alejandro', nombre: 'Alejandro' },
  { id: 'iria', nombre: 'Iria (Psicóloga)' },
  { id: 'patrick', nombre: 'Patrick' },
]

export const CLOSERS = [
  { id: 'naya', nombre: 'Nahia', rate: 0.10 },
  { id: 'gianni', nombre: 'Gianni', rate: 0.10 },
  { id: 'alexey', nombre: 'Alexey', rate: 0.10 },
  { id: 'chris', nombre: 'Cris', rate: 0.10 },
  { id: 'miroslav', nombre: 'Miroslav', rate: 0.10 },
  { id: 'fran', nombre: 'Fran', rate: 0.10 },
]

export const COACHES_RENOVACION = [
  { id: 'coach_alex', nombre: 'Alex' },
  { id: 'coach_raquel', nombre: 'Raquel' },
  { id: 'coach_patri', nombre: 'Patri' },
  { id: 'coach_alaitz', nombre: 'Alaitz' },
  { id: 'coach_arancha', nombre: 'Arancha' },
  { id: 'coach_gonzalo', nombre: 'Gonzalo' },
  { id: 'coach_tamara', nombre: 'Tamara' },
]

export const BONO_RENOVACION = 20

export const SETTERS = [
  { id: 'sara', nombre: 'Sara', rate: 0.05 },
  { id: 'mariana', nombre: 'Mariana', rate: 0.05 },
  { id: 'oriana', nombre: 'Oriana', rate: 0.05 },
  { id: 'tamara_castro', nombre: 'Tamara Castro', rate: 0.05 },
]

export const COO = { id: 'cris', nombre: 'Cris' }

export const TRAMOS_COO = [
  { min: 0.30, max: 0.40, rate: 0.01, label: '30%–40% recolectado' },
  { min: 0.40, max: 0.50, rate: 0.02, label: '40%–50% recolectado' },
  { min: 0.50, max: Infinity, rate: 0.03, label: '>50% recolectado' },
]

export function calcularTramoCOO(facturado, recolectado) {
  if (!facturado || facturado <= 0) return { rate: 0, label: 'Sin facturación', pct: 0 }
  const pct = recolectado / facturado
  if (pct < 0.30) return { rate: 0, label: 'Por debajo del 30% — sin comisión', pct }
  const tramo = TRAMOS_COO.find(t => pct >= t.min && pct < t.max) || TRAMOS_COO[TRAMOS_COO.length - 1]
  return { rate: tramo.rate, label: tramo.label, pct }
}

export const MANO_DERECHA = { id: 'patri', nombre: 'Patri', rol: 'Administración, jefa de entrenadores y control de la empresa' }

export const CATEGORIAS_GASTO = [
  { id: 'equipo', label: 'Equipo (closers, setters, entrenadores)' },
  { id: 'software', label: 'Software / Herramientas' },
  { id: 'ads', label: 'Publicidad' },
  { id: 'oficina', label: 'Oficina / Local' },
  { id: 'otros', label: 'Otros' },
]

export const CANALES_ADS = [
  { id: 'meta', label: 'Meta (Facebook/Instagram)' },
  { id: 'google', label: 'Google Ads' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'otros', label: 'Otros' },
]

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}

export function fmtEUR(n) {
  const v = Number(n) || 0
  return v.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
}

export function fmtPct(n) {
  return `${(Number(n) * 100).toFixed(1)}%`
}

export function nombreById(list, id) {
  return list.find(x => x.id === id)?.nombre || '—'
}

export function labelById(list, id) {
  return list.find(x => x.id === id)?.label || '—'
}
