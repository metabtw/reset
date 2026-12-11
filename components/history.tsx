'use client'
import { useState } from 'react'
import { addMonths,endOfMonth,endOfWeek,format,parseISO,startOfMonth,startOfWeek } from 'date-fns'
import { ChevronLeft,ChevronRight,Plus } from 'lucide-react'
import { useLife } from './shell'
import { Button } from './ui/button'
import { Empty,PageTitle } from './page-parts'
import { aggregate,dailyProgress,dateLabel,dayList,dayStatus,derivedParameter,formatValue,observations,ruleAt,scheduled,shift } from '@/lib/tracking'
import { documentNames } from './document-form'
import { getIcon } from './icons'
import { weekdays } from '@/lib/catalog'
import type { DomainDocument,Entry,Parameter } from '@/lib/schema'

export const statusNames={complete:'Tamamlandı',partial:'Kısmen tamamlandı',incomplete:'Tamamlanmadı',unscheduled:'Planlanmadı',missing:'Veri yok',recorded:'Kayıt var'}
export function EntryRows({entries}:{entries:Entry[]}) {
  const {data,open,profile}=useLife()
  return entries.length?<>{[...entries].sort((a,b)=>b.date.localeCompare(a.date)||(b.timestamp??'').localeCompare(a.timestamp??'')).map(e=>{
    const p=data.parameters.find(p=>p.id===e.parameterId)
    if(!p)return null
    return <button className="list-row item-button" key={e.id} onClick={()=>open({parameter:p,entry:e,date:e.date})}><span>{p.name}<small>{dateLabel(e.date)} {e.timestamp&&' · '+new Intl.DateTimeFormat('tr-TR',{hour:'2-digit',minute:'2-digit',timeZone:profile.timezone}).format(new Date(e.timestamp))}</small></span><strong>{formatValue(e.value,p.unit)}</strong></button>
  })}</>:<Empty/>
}
export function DocRows({records}:{records:DomainDocument[]}) {
  const {open}=useLife()
  return records.length?<>{[...records].sort((a,b)=>b.date.localeCompare(a.date)).map(d=><button className="list-row item-button" key={d.id} onClick={()=>open({kind:d.kind,document:d,date:d.date})}>
    <span>{'title'in d.data?d.data.title:documentNames[d.kind]}<small>{dateLabel(d.date)}{d.kind==='sleep'&&d.data.nap?' · Gündüz uykusu':''}{d.kind==='reading'?' · '+d.data.pages+' sayfa':''}{d.kind==='book'?' · '+d.data.author:''}</small></span><ChevronRight size={17}/></button>)}</>:<Empty/>
}

export function ParameterRows({parameters,day}:{parameters:Parameter[];day:string}) {
  const {data,open}=useLife()
  return parameters.length?<>{parameters.map(p=>{
    const Icon=getIcon(p.icon)
    const value=aggregate(observations(data,p).filter(e=>e.date===day),p.aggregation)
    const status=dayStatus(data,p,day)
    const content=<><span className="row-actions"><Icon size={17} style={{color:p.color}}/><span>{p.name}<small className={'status-'+status}>{statusNames[status]}</small></span></span><b>{formatValue(value,p.unit)}</b></>
    return derivedParameter(p)?<div className="list-row" key={p.id}>{content}</div>:<button className="list-row item-button" key={p.id} onClick={()=>open({parameter:p,date:day})}>{content}</button>
  })}</>:<Empty>Bu görünümde parametre yok.</Empty>
}

