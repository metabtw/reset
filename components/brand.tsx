import { RotateCcw } from 'lucide-react'

export function Brand({ compact = false }: { compact?: boolean }) {
  return <div className="brand"><span className="brand-mark"><RotateCcw size={20} strokeWidth={2.6} /></span>{!compact && <div><b>RESET<span>.</span></b><small>PERSONAL LIFE OS</small></div>}</div>
}
