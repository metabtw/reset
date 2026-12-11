import type { ReactNode } from 'react'
import { Activity } from 'lucide-react'
import { missing } from '@/lib/tracking'

export function PageTitle({title,subtitle,action}:{title:string;subtitle?:string;action?:ReactNode}) {
  return <div className="page-heading"><div><h1>{title}</h1>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>
}
export function Empty({children=missing}:{children?:ReactNode}) {
  return <div className="empty"><Activity size={22}/><p>{children}</p></div>
}
export function Ring({percent}:{percent:number|null}) {
  return <div className="progress-ring" role="img" aria-label={percent===null?'Tamamlanma verisi yok':`Yüzde ${percent} tamamlandı`}>
    <svg viewBox="0 0 140 140" aria-hidden="true"><circle className="ring-track" cx="70" cy="70" r="60"/><circle className="ring-fill" cx="70" cy="70" r="60" pathLength="100" strokeDasharray={`${percent??0} 100`} transform="rotate(-90 70 70)"/></svg>
    <span><strong>{percent===null?'—':percent}<small>{percent!==null&&'%'}</small></strong><small>{percent===null?'VERİ YOK':'TAMAMLANDI'}</small></span>
  </div>
}