export function Calendar() {
  const {data,today,open}=useLife()
  const [day,setDay]=useState(today)
  const [mode,setMode]=useState<'month'|'week'|'day'>('month')
  const visible=data.parameters.filter(p=>!p.private&&p.start<=day&&(!p.archivedOn||day<p.archivedOn))
  const docs=data.documents.filter(d=>d.kind!=='urge'&&d.date===day)
  const entries=data.entries.filter(e=>e.date===day&&data.parameters.some(p=>p.id===e.parameterId&&!p.private))
  const current=parseISO(day)
  const start=mode==='month'?startOfWeek(startOfMonth(current),{weekStartsOn:1}):startOfWeek(current,{weekStartsOn:1})
  const end=mode==='month'?endOfWeek(endOfMonth(current),{weekStartsOn:1}):endOfWeek(current,{weekStartsOn:1})
  const days=mode==='day'?[day]:dayList(format(start,'yyyy-MM-dd'),format(end,'yyyy-MM-dd'))
  const move=(delta:number)=>setDay(mode==='month'?format(addMonths(current,delta),'yyyy-MM-dd'):shift(day,delta*(mode==='week'?7:1)))
  return <>
    <PageTitle title="Takvim" subtitle="Bugünkü veya geçmiş kayıtlarını görüntüle ve düzenle." action={<Button onClick={()=>open({date:day})}><Plus size={17}/> Veri Gir</Button>}/>
    <div className="page-grid two">
      <section className="card panel form-stack"><div className="chip-row">{([['day','Gün'],['week','Hafta'],['month','Ay']] as const).map(([key,label])=><Button key={key} variant={mode===key?'default':'outline'} onClick={()=>setMode(key)}>{label}</Button>)}<Button variant="ghost" onClick={()=>setDay(today)}>Bugün</Button></div>
        <div className="card-title"><button className="icon-button" aria-label="Önceki dönem" onClick={()=>move(-1)}><ChevronLeft size={20}/></button><h2>{dateLabel(day,mode==='month'?'MMMM yyyy':'d MMMM yyyy')}</h2><button className="icon-button" aria-label="Sonraki dönem" onClick={()=>move(1)}><ChevronRight size={20}/></button></div>
        {mode!=='day'&&<div className="calendar-grid">{[1,2,3,4,5,6,0].map(i=><span className="calendar-label" key={i}>{weekdays[i]}</span>)}</div>}
        <div className={mode==='day'?'':'calendar-grid'}>{days.map(date=>{
          const score=dailyProgress(data,date)
          const recorded=data.entries.some(e=>e.date===date&&data.parameters.some(p=>p.id===e.parameterId&&!p.private))
          const dayDocs=data.documents.filter(d=>d.date===date&&!['urge','book','plan','exercise','product'].includes(d.kind))
          const indicator=recorded&&score.total?`%${score.percent}`:recorded||dayDocs.length?'●':score.total?'·':''
          return <button key={date} aria-label={dateLabel(date,'d MMMM yyyy')} aria-pressed={date===day} className={`calendar-cell ${date===day?'active':''} ${date.slice(0,7)!==day.slice(0,7)?'muted':''}`} onClick={()=>setDay(date)}>{dateLabel(date,'d')}<small>{indicator}</small></button>
        })}</div>
      </section>
      <section className="card panel"><div className="card-title"><h2>{dateLabel(day)}</h2><span className="muted">Günlük kayıtlar</span></div><EntryRows entries={entries}/>{docs.length>0&&<DocRows records={docs}/>}</section>
    </div>
    <section className="card panel spaced"><h2>Plan ve tamamlanma durumu</h2><ParameterRows parameters={visible.filter(p=>p.scored||p.routine)} day={day}/></section>
  </>
}

export function Habits() {
  const {data,today,navigate}=useLife()
  const [mode,setMode]=useState<'today'|'all'>('today')
  const all=data.parameters.filter(p=>(p.scored||p.routine)&&!p.private&&!p.archivedOn)
  const parameters=mode==='all'?all:all.filter(p=>scheduled(p,ruleAt(data.rules,p.id,today),today))
  return <><PageTitle title="Alışkanlıklar" subtitle="Planlı rutinlerini ve günün tamamlanma durumunu gör." action={<Button variant="outline" onClick={()=>navigate('settings/parameters')}>Rutinleri yönet</Button>}/><section className="card panel form-stack">
    <div className="chip-row"><Button variant={mode==='today'?'default':'outline'} onClick={()=>setMode('today')}>Bugün planlananlar</Button><Button variant={mode==='all'?'default':'outline'} onClick={()=>setMode('all')}>Tümü</Button></div>
    <ParameterRows parameters={parameters} day={today}/>
  </section></>
}
