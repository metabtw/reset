'use client'
import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useLife } from './shell'
import { Button } from './ui/button'
import { PageTitle,Empty } from './page-parts'
import { DocRows,EntryRows,ParameterRows } from './history'
import { TrendChart } from './charts'
import { Bookshelf } from './bookshelf'
import { Photos } from './photos'
import { Parameters } from './parameters'
import { displayMeasurement,measurementUnit } from '@/lib/measurements'
import { moduleNames } from '@/lib/catalog'
import { sections, type DocumentKind,type Parameter } from '@/lib/schema'
import { parameterPrivate, dateLabel,dayList,documentsOn,formatNumber,formatValue,missing,ruleAt,shift,sleepMinutes } from '@/lib/tracking'
import { mean,parameterDay,seriesDay,smokeStats } from '@/lib/analytics'

type Module=typeof sections[number]
const subtitles:Record<Module,string>={
  sleep:'Gece uykunu, dinlenmeni ve uyanma düzenini kaydet.',
  fitness:'Ölçümlerini, antrenmanlarını ve kişisel rekorlarını takip et.',
  nutrition:'Su, günlük toplamlar ve öğün kayıtların.',
  smoking:'Tüketimini ve kendi belirlediğin azaltma planını izle.',
  'digital-detox':'Telefon ve uygulama kullanımını elle gir, dönemleri karşılaştır.',
  reading:'Kitaplığını ve okuma seanslarını yönet.',
  'personal-care':'Cilt, saç ve diş bakım rutinlerini kişiselleştir.',
  journal:'Düşüncelerini ve günün nasıl geçtiğini kaydet.',
  private:'Kendi belirlediğin alışkanlıkları kişisel alanında takip et.',
}
const docs:Partial<Record<Module,{kind:DocumentKind;label:string;create:string}[]>>={
  sleep:[{kind:'sleep',label:'Uyku geçmişi',create:'Uyku kaydet'}],
  fitness:[{kind:'workout',label:'Antrenman geçmişi',create:'Antrenman ekle'},{kind:'plan',label:'Antrenman planları',create:'Plan ekle'},{kind:'exercise',label:'Egzersiz kütüphanesi',create:'Egzersiz ekle'}],
  nutrition:[{kind:'meal',label:'Öğünler ve atıştırmalıklar',create:'Öğün ekle'}],
  reading:[{kind:'reading',label:'Okuma seansları',create:'Seans ekle'}],
  'personal-care':[{kind:'product',label:'Bakım ürünleri',create:'Ürün ekle'},{kind:'appointment',label:'Bakım randevuları',create:'Randevu ekle'}],
  journal:[{kind:'journal',label:'Günlük geçmişi',create:'Not yaz'}],
  private:[{kind:'urge',label:'Özel kayıtlar',create:'Kayıt ekle'}],
}
function Stat({label,value,note}:{label:string;value:string;note?:string}) {
  return <div className="card panel"><h2>{label}</h2><p className={value===missing?'muted':'output-stat'}>{value}</p>{note&&<p className="muted">{note}</p>}</div>
}

