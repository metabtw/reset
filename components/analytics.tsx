'use client'

import { useState } from 'react'
import { useLife } from './shell'
import { TrendChart } from './charts'
import { Button } from './ui/button'
import { Empty,PageTitle } from './page-parts'
import { categoryNames } from '@/lib/catalog'
import { measurementUnit } from '@/lib/measurements'
import { dateLabel,dayList,formatNumber,parameterEnabled,parameterPrivate,ruleAt,shift } from '@/lib/tracking'
import { domainSeries,mean,seriesDay } from '@/lib/analytics'
import type { Data,Profile } from '@/lib/schema'

const counts=['workout','completion','reading']
const windows=[1,7,30,90,'custom'] as const
const unitForDomain:Record<string,string>={
  sleep:'dk',wakeOffset:'dk',recovered:'dk',completion:'%',savings:'₺',reading:'sayfa',workout:'adet',
}
const domainModules:Record<string,Profile['modules'][number]>={
  sleep:'sleep',wake:'sleep',wakeOffset:'sleep',recovered:'digital-detox',savings:'smoking',
  reading:'reading',workout:'fitness',mood:'journal',energy:'journal',
}

function summarizeWeek(data:Data,profile:Profile,today:string) {
  const dates=dayList(shift(today,-6),today)
  const before=dayList(shift(today,-13),shift(today,-7))
  const screen=data.parameters.find(p=>p.template==='screen'&&!parameterPrivate(p)&&parameterEnabled(p,profile))
  const water=data.parameters.find(p=>p.template==='water'&&!parameterPrivate(p)&&parameterEnabled(p,profile))
  const metrics=[
    {id:screen?.id,label:'ekran süresi',unit:'dk'},
    {id:profile.modules.includes('sleep')?'sleep':undefined,label:'gece uykusu',unit:'dk'},
    {id:water?.id,label:'su tüketimi',unit:'ml'},
    {id:'completion',label:'rutin tamamlama oranı',unit:'yüzde puan'},
  ]
  return metrics.flatMap(({id,label,unit})=>{
    if(!id)return []
    const last=before.map(d=>seriesDay(data,profile,id,d))
    const thisWeek=dates.map(d=>seriesDay(data,profile,id,d))
    const old=mean(last)
    const current=mean(thisWeek)
    if(old===null||current===null)return []
    const delta=Math.round((current-old)*10)/10
    const message=delta===0?'önceki haftayla aynı':`önceki haftaya göre ${formatNumber(Math.abs(delta))} ${unit} ${delta<0?'azaldı':'arttı'}`
    return [`Kayıtlı günlerde ortalama ${label} ${message}. (${thisWeek.filter(v=>v!==null).length} ve ${last.filter(v=>v!==null).length} kayıtlı gün)`]
  })
}

