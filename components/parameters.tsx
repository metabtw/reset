'use client'
import { useState,type FormEvent } from 'react'
import { Archive, ArrowDown, ArrowUp, Edit3, Plus, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useLife } from './shell'
import { Modal } from './ui/dialog'
import { Button } from './ui/button'
import { Empty,PageTitle } from './page-parts'
import { getIcon } from './icons'
import { categoryNames,kindNames,newParameter,newRule,periodNames,aggregationNames,operatorNames,routineNames,weekdays } from '@/lib/catalog'
import { parameterSchema,ruleSchema,type Parameter,type Rule } from '@/lib/schema'
import { dateLabel,revisionAt,revisionSettings,ruleAt } from '@/lib/tracking'
import { ValueInput } from './quick-entry'

const options = (values:Record<string,string>) => Object.entries(values).map(([key,label])=><option key={key} value={key}>{label}</option>)
const num = (value:string) => value===''?null:Number(value)
function RuleFields({rule,onChange,minDate}:{rule:Rule;onChange:(rule:Rule)=>void;minDate?:string}) {
  const set = <Key extends keyof Rule>(key:Key,value:Rule[Key]) => onChange({...rule,[key]:value})
  return <>
    <div className="form-grid">
      <label>Geçerlilik başlangıcı<input required min={minDate} type="date" value={rule.effective} onChange={e=>set('effective',e.target.value)}/></label>
      <label>Geçerlilik bitişi<input type="date" min={rule.effective} value={rule.until??''} onChange={e=>set('until',e.target.value||null)}/></label>
      <label>Hedef operatörü<select value={rule.operator} onChange={e=>set('operator',e.target.value as Rule['operator'])}>{options(operatorNames)}</select></label>
      <label>Hedef sıklığı<select value={rule.period} onChange={e=>onChange({...rule,period:e.target.value as Rule['period'],weekdayTargets:e.target.value==='daily'?rule.weekdayTargets:[]})}>{options(periodNames)}</select></label>
      {!['complete','none'].includes(rule.operator)&&<label>Hedef değer<input type="number" step="any" required value={rule.target??''} onChange={e=>set('target',num(e.target.value))}/></label>}
      {rule.operator==='between'&&<label>Hedef üst değer<input type="number" step="any" required value={rule.upper??''} onChange={e=>set('upper',num(e.target.value))}/></label>}
      {rule.period==='custom'&&<><label>Aralık başlangıcı<input required type="date" value={rule.rangeStart??''} onChange={e=>set('rangeStart',e.target.value||null)}/></label><label>Aralık bitişi<input required type="date" value={rule.rangeEnd??''} onChange={e=>set('rangeEnd',e.target.value||null)}/></label></>}
    </div>
    <fieldset><legend className="muted">Planlanan günler</legend><div className="chip-row">{[1,2,3,4,5,6,0].map(i=><Button key={i} type="button" aria-pressed={rule.days.includes(i)} variant={rule.days.includes(i)?'default':'outline'} onClick={()=>set('days',rule.days.includes(i)?rule.days.filter(day=>day!==i):[...rule.days,i])}>{weekdays[i]}</Button>)}</div></fieldset>
    {rule.period==='daily'&&<details className="form-stack">
      <summary>Günlere özel hedefler</summary>
      <p className="muted">Bir gün için özel hedef tanımlamadığında genel günlük hedef geçerli olur.</p>
      {(rule.weekdayTargets??[]).map(entry=>{
        const update=(patch:Partial<typeof entry>)=>set('weekdayTargets',rule.weekdayTargets?.map(item=>item.day===entry.day?{...item,...patch}:item))
        return <div className="card panel form-grid" key={entry.day}>
          <div className="card-title wide"><strong>{weekdays[entry.day]}</strong><Button type="button" variant="ghost" onClick={()=>set('weekdayTargets',rule.weekdayTargets?.filter(t=>t.day!==entry.day))}>Kaldır</Button></div>
          <label>Operatör<select aria-label={weekdays[entry.day]+' hedef operatörü'} value={entry.operator} onChange={e=>update({operator:e.target.value as Rule['operator']})}>{options(operatorNames)}</select></label>
          {!['complete','none'].includes(entry.operator)&&<label>Değer<input aria-label={weekdays[entry.day]+' hedef değeri'} type="number" step="any" required value={entry.target??''} onChange={e=>update({target:num(e.target.value)})}/></label>}
          {entry.operator==='between'&&<label>En yüksek değer<input type="number" step="any" required value={entry.upper??''} onChange={e=>update({upper:num(e.target.value)})}/></label>}
        </div>
      })}
      <label>Özel hedef günü<select value="" onChange={e=>{if(e.target.value!=='')set('weekdayTargets',[...(rule.weekdayTargets??[]),{day:Number(e.target.value),operator:rule.operator,target:rule.target,upper:rule.upper}])}}>
        <option value="">Gün ekle</option>{[1,2,3,4,5,6,0].filter(day=>rule.days.includes(day)&&!rule.weekdayTargets?.some(t=>t.day===day)).map(day=><option value={day} key={day}>{weekdays[day]}</option>)}
      </select></label>
    </details>}
  </>
}

