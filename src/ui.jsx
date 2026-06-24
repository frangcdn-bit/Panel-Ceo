import React from 'react'

export function Card({ children, className = '' }) {
  return (
    <div className={`bg-panel border border-line rounded-2xl ${className}`}>
      {children}
    </div>
  )
}

export function StatCard({ label, value, sub, accent = 'gold', icon }) {
  const accents = {
    gold: 'text-gold',
    mint: 'text-mint',
    coral: 'text-coral',
    sky: 'text-sky',
    violet: 'text-violet',
  }
  return (
    <Card className="p-5 flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-[0.12em] text-muted font-medium">{label}</span>
        {icon}
      </div>
      <span className={`font-display text-3xl tabular ${accents[accent]}`}>{value}</span>
      {sub && <span className="text-xs text-muted">{sub}</span>}
    </Card>
  )
}

export function Field({ label, children, className = '' }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
    </label>
  )
}

const inputBase = "bg-panel2 border border-line rounded-lg px-3 py-2 text-sm text-[#E7E9EE] placeholder:text-muted/60 focus-ring transition-colors focus:border-gold/50"

export function Input(props) {
  return <input {...props} className={`${inputBase} ${props.className || ''}`} />
}

export function Select({ children, ...props }) {
  return (
    <select {...props} className={`${inputBase} ${props.className || ''}`}>
      {children}
    </select>
  )
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  const variants = {
    primary: 'bg-gold text-ink hover:bg-gold/90 font-semibold',
    ghost: 'bg-transparent text-[#E7E9EE] border border-line hover:border-gold/50 hover:bg-panel2',
    danger: 'bg-transparent text-coral border border-coral/30 hover:bg-coral/10',
  }
  return (
    <button
      {...props}
      className={`px-4 py-2 rounded-lg text-sm transition-colors focus-ring ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  )
}

export function Badge({ children, tone = 'default' }) {
  const tones = {
    default: 'bg-panel2 text-muted border-line',
    gold: 'bg-gold/10 text-gold border-gold/30',
    mint: 'bg-mint/10 text-mint border-mint/30',
    coral: 'bg-coral/10 text-coral border-coral/30',
    sky: 'bg-sky/10 text-sky border-sky/30',
    violet: 'bg-violet/10 text-violet border-violet/30',
  }
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${tones[tone]}`}>
      {children}
    </span>
  )
}

export function Modal({ open, onClose, title, children, wide = false }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-4 overflow-y-auto">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative bg-panel border border-line rounded-2xl p-6 w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} my-8 shadow-2xl`}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display text-xl text-[#E7E9EE]">{title}</h3>
          <button onClick={onClose} className="text-muted hover:text-[#E7E9EE] text-xl leading-none focus-ring rounded">×</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function EmptyState({ title, sub, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center gap-3">
      <span className="font-display text-lg text-[#E7E9EE]">{title}</span>
      <span className="text-sm text-muted max-w-sm">{sub}</span>
      {action}
    </div>
  )
}
