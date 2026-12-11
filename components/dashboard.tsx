'use client'
import { useState,type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDownRight, ArrowRight, CalendarDays, Check, ChevronRight, Droplet, Flag, Moon, Plus, Settings2, Smartphone, Sun, Trophy, Weight } from 'lucide-react'
import { useLife } from './shell'
import { Button } from './ui/button'
import { Empty, Ring } from './page-parts'
import { TrendChart } from './charts'
import { parameterPrivate, aggregate,dailyProgress,dateLabel,dayList,dayStatus,derivedParameter,formatNumber,formatValue,missing,observations,parameterEnabled,program,ruleAt,scheduled,shift,sleepMinutes,timezoneHour } from '@/lib/tracking'
import { moduleNames,routineNames } from '@/lib/catalog'
import { routines, type Parameter } from '@/lib/schema'
import { getIcon,moduleIcons } from './icons'

export function Dashboard() {
  const {data,profile,today,demo,open,save,navigate,notice} = useLife()
  const [routine,setRoutine] = useState<(typeof routines)[number]>('morning')
  const reduce = useReducedMotion()
  const progress = program(profile,today)
  const score = dailyProgress(data,today)
  const visibleParameters = data.parameters.filter(p=>!p.archivedOn&&!parameterPrivate(p)&&parameterEnabled(p,profile))
  const metric = (key:string) => visibleParameters.find(p=>p.template===key&&p.pinned)
  const water = metric('water')
  const screen = metric('screen')
  const weight = metric('weight')
  const dayValue = (p:Parameter) => aggregate(observations(data,p).filter(e=>e.date===today),p.aggregation)
  const waterValue = water ? dayValue(water) : null
  const waterTarget = water ? ruleAt(data.rules,water.id,today)?.target : null
  const screenValue = screen ? dayValue(screen) : null
  const screenTarget = screen ? ruleAt(data.rules,screen.id,today)?.target : null
  const sleep = data.documents.filter(d=>d.kind==='sleep'&&d.date===today&&!d.data.nap)
  const minuteTotal = sleep.reduce((total,d)=>d.kind==='sleep'?total+sleepMinutes(d.data.onset,d.data.wake):total,0)
  const weightValue = weight ? dayValue(weight) : null
  const priorWeight = weight ? data.entries.filter(e=>e.parameterId===weight.id&&e.date<today).sort((a,b)=>b.date.localeCompare(a.date)||(b.timestamp??'').localeCompare(a.timestamp??''))[0]?.value : undefined
  const weightDelta = typeof weightValue === 'number' && typeof priorWeight === 'number' ? weightValue-priorWeight : null
  const routineParams = visibleParameters.filter(p=>p.routine===routine&&scheduled(p,ruleAt(data.rules,p.id,today),today)).sort((a,b)=>a.position-b.position)
  const days = dayList(shift(today,-6),today)
  const plan = data.documents.find(d=>d.kind==='plan'&&d.data.days.includes(new Date(today+'T12:00:00Z').getUTCDay()))
  const journal = data.documents.find(d=>d.kind==='journal'&&d.date===today)
  const records = data.entries.filter(e=>visibleParameters.some(p=>p.id===e.parameterId)).sort((a,b)=>b.date.localeCompare(a.date)||(b.timestamp??'').localeCompare(a.timestamp??'')).slice(0,4)
  const [wakeHour,wakeMinute] = profile.wake.split(':').map(Number)
  const [bedHour,bedMinute] = profile.bedtime.split(':').map(Number)
  const sleepTarget = (wakeHour*60+wakeMinute-bedHour*60-bedMinute+1440)%1440
  const hour=timezoneHour(profile.timezone)
  const greeting=demo?'Merhaba':hour<12?'Günaydın':hour<18?'Merhaba':'İyi akşamlar'
  const toggle = async (p:Parameter) => {
    const existing = data.entries.find(e=>e.parameterId===p.id&&e.date===today)
    try {
      if(p.kind!=='boolean') { open({parameter:p});return }
      await save({action:'entry',value:{id:existing?.id??crypto.randomUUID(),parameterId:p.id,date:today,timestamp:new Date().toISOString(),value:existing?.value!==true,note:existing?.note??''}})
    } catch(error) { notice(error instanceof Error?error.message:'Kayıt tamamlanamadı.') }
  }
  const statistics = [
    water&&{label:'Su Tüketimi',Icon:Droplet,color:'#78b9e8',value:typeof waterValue==='number'?formatNumber(waterValue):null,unit:'ml',note:waterTarget!=null?`Günlük hedef: ${formatNumber(waterTarget)} ml`:'Su kaydı',ratio:typeof waterValue==='number'&&waterTarget ? waterValue/waterTarget*100:null,click:()=>open({parameter:water})},
    profile.modules.includes('sleep')&&{label:'Uyku',Icon:Moon,color:'#b3b2ef',value:sleep.length?`${Math.floor(minuteTotal/60)} sa ${minuteTotal%60} dk`:null,unit:'',note:'Gece uykusu',ratio:sleep.length&&sleepTarget?minuteTotal/sleepTarget*100:null,click:()=>open({kind:'sleep'})},
    weight&&{label:'Vücut Ağırlığı',Icon:Weight,color:'#d4f7a3',value:typeof weightValue==='number'?formatNumber(profile.units==='imperial'?weightValue*2.20462262:weightValue):null,unit:profile.units==='imperial'?'lb':'kg',note:weightDelta===null?'Günlük ölçüm':`${weightDelta>0?'+':''}${formatNumber(profile.units==='imperial'?weightDelta*2.20462262:weightDelta)} ${profile.units==='imperial'?'lb':'kg'} önceki ölçüme göre`,ratio:null,click:()=>open({parameter:weight})},
    screen&&{label:'Ekran Süresi',Icon:Smartphone,color:'#e8bd8d',value:typeof screenValue==='number'?`${Math.floor(screenValue/60)} sa ${screenValue%60} dk`:null,unit:'',note:screenTarget!=null?`Günlük sınır: ${formatNumber(screenTarget)} dk`:'Toplam telefon süresi',ratio:typeof screenValue==='number'&&screenTarget?screenValue/screenTarget*100:null,click:()=>open({parameter:screen})},
  ].filter(item=>!!item)
  const cards:Record<string,ReactNode> = {
    program:<section className="hero card"><div className="hero-content">
      <span className="hero-kicker"><Flag size={14}/> DÖNÜŞÜM PROGRAMI</span>
      <h2>{profile.duration} Günlük Reset</h2><p>{progress.day===0?'Programın yakında başlıyor.':progress.remaining===0?'Programın tamamlandı.':`${progress.day}. günündesin. Kendi ritminde devam et.`}</p>
      <div className="hero-progress"><div><b>{progress.day}. gün <span>/ {profile.duration}</span></b><strong>%{progress.percent}</strong></div><div className="track"><motion.span initial={false} animate={{width:progress.percent+'%'}} transition={{duration:reduce?0:.45}}/></div><small>{progress.remaining} gün kaldı</small></div>
    </div></section>,
    habits:<section className="card completion"><div className="card-title"><h2>Günlük Tamamlama</h2><button className="icon-button" onClick={()=>navigate('habits')} aria-label="Alışkanlıkları aç"><ChevronRight size={19}/></button></div><Ring percent={score.percent}/><p>{score.percent===null?score.total?missing:'Bugün planlanan alışkanlık yok':<><strong>{score.completed} / {score.total}</strong> alışkanlık tamamlandı</>}</p></section>,
    metrics:<section className="metrics"><div className="section-heading"><h2>Öne Çıkan Takipler</h2><button className="text-button" onClick={()=>navigate('settings/parameters')}><Settings2 size={16}/> Düzenle</button></div><div className="metric-grid">
      {statistics.map(({label,Icon,color,value,unit,note,ratio,click})=><button key={label} onClick={click} className="card metric-card" style={{'--metric-color':color} as React.CSSProperties}>
        <span className="metric-top"><span className="metric-icon"><Icon size={19}/></span><Plus size={16}/></span><span className="metric-label">{label}</span>
        <span className={'metric-value '+(value===null?'metric-missing':'')}>{value??missing} {unit&&value!==null&&<small>{unit}</small>}</span>
        {ratio!==null?<span className="track metric-track"><span style={{width:Math.min(100,ratio)+'%'}}/></span>:label==='Vücut Ağırlığı'&&weightDelta!==null?<span className="metric-trend"><ArrowDownRight size={14}/> {note}</span>:null}
        {(label!=='Vücut Ağırlığı'||weightDelta===null)&&<span className="metric-note">{note}</span>}
      </button>)}
      {visibleParameters.filter(p=>p.pinned&&!['water','screen','weight'].includes(p.template??'')).sort((a,b)=>b.priority-a.priority||a.position-b.position).map(p=>{const Icon=getIcon(p.icon);const value=dayValue(p);return <button className="card metric-card" key={p.id} onClick={()=>derivedParameter(p)?navigate(p.category):open({parameter:p})} style={{'--metric-color':p.color} as React.CSSProperties}><span className="metric-top"><span className="metric-icon"><Icon size={19}/></span><Plus size={16}/></span><span className="metric-label">{p.name}</span><span className={'metric-value '+(value===null?'metric-missing':'')}>{formatValue(value,p.unit)}</span></button>})}
    </div></section>,
    routines:<section className="card routine-card panel"><div className="card-title"><h2>Günlük Rutinler</h2><button className="text-button" onClick={()=>navigate('habits')}>Tümünü gör <ChevronRight size={15}/></button></div>
      <div className="segmented">{routines.map(key=><button key={key} className={key===routine?'active':''} onClick={()=>setRoutine(key)} aria-pressed={key===routine}>{key==='morning'?<Sun size={15}/>:key==='evening'?<Moon size={15}/>:<Droplet size={15}/>} {routineNames[key]}</button>)}</div>
      {routineParams.map(p=>{const done=dayStatus(data,p,today)==='complete';return <button className="routine-row" key={p.id} onClick={()=>void toggle(p)} aria-pressed={done}><span className={'checkbox '+(done?'checked':'')}>{done&&<Check size={13} strokeWidth={3}/>}</span><span className={done?'crossed':''}>{p.name}</span>{p.reminder&&<small>{p.reminder}</small>}</button>})}
      {!routineParams.length&&<Empty>Bu zaman diliminde planlı rutin yok.</Empty>}
    </section>,
    trend:<section className="card panel trend-card"><div className="card-title"><h2>Haftalık Görünüm</h2><button className="text-button" onClick={()=>navigate('analytics')}>Analize git <ArrowRight size={15}/></button></div>
      <p className="muted">Son 7 gün · Alışkanlık tamamlama</p><TrendChart points={days.map(day=>({label:dateLabel(day,'EEE'),value:data.entries.some(e=>e.date===day&&!data.parameters.find(p=>p.id===e.parameterId)?.private)?dailyProgress(data,day).percent:null}))} unit="%" height={173}/></section>,
    workout:<section className="card panel"><div className="card-title"><h2>Bugünkü Antrenman</h2><button className="icon-button" onClick={()=>navigate('fitness')} aria-label="Fitness bölümünü aç"><ChevronRight size={18}/></button></div><p className="muted">{plan?.kind==='plan'?plan.data.title:'Bugün için antrenman planlanmadı.'}</p></section>,
    records:<section className="card panel"><div className="card-title"><h2>Son Kayıtlar</h2><Trophy size={18}/></div>{records.length?records.map(e=>{const p=visibleParameters.find(p=>p.id===e.parameterId)!;return <button className="list-row item-button" key={e.id} onClick={()=>open({parameter:p,entry:e})}><span>{p.name}<small>{dateLabel(e.date)}</small></span><b>{formatValue(e.value,p.unit)}</b></button>}):<Empty/>}{profile.badges&&progress.day&&progress.day%10===0?<p className="subtle-label">Program dönüm noktası · {progress.day} gün</p>:null}</section>,
    note:<section className="card panel"><div className="card-title"><h2>Günün Notu</h2><button className="icon-button" aria-label="Günlük notu düzenle" onClick={()=>open({kind:'journal',document:journal})}><Plus size={18}/></button></div><p className="muted">{journal?.kind==='journal'&&journal.data.note?journal.data.note:missing}</p></section>,
  }
  const order = [...profile.cards].sort((a,b)=>Number(b.pinned)-Number(a.pinned)).filter(card=>card.visible)
  return <>
    <div className="dashboard-heading"><div><div className="date-line"><CalendarDays size={16}/> {dateLabel(today,'d MMMM yyyy, EEEE')}</div><h1>{greeting}, {profile.name.split(' ')[0]}<span>.</span></h1><p>Bugünkü ilerlemeni ve planlı rutinlerini takip et.</p></div><Button variant="outline" className="dashboard-settings" onClick={()=>navigate('settings')}><Settings2 size={17}/> Panoyu özelleştir</Button></div>
    <div className="dashboard-grid">{order.map(card=><div key={card.key} className={'dashboard-slot slot-'+card.key}>{cards[card.key]}</div>)}</div>
    {profile.modules.some(module=>module!=='private')&&<section className="spaced" aria-label="Takip modülleri">
      <div className="section-heading"><h2>Takip modülleri</h2></div>
      <div className="dashboard-modules">{profile.modules.filter(module=>module!=='private').map(module=>{
        const Icon=moduleIcons[module]
        return <button className="card quick-tile" key={module} onClick={()=>navigate(module)}><Icon size={18}/>{moduleNames[module]}</button>
      })}</div>
    </section>}
  </>
}