function ParameterEditor({initial,isNew,onClose}:{initial:Parameter;isNew:boolean;onClose:()=>void}) {
  const {data,save,notice} = useLife()
  const [p,setP] = useState(initial)
  const [rule,setRule] = useState(newRule(initial,initial.start))
  const [choices,setChoices] = useState(initial.options.join('\n'))
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const set = <Key extends keyof Parameter>(key:Key,value:Parameter[Key]) => setP({...p,[key]:value})
  const locked = data.entries.some(e=>e.parameterId===p.id) || ['sleep-minutes','reading-pages','reading-minutes','workout-sessions'].includes(p.template??'')
  const submit = async (e:FormEvent) => {
    e.preventDefault();setMessage('')
    const candidate = parameterSchema.safeParse({...p,options:choices.split('\n').map(s=>s.trim()).filter(Boolean)})
    const revision = isNew?ruleSchema.safeParse({...rule,...revisionSettings(p)}):undefined
    if(!candidate.success||revision?.success===false) {setMessage(candidate.error?.issues[0]?.message??revision?.error?.issues[0]?.message??'Alanları kontrol et.');return}
    setBusy(true)
    try{await save({action:'parameter',value:candidate.data,rule:revision?.data});notice('Parametre kaydedildi.');onClose()}
    catch(error){setMessage(error instanceof Error?error.message:'Parametre kaydedilemedi.')}
    finally{setBusy(false)}
  }
  return <Modal title={isNew?'Yeni parametre':'Parametreyi düzenle'} open onClose={onClose}>
    <form className="form-stack" onSubmit={submit}>
      <div className="form-grid">
        <label>Ad<input required maxLength={100} value={p.name} onChange={e=>set('name',e.target.value)}/></label>
        <label>Kategori<select value={p.category} onChange={e=>setP({...p,category:e.target.value,private:e.target.value==='private'||p.private})}>{options({...categoryNames,...Object.fromEntries(data.categories.map(c=>[c.name,c.name])),[p.category]:categoryNames[p.category as keyof typeof categoryNames]??p.category})}</select></label>
        <label className="wide">Açıklama<textarea value={p.description} onChange={e=>set('description',e.target.value)}/></label>
        <label>Veri türü<select disabled={locked} value={p.kind} onChange={e=>{
          const kind=e.target.value as Parameter['kind']
          setP({...p,kind,defaultValue:null,min:null,max:null,step:['decimal','measurement','currency'].includes(kind) ? 0.1 : 1,aggregation:kind==='counter'?'sum':'latest',multiple:kind==='counter'})
          if(isNew) setRule({...rule,operator:kind==='boolean'?'complete':'none'})
        }}>{options(kindNames)}</select></label>
        <label>Birim<input value={p.unit} onChange={e=>set('unit',e.target.value)}/></label>
        <label>Simge<select value={p.icon} onChange={e=>set('icon',e.target.value)}>{options({check:'Onay',activity:'Aktivite',apple:'Beslenme',book:'Kitap',droplet:'Su',dumbbell:'Antrenman',lock:'Kilit',moon:'Ay',notebook:'Not',scale:'Tartı',smartphone:'Telefon',sparkles:'Bakım',sun:'Güneş',cigarette:'Sigara'})}</select></label>
        <label>Renk<input type="color" value={p.color} onChange={e=>set('color',e.target.value)}/></label>
        {['single','multiple'].includes(p.kind)&&<label className="wide">Seçenekler (her satıra bir seçenek)<textarea required value={choices} onChange={e=>setChoices(e.target.value)}/></label>}
        <label>Alt sınır<input type="number" step="any" value={p.min??''} onChange={e=>set('min',num(e.target.value))}/></label>
        <label>Üst sınır<input type="number" step="any" value={p.max??''} onChange={e=>set('max',num(e.target.value))}/></label>
        <label>Artış adımı<input type="number" min=".001" step="any" required value={p.step} onChange={e=>set('step',Number(e.target.value))}/></label>
        <label>Birleştirme yöntemi<select value={p.aggregation} onChange={e=>set('aggregation',e.target.value as Parameter['aggregation'])}>{options(aggregationNames)}</select></label>
        <label>Başlangıç tarihi<input required type="date" value={p.start} onChange={e=>{set('start',e.target.value);if(isNew)setRule({...rule,effective:e.target.value})}}/></label>
        <label>Bitiş tarihi<input type="date" min={p.start} value={p.end??''} onChange={e=>set('end',e.target.value||null)}/></label>
        <label>Takip sıklığı<select value={p.trackingFrequency} onChange={e=>set('trackingFrequency',e.target.value as Parameter['trackingFrequency'])}>{options(periodNames)}</select></label>
        <label>Hatırlatma saati<input type="time" value={p.reminder??''} onChange={e=>set('reminder',e.target.value||null)}/></label>
        <label>Rutin<select value={p.routine??''} onChange={e=>set('routine',(e.target.value||null) as Parameter['routine'])}><option value="">Rutin dışı</option>{options(routineNames)}</select></label>
        <label>Öncelik<input type="number" min="0" max="10000" value={p.priority} onChange={e=>set('priority',Number(e.target.value))}/></label>
        {([['pinned','Panoda göster'],['scored','Günlük ilerlemeye kat'],['private','Özel takip'],['multiple','Günde birden fazla kayıt']] as const).map(([key,label])=><label key={key} className="check-label"><input type="checkbox" disabled={(key==='multiple'&&locked)||(key==='private'&&p.category==='private')} checked={p[key]} onChange={e=>set(key,e.target.checked)}/>{label}</label>)}
      </div>
      <label className="check-label"><input type="checkbox" checked={p.defaultValue!==null} onChange={e=>set('defaultValue',e.target.checked?(p.kind==='boolean'?true:p.kind==='multiple'?[]:p.kind==='rating'?1:['date','time','text','single'].includes(p.kind)?'':0):null)}/> Varsayılan değer kullan</label>
      {p.defaultValue!==null&&<ValueInput parameter={{...p,options:choices.split('\n').filter(Boolean)}} value={p.defaultValue} onChange={v=>set('defaultValue',v)}/>}
      {isNew&&<section className="form-section"><h2>Hedef ve plan</h2><RuleFields rule={rule} onChange={setRule}/></section>}
      {message&&<p className="error" role="alert">{message}</p>}
      <div className="form-actions"><Button variant="outline" type="button" onClick={onClose}>Vazgeç</Button><Button disabled={busy}>Kaydet</Button></div>
    </form>
  </Modal>
}