function ModuleSummary({module,day,parameters}:{module:Module;day:string;parameters:Parameter[]}) {
  const {data,profile,save,open,today,notice,navigate}=useLife()
  const [busy,setBusy]=useState(false)
  const key=(name:string)=>parameters.find(p=>p.template===name)
  const points=(metric:string,targetParameter?:Parameter)=>dayList(shift(day,-6),day).map(d=>{
    const goal=targetParameter?ruleAt(data.rules,targetParameter.id,d):undefined
    return {label:dateLabel(d,'EEE'),value:seriesDay(data,profile,metric,d),target:goal?.target,upper:goal?.upper}
  })
  const value=(metric:string)=>seriesDay(data,profile,metric,day)
  const minutes=(n:number|null)=>n===null?missing:`${Math.floor(n/60)} sa ${Math.round(n%60)} dk`
  const chart=(label:string,metric:string,unit:string,bars=false,color?:string,target?:Parameter)=><section className="card panel"><h2>{label}</h2>
    <TrendChart points={points(metric,target)} unit={unit} bars={bars} color={color} />
  </section>
  if(module==='sleep') {
    const durations=points('sleep')
    const wake=points('wakeOffset')
    const current=durations.at(-1)?.value??null
    const average=mean(durations.map(p=>p.value))
    const wakeDeviation=mean(wake.map(p=>p.value))
    const [bedHour,bedMinute]=profile.bedtime.split(':').map(Number)
    const bedOffsets=data.documents.filter(d=>d.kind==='sleep'&&!d.data.nap&&d.date>=shift(day,-6)&&d.date<=day).map(d=>{
      if(d.kind!=='sleep')return null
      const [h,m]=new Intl.DateTimeFormat('tr-TR',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:profile.timezone}).format(new Date(d.data.bed)).split(':').map(Number)
      const diff=Math.abs(h*60+m-bedHour*60-bedMinute)
      return Math.min(diff,1440-diff)
    })
    const bedDeviation=mean(bedOffsets)
    const naps=data.documents.filter(d=>d.kind==='sleep'&&d.date===day&&d.data.nap)
    const napMinutes=naps.reduce((a,d)=>d.kind==='sleep'?a+sleepMinutes(d.data.onset,d.data.wake):a,0)
    const [wh,wm]=profile.wake.split(':').map(Number)
    const goalMinutes=(wh*60+wm-bedHour*60-bedMinute+1440)%1440
    const parameter=key('sleep-minutes')
    const goal=parameter?ruleAt(data.rules,parameter.id,day):null
    const target=goal?.target!=null?(goal.upper==null?minutes(goal.target):minutes(goal.target)+' – '+minutes(goal.upper)):minutes(goalMinutes)
    return <><div className="page-grid three"><Stat label="Gece uykusu" value={minutes(current)} note={`Süre hedefi: ${target}`}/><Stat label="Haftalık ortalama" value={minutes(average)}/><Stat label="Gündüz uykusu" value={naps.length?minutes(napMinutes):missing}/><Stat label="Uyanma tutarlılığı" value={wakeDeviation===null?missing:formatNumber(wakeDeviation)+' dk'} note="Hedeften ortalama sapma · 7 gün"/><Stat label="Yatış tutarlılığı" value={bedDeviation===null?missing:formatNumber(bedDeviation)+' dk'} note="Hedeften ortalama sapma · 7 gün"/></div><div className="page-grid two spaced">{chart('Uyku süresi ve hedef','sleep','dk',true,'#b3b2ef',parameter)}{chart('Uyanma saati sapması','wakeOffset','dk',false,'#b3b2ef')}</div></>
  }
  if(module==='smoking') {
    const p=key('cigarettes')
    const logged=data.entries.filter(e=>p?.id===e.parameterId&&e.date<=day)
    const range=logged.map(e=>e.date).sort()
    const last=logged.filter(e=>e.date===day).sort((a,b)=>(b.timestamp??'').localeCompare(a.timestamp??''))[0]
    const stats=smokeStats(data,p,profile,range[0]??day,day)
    const current=parameterDay(data,p,day)
    const rule=p?ruleAt(data.rules,p.id,day):null
    const add=async()=>{
      if(!p||busy)return
      setBusy(true)
      const id=crypto.randomUUID()
      try{await save({action:'entry',value:{id,parameterId:p.id,date:day,timestamp:day===today?new Date().toISOString():null,value:1,note:''}});notice('Sigara kaydedildi.',()=>save({action:'remove',table:'entries',id}))}catch(e){notice(e instanceof Error?e.message:'Kayıt yapılamadı.')}finally{setBusy(false)}
    }
    return <><div className="page-grid three"><Stat label="Günlük tüketim" value={formatValue(current,'adet')} note={rule?.target!=null?'Günlük üst sınır: '+rule.target:'Hedef belirlenmedi'}/><Stat label="Sigarasız gün" value={stats.logged?String(stats.zero):missing} note={`En uzun dönem: ${stats.longest} gün`}/><Stat label="Tahmini tasarruf" value={formatValue(stats.savings,'₺')} note={stats.logged?`Başlangıç düzeyine göre fark: ${formatNumber(stats.notSmoked)} adet`:undefined}/></div>
      <div className="chip-row spaced">{p&&<><Button disabled={busy} onClick={()=>void add()}><Plus size={17}/> 1 sigara kaydet</Button><Button variant="outline" onClick={()=>open({parameter:p,date:day})}>Günlük kaydı düzenle</Button>
      {last&&<Button variant="outline" disabled={busy} onClick={async()=>{
        setBusy(true)
        try{await save({action:'remove',table:'entries',id:last.id});notice('Son sigara kaydı geri alındı.',()=>save({action:'entry',value:last}))}
        catch(error){notice(error instanceof Error?error.message:'Kayıt geri alınamadı.')}
        finally{setBusy(false)}
      }}>Son kaydı geri al</Button>}</>}<Button variant="outline" onClick={()=>navigate('settings')}>Başlangıç ve paket ayarları</Button>{profile.quitDate&&<span>Bırakma tarihi: {dateLabel(profile.quitDate)}</span>}</div>
      {p&&<div className="page-grid two spaced">{chart('Günlük tüketim ve sınır',p.id,'adet',true,'#e8bd8d',p)}{chart('Tahmini tasarruf','savings','₺',false,'#86c98a')}</div>}</>
  }
  if(module==='digital-detox') {
    const p=key('screen')
    const total=parameterDay(data,p,day)
    const target=p?ruleAt(data.rules,p.id,day)?.target:null
    const recovered=value('recovered')
    const applications=parameters.filter(p=>p.category==='screen-app').map(p=>({p,value:parameterDay(data,p,day)})).sort((a,b)=>(b.value??-1)-(a.value??-1))
    const productive=parameterDay(data,key('productive'),day)
    const recreational=parameterDay(data,key('recreational'),day)
    const loggedApps=applications.filter(app=>app.value!==null)
    const longestApp=loggedApps[0]
    const weekly=p?mean(points(p.id).map(d=>d.value)):null
    const prior=p?mean(dayList(shift(day,-13),shift(day,-7)).map(d=>seriesDay(data,profile,p.id,d))):null
    return <><div className="page-grid three"><Stat label="Toplam ekran süresi" value={minutes(total)} note={target!=null?'Günlük sınır: '+minutes(target):undefined}/><Stat label="Başlangıç düzeyinden fark" value={recovered===null?missing:formatNumber(recovered)+' dk'} note="Kayıtlı toplam süreye göre"/><Stat label="Haftalık ortalama" value={minutes(weekly)} note={prior===null?'Önceki hafta: veri yok':'Önceki hafta: '+minutes(prior)}/></div>
    <div className="page-grid two spaced">{p&&chart('Toplam ekran süresi ve sınır',p.id,'dk',true,'#e8bd8d',p)}<section className="card panel"><h2>Uygulama kullanımı</h2><p className="muted">{longestApp?'En çok kullanılan: '+longestApp.p.name:'Henüz uygulama süresi girilmedi.'}</p>
    <div className="list-row"><span>Üretken</span><strong>{minutes(productive)}</strong></div>
    <div className="list-row"><span>Eğlence</span><strong>{minutes(recreational)}</strong></div>
    {loggedApps.length>0&&<TrendChart points={loggedApps.map(app=>({label:app.p.name,value:app.value}))} unit="dk" bars color="#e8bd8d"/>}
    <p className="muted">Telefon toplamı ayrı olarak girilir.</p>{applications.map(({p,value})=><button className="list-row item-button" key={p.id} onClick={()=>open({parameter:p,date:day})}><span>{p.name}</span><strong>{formatValue(value,'dk')}</strong></button>)}</section></div></>
  }
  if(module==='fitness'){
    const p=key('weight')
    const measurements=data.entries.filter(e=>e.parameterId===p?.id&&typeof e.value==='number'&&e.date<=day).sort((a,b)=>a.date.localeCompare(b.date))
    const last=measurements.at(-1)?.value
    const first=measurements[0]?.value
    const delta=typeof last==='number'&&typeof first==='number'&&measurements.length>1?last-first:null
    const units=profile.units
    const weightUnit=measurementUnit('kg',units)
    const bmi=typeof last==='number'?last/(profile.height/100)**2:null
    const records=new Map<string,number>()
    for(const d of data.documents) if(d.kind==='workout') for(const s of d.data.sets) records.set(s.exercise,Math.max(records.get(s.exercise)??0,s.weight))
    const generate=async()=>{
      setBusy(true)
      try{
        const exercises=['Vücut ağırlığıyla squat','Duvar şınavı','Yerinde yürüyüş']
        const ids=[]
        for(const title of exercises){const id=crypto.randomUUID();await save({action:'document',value:{id,date:day,kind:'exercise',parentId:null,data:{title,category:'Başlangıç',note:''}}});ids.push(id)}
        await save({action:'document',value:{id:crypto.randomUUID(),date:day,kind:'plan',parentId:null,data:{title:'Başlangıç · Tüm vücut',days:[1,3,5],exercises:ids,note:'Hareket, gün ve süreleri kendi planına göre düzenle.'}}})
        notice('Düzenlenebilir başlangıç planı eklendi.')
      }catch(e){notice(e instanceof Error?e.message:'Plan kaydedilemedi.')}finally{setBusy(false)}
    }
    return <><div className="page-grid three"><Stat label="Son ölçüm" value={displayMeasurement(typeof last==='number'?last:null,'kg',units)}/><Stat label="İlk kayıttan değişim" value={displayMeasurement(delta,'kg',units)}/>{profile.showBmi&&<Stat label="Vücut kitle indeksi" value={formatValue(bmi)} note="VKİ, vücut kompozisyonunu ölçmez. Yalnızca bilgilendirme amaçlıdır."/>}</div>
      <div className="page-grid two spaced">{p&&<section className="card panel"><h2>Ağırlık değişimi</h2>
        <TrendChart points={points(p.id).map(point=>({...point,value:point.value===null?null:point.value*weightUnit.factor}))} unit={weightUnit.label} autoScale/>
      </section>}<section className="card panel"><h2>Kişisel rekorlar</h2>{records.size?[...records].map(([id,max])=>{const exercise=data.documents.find(d=>d.id===id);return <div key={id} className="list-row"><span>{exercise?.kind==='exercise'?exercise.data.title:'Egzersiz'}</span><strong>{displayMeasurement(max,'kg',units)}</strong></div>}):<Empty/>}<Button variant="outline" disabled={busy} onClick={()=>void generate()}>Başlangıç planı ekle</Button></section></div></>
  }
  if(module==='nutrition'){
    const water=key('water')
    const calories=key('calories')
    const meals=documentsOn(data,day).flatMap(d=>d.kind==='meal'?[d.data]:[])
    const sum=meals.reduce((a,d)=>a+(d.calories??0),0)
    const macros=['protein','carbohydrate','fat','fiber','produce'].flatMap(metric=>{
      const p=key(metric)
      return p?[p]:[]
    })
    const source=calories&&data.entries.some(e=>e.parameterId===calories.id&&e.date===day)?'Elle girilen günlük toplam':'Öğün kayıtlarından hesaplanır'
    return <><div className="page-grid three">
      <Stat label="Su tüketimi" value={formatValue(parameterDay(data,water,day),'ml')} note={water?formatValue(ruleAt(data.rules,water.id,day)?.target??null,'ml')+' · hedef':undefined}/>
      <Stat label="Günlük kalori" value={formatValue(parameterDay(data,calories,day),'kcal')} note={source}/>
      <Stat label="Öğünlerden hesaplanan" value={formatValue(meals.some(m=>m.calories!=null)?sum:null,'kcal')}/>
      {macros.map(p=><Stat key={p.id} label={p.name} value={formatValue(parameterDay(data,p,day),p.unit)} />)}
    </div>
    {water&&<div className="spaced"><Button onClick={()=>open({parameter:water,date:day})}><Plus size={17}/> Su ekle</Button></div>}</>
  }
  if(module==='reading'){
    const books=data.documents.filter(d=>d.kind==='book')
    const week=dayList(shift(day,-6),day)
    const sessions=data.documents.filter(d=>d.kind==='reading'&&week.includes(d.date))
    const total=sessions.reduce((a,d)=>d.kind==='reading'?a+d.data.pages:a,0)
    const duration=sessions.reduce((a,d)=>d.kind==='reading'?a+d.data.duration:a,0)
    return <><div className="page-grid three"><Stat label="Son 7 gün · sayfa" value={formatValue(sessions.length?total:null,'sayfa')}/><Stat label="Son 7 gün · süre" value={formatValue(sessions.length?duration:null,'dk')}/><Stat label="Tamamlanan kitaplar" value={String(books.filter(d=>d.kind==='book'&&d.data.status==='complete').length)}/></div>
    <div className="page-grid two spaced">{chart('Okuma eğilimi','reading','sayfa',true,'#b3b2ef',key('reading-pages'))}<Bookshelf/></div></>
  }
  return null
}

