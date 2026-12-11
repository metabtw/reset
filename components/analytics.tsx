'use client'
import { useState } from 'react'
import { useLife } from './shell'
import { TrendChart } from './charts'
import { Button } from './ui/button'
import { PageTitle } from './page-parts'
import { dateLabel,dayList,formatNumber,shift } from '@/lib/tracking'
import { domainSeries,mean,seriesDay } from '@/lib/analytics'

export function Analytics() {
  const {data,profile,today,navigate}=useLife()
  const [window,setWindow]=useState<number|'custom'>(7)
  const [start,setStart]=useState(shift(today,-6))
  const [end,setEnd]=useState(today)
  const [compare,setCompare]=useState(false)
  const [compareStart,setCompareStart]=useState(shift(today,-13))
  const [compareEnd,setCompareEnd]=useState(shift(today,-7))
  const [tab,setTab]=useState('overview')
  const [selected,setSelected]=useState('completion')
  const days=dayList(window==='custom'?start:shift(today,1-window),window==='custom'?end:today)
  const other=compare?dayList(compareStart,compareEnd):[]
  const metrics = [...Object.entries(domainSeries).map(([key,label])=>({key,label,color:'#d4f7a3',unit:key==='sleep'||key==='wake'||key==='recovered'?'dk':key==='completion'?'%':key==='savings'?'₺':key==='reading'?'sayfa':''})),...data.parameters.filter(p=>!p.private&&['boolean','integer','decimal','duration','counter','percentage','rating','measurement','currency'].includes(p.kind)).map(p=>({key:p.id,label:p.name,color:p.color,unit:p.unit}))]
  const interesting=['weight','water','screen','cigarettes','calories'].map(key=>data.parameters.find(p=>p.template===key&&!p.private)?.id)
  const chosen=tab==='overview'?metrics.filter(m=>[...interesting,'sleep','wake','savings','recovered','reading','workout','completion','mood','energy'].includes(m.key)):metrics.filter(m=>m.key===selected)
  const screen=data.parameters.find(p=>p.template==='screen'&&!p.private)
  const current=screen?mean(dayList(shift(today,-6),today).map(d=>seriesDay(data,profile,screen.id,d))):null
  const previous=screen?mean(dayList(shift(today,-13),shift(today,-7)).map(d=>seriesDay(data,profile,screen.id,d))):null
  const delta=current!==null&&previous!==null?current-previous:null
  return <>
    <PageTitle title="Analiz" subtitle="Kayıtlarından oluşan eğilimleri ve dönemleri karşılaştır." action={<Button variant="outline" onClick={()=>navigate('settings/privacy')}>Verileri dışa aktar</Button>}/>
    <section className="card panel form-stack">
      <div className="chip-row">{([1,7,30,90,'custom'] as const).map(n=><Button key={n} variant={window===n?'default':'outline'} onClick={()=>setWindow(n)}>{n==='custom'?'Özel aralık':n===1?'Bugün':'Son '+n+' gün'}</Button>)}</div>
      {window==='custom'&&<div className="form-grid"><label>Başlangıç<input type="date" value={start} max={end} onChange={e=>setStart(e.target.value)}/></label><label>Bitiş<input type="date" value={end} min={start} onChange={e=>setEnd(e.target.value)}/></label></div>}
      <label className="check-label"><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> İkinci dönemle karşılaştır</label>
      {compare&&<div className="form-grid"><label>İkinci dönem başlangıcı<input type="date" value={compareStart} max={compareEnd} onChange={e=>setCompareStart(e.target.value)}/></label><label>İkinci dönem bitişi<input type="date" value={compareEnd} min={compareStart} onChange={e=>setCompareEnd(e.target.value)}/></label></div>}
    </section>
    <section className="card panel spaced"><h2>Haftalık özet</h2><p className="muted">{delta===null?'Ekran süresi karşılaştırması için her iki haftada da kayıt gerekli.':delta===0?'Kayıtlı günlerde ortalama ekran süren geçen haftayla aynı.':`Kayıtlı günlerde ortalama ekran süren geçen haftaya göre ${formatNumber(Math.abs(delta))} dakika ${delta<0?'azaldı':'arttı'}.`}</p></section>
    <div className="chip-row spaced"><Button variant={tab==='overview'?'default':'outline'} onClick={()=>setTab('overview')}>Genel bakış</Button><Button variant={tab==='custom'?'default':'outline'} onClick={()=>setTab('custom')}>Parametre analizi</Button></div>
    {tab==='custom'&&<label className="spaced">Ölçüm<select value={selected} onChange={e=>setSelected(e.target.value)}>{metrics.map(m=><option key={m.key} value={m.key}>{m.label}</option>)}</select></label>}
    <div className="page-grid two spaced">{chosen.map(m=>{
      const count=Math.max(days.length,other.length)
      const points=Array.from({length:count},(_,i)=>({label:compare?String(i+1):dateLabel(days[i],'d MMM'),value:days[i]?seriesDay(data,profile,m.key,days[i]):null,compare:other[i]?seriesDay(data,profile,m.key,other[i]):null}))
      const avg=mean(points.map(p=>p.value))
      const otherAvg=mean(points.map(p=>p.compare))
      return <section key={m.key} className="card panel"><h2>{m.label}</h2><p className="muted">{avg===null?'Henüz veri girilmedi':`Ortalama ${formatNumber(avg)} ${m.unit}`}{compare&&otherAvg!==null?` · İkinci dönem ${formatNumber(otherAvg)} ${m.unit}`:''}</p><TrendChart points={points} compare={compare} color={m.color} unit={m.unit} bars={['workout','completion','reading'].includes(m.key)}/></section>
    })}</div>
  </>
}