function RuleEditor({p,onClose}:{p:Parameter;onClose:()=>void}) {
  const {data,today,save,notice} = useLife()
  const history=data.rules.filter(r=>r.parameterId===p.id).sort((a,b)=>b.effective.localeCompare(a.effective))
  const [rule,setRule]=useState<Rule>(()=>({...revisionAt(data.rules,p.id,today)??newRule(p,today),...revisionSettings(p),id:crypto.randomUUID(),effective:today,until:null}))
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const submit=async(e:FormEvent)=>{
    e.preventDefault()
    const parsed=ruleSchema.safeParse(rule)
    if(!parsed.success){setMessage(parsed.error.issues[0].message);return}
    setBusy(true)
    try{await save({action:'rule',value:parsed.data});notice('Tarihli hedef kaydedildi.');onClose()}
    catch(error){setMessage(error instanceof Error?error.message:'Hedef kaydedilemedi.')}
    finally{setBusy(false)}
  }
  return <Modal title={p.name+' · Hedef ve plan'} open onClose={onClose}><form className="form-stack" onSubmit={submit}>
    <RuleFields rule={rule} onChange={setRule} minDate={today}/>
    <section><h3>Hedef geçmişi</h3>{history.map(r=><div key={r.id} className="list-row"><span>{dateLabel(r.effective)}<small>{periodNames[r.period]} · {operatorNames[r.operator]} {r.target??''}{r.upper!==null?' – '+r.upper:''}</small></span>{r.effective>today&&<div className="row-actions"><button type="button" className="icon-button" aria-label="Planlı hedefi düzenle" onClick={()=>setRule(r)}><Edit3 size={15}/></button><button type="button" className="icon-button" aria-label="Planlı hedefi sil" onClick={()=>void save({action:'remove',table:'rules',id:r.id}).catch(e=>setMessage(e.message))}><Trash2 size={15}/></button></div>}</div>)}</section>
    {message&&<p className="error" role="alert">{message}</p>}<div className="form-actions"><Button disabled={busy}>Hedefi kaydet</Button></div>
  </form></Modal>
}