export function ModulePage({module}:{module:Module}) {
  const {data,profile,today,open}=useLife()
  const [day,setDay]=useState(today)
  const [query,setQuery]=useState('')
  const [month,setMonth]=useState(today.slice(0,7))
  const [settings,setSettings]=useState(false)
  const parameters=data.parameters.filter(p=>(p.category===module||(module==='digital-detox'&&p.category==='screen-app'))&&!p.archivedOn&&(module==='private'||!parameterPrivate(p)))
  const actions=docs[module]??[]
  const metrics=parameters.filter(p=>p.category!=='screen-app')
  const entries=data.entries.filter(e=>parameters.some(p=>p.id===e.parameterId)&&e.date===day)
  const add=actions[0]
  if(!profile.modules.includes(module))return <><PageTitle title="Takip modülü"/><section className="card panel"><Empty>Bu modülü profil ayarlarından etkinleştirebilirsin.</Empty></section></>
  if(settings)return <><Button variant="outline" onClick={()=>setSettings(false)}>Modüle dön</Button><div className="spaced"><Parameters initialCategory={module==='digital-detox'?'screen-app':module}/></div></>
  return <>
    <PageTitle title={module==='private'?profile.privateName:moduleNames[module]} subtitle={subtitles[module]} action={add&&<Button onClick={()=>open({kind:add.kind,date:day})}><Plus size={17}/> {add.create}</Button>}/>
    <div className="card panel filter-strip"><label>Kayıt tarihi<input type="date" value={day} onChange={e=>setDay(e.target.value||today)}/></label><Button variant="outline" onClick={()=>setSettings(true)}>{module==='digital-detox'?'Uygulamaları ve sınırları yönet':'Hedef ve takip ayarları'}</Button></div>
    <div className="spaced"><ModuleSummary module={module} day={day} parameters={parameters}/></div>
    <div className="page-grid two spaced">
      {metrics.length>0&&<section className="card panel"><h2>Takipler</h2><ParameterRows parameters={metrics} day={day}/></section>}
      {parameters.length>0&&<section className="card panel"><h2>{dateLabel(day)} · Kayıtlar</h2><EntryRows entries={entries}/></section>}
      {actions.map(({kind,label,create})=><section key={kind} className="card panel"><div className="card-title"><h2>{label}</h2><button className="text-button" onClick={()=>open({kind,date:day})}><Plus size={15}/> {create}</button></div>
        {kind==='journal'&&<div className="form-grid"><label>Ay<input type="month" value={month} onChange={e=>setMonth(e.target.value)}/></label><label>Anahtar kelime<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>}
        <DocRows records={data.documents.filter(d=>d.kind===kind&&(kind!=='journal'||(d.date.startsWith(month)&&Object.values(d.data).some(v=>typeof v==='string'&&v.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))))))}/>
      </section>)}
      {module==='fitness'&&<Photos categories={['body']}/>}
      {module==='personal-care'&&<Photos categories={['skin','hair-front','hair-temples','hair-crown','dental']}/>}
      {module==='digital-detox'&&<Photos categories={['screen']}/>}
      {module==='reading'&&<Photos categories={['book']}/>}
    </div>
  </>
}