export function Analytics() {
  const {data,profile,today,navigate}=useLife()
  const [duration,setDuration]=useState<typeof windows[number]>(7)
  const [start,setStart]=useState(shift(today,-6))
  const [end,setEnd]=useState(today)
  const [compare,setCompare]=useState(false)
  const [compareStart,setCompareStart]=useState(shift(today,-13))
  const [compareEnd,setCompareEnd]=useState(shift(today,-7))
  const [scope,setScope]=useState('overview')
  const [selected,setSelected]=useState('completion')
  const days=dayList(duration==='custom'?start:shift(today,1-duration),duration==='custom'?end:today)
  const other=compare?dayList(compareStart,compareEnd):[]
  const parameters=data.parameters.filter(p=>!parameterPrivate(p)&&parameterEnabled(p,profile)&&
    (['boolean','integer','decimal','duration','counter','percentage','rating','measurement','currency'].includes(p.kind)||p.aggregation==='count'))
  const domainMetrics=Object.entries(domainSeries).filter(([key])=>!domainModules[key]||profile.modules.includes(domainModules[key]))
    .map(([key,label])=>({key,label,color:'#d4f7a3',unit:unitForDomain[key]??'',group:domainModules[key]??'genel',factor:1,overview:true,parameter:undefined}))
  const metrics=[...domainMetrics,...parameters.map(parameter=>{
    const measurement=measurementUnit(parameter.unit,profile.units)
    return {key:parameter.id,label:parameter.name,color:parameter.color,unit:measurement.label,factor:measurement.factor,
      group:parameter.category,overview:['weight','water','screen','cigarettes','calories'].includes(parameter.template??''),parameter}
  })]
  const grouped=Array.from(new Set(metrics.map(m=>m.group))).sort((a,b)=>a.localeCompare(b,'tr'))
  const chosen=metrics.filter(m=>scope==='overview'?m.overview:scope==='custom'?m.key===selected:m.group===scope)
  const summary=summarizeWeek(data,profile,today)

  return <>
    <PageTitle title="Analiz" subtitle="Kayıtlarından oluşan eğilimleri ve dönemleri karşılaştır." action={<Button variant="outline" onClick={()=>navigate('settings/privacy')}>Verileri dışa aktar</Button>}/>
    <section className="card panel form-stack">
      <div className="chip-row">{windows.map(n=><Button key={n} aria-pressed={duration===n} variant={duration===n?'default':'outline'} onClick={()=>setDuration(n)}>{n==='custom'?'Özel aralık':n===1?'Bugün':'Son '+n+' gün'}</Button>)}</div>
      {duration==='custom'&&<div className="form-grid">
        <label>Başlangıç<input type="date" value={start} max={end} onChange={e=>setStart(e.target.value||start)}/></label>
        <label>Bitiş<input type="date" value={end} min={start} onChange={e=>setEnd(e.target.value||end)}/></label>
      </div>}
      <label className="check-label"><input type="checkbox" checked={compare} onChange={e=>setCompare(e.target.checked)}/> İkinci dönemle karşılaştır</label>
      {compare&&<div className="form-grid">
        <label>İkinci dönem başlangıcı<input type="date" value={compareStart} max={compareEnd} onChange={e=>setCompareStart(e.target.value||compareStart)}/></label>
        <label>İkinci dönem bitişi<input type="date" value={compareEnd} min={compareStart} onChange={e=>setCompareEnd(e.target.value||compareEnd)}/></label>
      </div>}
      {(!days.length||(compare&&!other.length))&&<p role="alert" className="error">Başlangıç tarihi bitişten sonra olamaz.</p>}
    </section>
    <section className="card panel spaced form-stack"><h2>Haftalık özet</h2>
      {summary.length?<ul className="summary-list">{summary.map(message=><li key={message}>{message}</li>)}</ul>
        :<p className="muted">Karşılaştırma için her iki haftada da ölçüm gerekli.</p>}
    </section>
    <label className="spaced">Analiz görünümü<select value={scope} onChange={e=>setScope(e.target.value)}>
      <option value="overview">Genel bakış</option><option value="custom">Tek parametre</option>
      {grouped.map(group=><option key={group} value={group}>{categoryNames[group as keyof typeof categoryNames]??group}</option>)}
    </select></label>
    {scope==='custom'&&<label className="spaced">Ölçüm<select value={selected} onChange={e=>setSelected(e.target.value)}>{metrics.map(m=><option key={m.key} value={m.key}>{m.label}</option>)}</select></label>}
    {!chosen.length&&<Empty>Bu görünümde takip yok.</Empty>}
    <div className="page-grid two spaced">{chosen.map(metric=>{
      const {key,label,color,unit,factor,parameter}=metric
      const numeric=(day:string|undefined)=>{
        const value=day?seriesDay(data,profile,key,day):null
        return value===null?null:value*factor
      }
      const count=Math.max(days.length,other.length)
      const points=Array.from({length:count},(_,i)=>{
        const d=days[i]
        const comparison=other[i]
        const target=d&&parameter?ruleAt(data.rules,parameter.id,d):null
        return {
          label:compare?String(i+1):dateLabel(d,'d MMM'),value:numeric(d),compare:numeric(comparison),
          target:!compare&&target?.period==='daily'&&target.target!==null?target.target*factor:null,
          upper:!compare&&target?.period==='daily'&&target.operator==='between'&&target.upper!==null?target.upper*factor:null,
          date:d?dateLabel(d,'d MMM'):undefined,compareDate:comparison?dateLabel(comparison,'d MMM'):undefined,
        }
      })
      const format=(v:number)=>key==='wake'?String(Math.floor(v/60)).padStart(2,'0')+':'+String(Math.round(v)%60).padStart(2,'0')
        :formatNumber(v)+(unit?' '+unit:'')
      const avg=mean(points.map(p=>p.value))
      const comparisonAverage=mean(points.map(p=>p.compare))
      return <section key={key} className="card panel"><h2>{label}</h2>
        <p className="muted">{avg===null?'Henüz veri girilmedi':'Ortalama '+format(avg)}{compare&&comparisonAverage!==null?' · İkinci dönem '+format(comparisonAverage):''}</p>
        <TrendChart points={points} compare={compare} color={color} unit={unit} bars={counts.includes(key)} valueFormat={key==='wake'?format:undefined} autoScale={parameter?.template==='weight'||key==='wake'}/>
      </section>
    })}</div>
  </>
}