export function Parameters({initialCategory}:{initialCategory?:string}) {
  const {data,today,save,notice} = useLife()
  const [edit,setEdit] = useState<{p:Parameter;isNew:boolean}|null>(null)
  const [revision,setRevision] = useState<Parameter|null>(null)
  const [archived,setArchived] = useState(false)
  const [category,setCategory] = useState(initialCategory??'')
  const [categoryName,setCategoryName] = useState('')
  const [showCategories,setShowCategories] = useState(false)
  const list=[...data.parameters].sort((a,b)=>a.position-b.position)
  const filtered=list.filter(p=>!!p.archivedOn===archived&&(!category||p.category===category))
  const move = async (p:Parameter,delta:number) => {
    const index=filtered.findIndex(i=>i.id===p.id)
    const peer=filtered[index+delta]
    if(!peer)return
    const ids=list.map(i=>i.id===p.id?peer.id:i.id===peer.id?p.id:i.id)
    await save({action:'parameterOrder',ids}).catch(e=>notice(e.message))
  }
  return <>
    <PageTitle title="Takip parametreleri" subtitle="Kendi ölçümlerini, rutinlerini ve tarihli hedeflerini yönet." action={<Button onClick={()=>setEdit({p:{...newParameter(today,category||'genel'),position:list.length},isNew:true})}><Plus size={17}/> Yeni parametre</Button>}/>
    <div className="card panel form-stack">
      <div className="chip-row"><Button variant={archived?'outline':'default'} onClick={()=>setArchived(false)}>Aktif</Button><Button variant={archived?'default':'outline'} onClick={()=>setArchived(true)}>Arşiv</Button><Button variant="ghost" onClick={()=>setShowCategories(!showCategories)}>Kategoriler</Button></div>
      <label>Kategori filtresi<select value={category} onChange={e=>setCategory(e.target.value)}><option value="">Tümü</option>{options({...categoryNames,...Object.fromEntries(data.categories.map(c=>[c.name,c.name]))})}</select></label>
      {showCategories&&<form className="form-stack" onSubmit={async e=>{e.preventDefault();try{await save({action:'category',value:{id:crypto.randomUUID(),name:categoryName}});setCategoryName('')}catch(e){notice(e instanceof Error?e.message:'Kaydedilemedi.')}}}>
        <label>Yeni kategori<input value={categoryName} onChange={e=>setCategoryName(e.target.value)} required maxLength={100}/></label><Button>Kategori ekle</Button>
        {data.categories.map(c=><div key={c.id} className="list-row"><span>{c.name}</span><button className="icon-button" type="button" aria-label="Kategoriyi sil" onClick={()=>void save({action:'remove',table:'categories',id:c.id}).catch(e=>notice(e.message))}><Trash2 size={16}/></button></div>)}
      </form>}
      {filtered.map((p,index)=>{const Icon=getIcon(p.icon);const active=ruleAt(data.rules,p.id,today);return <div key={p.id} className="list-row parameter-row">
        <div className="row-actions"><Icon size={18} style={{color:p.color}}/><span><b>{p.name}</b><small>{kindNames[p.kind]} · {active?operatorNames[active.operator]:'Hedef yok'} {active?.target??''}</small></span></div>
        <div className="row-actions">
          <button className="icon-button" aria-label={p.name+' düzenle'} onClick={()=>setEdit({p,isNew:false})}><Edit3 size={16}/></button>
          <button className="icon-button" aria-label={p.name+' hedefi ve planı'} onClick={()=>setRevision(p)}><SlidersHorizontal size={16}/></button>
          <button className="icon-button" aria-label="Yukarı taşı" disabled={index===0} onClick={()=>void move(p,-1)}><ArrowUp size={15}/></button>
          <button className="icon-button" aria-label="Aşağı taşı" disabled={index===filtered.length-1} onClick={()=>void move(p,1)}><ArrowDown size={15}/></button>
          <button className="icon-button" aria-label={p.archivedOn?'Arşivden çıkar':'Arşivle'} onClick={()=>void save({action:'parameter',value:{...p,archivedOn:p.archivedOn?null:today,archiveHistory:p.archivedOn&&p.archivedOn<today?[...(p.archiveHistory??[]),{start:p.archivedOn,end:today}]:p.archiveHistory}}).catch(e=>notice(e.message))}><Archive size={16}/></button>
        </div>
      </div>})}
      {!filtered.length&&<Empty>Bu görünümde parametre yok.</Empty>}
    </div>
    {edit&&<ParameterEditor initial={edit.p} isNew={edit.isNew} onClose={()=>setEdit(null)}/>}
    {revision&&<RuleEditor p={revision} onClose={()=>setRevision(null)}/>}
  </>
}
