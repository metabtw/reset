'use client'
import { useState,type FormEvent } from 'react'
import { Plus, Trash2, ArrowLeft } from 'lucide-react'
import { useLife,type Quick } from './shell'
import { Modal } from './ui/dialog'
import { Button } from './ui/button'
import { getIcon } from './icons'
import { parameterPrivate, aggregate,derivedParameter,localInstant,parameterEnabled } from '@/lib/tracking'
import { displayMeasurement,measurementUnit } from '@/lib/measurements'
import { validValue,type Parameter,type Value,type Entry } from '@/lib/schema'
import { DocumentForm } from './document-form'

export function ValueInput({parameter:p,value,onChange,unitScale=1}:{parameter:Parameter;value:Value|null;onChange:(value:Value|null)=>void;unitScale?:number}) {
  if(p.kind==='boolean') return <label className="check-label"><input type="checkbox" checked={value===true} onChange={e=>onChange(e.target.checked)}/> Tamamlandı</label>
  if(p.kind==='multiple') return <fieldset><legend>Seçenekler</legend>{p.options.map(option=><label className="check-label" key={option}><input type="checkbox" checked={Array.isArray(value)&&value.includes(option)} onChange={e=>{const values=Array.isArray(value)?value:[];onChange(e.target.checked?[...values,option]:values.filter(v=>v!==option))}}/>{option}</label>)}</fieldset>
  if(p.kind==='single') return <label>Seçenek<select required value={String(value??'')} onChange={e=>onChange(e.target.value)}><option value="">Seç</option>{p.options.map(o=><option key={o}>{o}</option>)}</select></label>
  if(p.kind==='text') return <label>Değer<textarea required value={String(value??'')} onChange={e=>onChange(e.target.value)} /></label>
  const temporal = p.kind==='time'||p.kind==='date'
  const shown=typeof value==='number'&&unitScale!==1?Math.round(value*unitScale*1000)/1000:value
  return <label>Değer {p.unit&&`(${p.unit})`}<input required type={temporal?p.kind:'number'} value={String(shown??'')} min={p.min===null?(p.kind==='rating'?1:undefined):p.min*unitScale} max={p.max===null?(p.kind==='rating'?5:p.kind==='percentage'?100:undefined):p.max*unitScale} step={temporal?undefined:unitScale!==1?'any':p.step} onChange={e=>onChange(temporal?e.target.value:e.target.value===''?null:e.target.valueAsNumber/unitScale)}/></label>
}

function EntryForm({p,entry,day,onClose}:{p:Parameter;entry?:Entry;day:string;onClose:()=>void}) {
  const {data,profile,save,notice,today} = useLife()
  const [date,setDate] = useState(entry?.date??day)
  const active = entry ?? (!p.multiple?data.entries.find(e=>e.parameterId===p.id&&e.date===date):undefined)
  const [value,setValue] = useState<Value|null>(active?.value??p.defaultValue??(p.kind==='boolean'?true:p.kind==='counter'?1:null))
  const [note,setNote] = useState(active?.note??'')
  const [time,setTime] = useState(active?.timestamp?new Intl.DateTimeFormat('tr-TR',{timeZone:profile.timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(active.timestamp)):'')
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const record = async (candidate:Value|null,immediate = false) => {
    if(busy) return
    if(candidate===null||!validValue(p,candidate)) {setError('Geçerli bir değer gir.');return}
    setBusy(true);setError('')
    const next:Entry = {id:!immediate&&active?active.id:crypto.randomUUID(),parameterId:p.id,date,timestamp:time?localInstant(date,time,profile.timezone):active?.timestamp??(date===today?new Date().toISOString():null),value:candidate,note}
    try {await save({action:'entry',value:next});notice('Kayıt eklendi.',()=>active&&!immediate?save({action:'entry',value:active}):save({action:'remove',table:'entries',id:next.id}));onClose()}
    catch(e) {setError(e instanceof Error?e.message:'Kayıt tamamlanamadı.')}
    finally {setBusy(false)}
  }
  const remove = async () => {
    if(!active||busy)return
    setBusy(true)
    try {await save({action:'remove',table:'entries',id:active.id});notice('Kayıt silindi.',()=>save({action:'entry',value:active}));onClose()}
    catch(e){setError(e instanceof Error?e.message:'Kayıt silinemedi.')}
    finally {setBusy(false)}
  }
  const entries = data.entries.filter(e=>e.parameterId===p.id&&e.date===date)
  const unit=measurementUnit(p.unit,profile.units)
  return <form className="form-stack" onSubmit={(e:FormEvent)=>{e.preventDefault();void record(value)}}>
    <div className="form-grid"><label>Tarih<input required type="date" value={date} onChange={e=>{const current=!p.multiple?data.entries.find(r=>r.parameterId===p.id&&r.date===e.target.value):null;setDate(e.target.value);if(!entry){setValue(current?.value??p.defaultValue??(p.kind==='boolean'?true:null));setNote(current?.note??'');setTime('')}}}/></label><label>Saat (isteğe bağlı)<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div>
    {!entry&&p.template==='water'&&<div className="chip-row">{profile.waterPresets.map((amount,i)=><Button key={i} type="button" variant="outline" disabled={busy} onClick={()=>void record(amount,true)}><Plus size={15}/>{amount} ml</Button>)}</div>}
    {!entry&&p.template==='cigarettes'&&<div className="chip-row"><Button type="button" disabled={busy} onClick={()=>void record(1,true)}><Plus size={15}/>1 sigara</Button>{!entries.length&&<Button type="button" variant="outline" disabled={busy} onClick={()=>void record(0,true)}>Bugün 0</Button>}</div>}
    <ValueInput parameter={{...p,unit:unit.label}} value={value} onChange={setValue} unitScale={unit.factor}/>
    <label>Not (isteğe bağlı)<textarea value={note} maxLength={8000} onChange={e=>setNote(e.target.value)}/></label>
    {p.multiple&&entries.length>0&&<p className="muted">{entries.length} kayıt · {displayMeasurement(aggregate(entries,p.aggregation),p.unit,profile.units)}</p>}
    {error&&<p className="error" role="alert">{error}</p>}
    <div className="form-actions">{active&&<Button type="button" variant="outline" disabled={busy} onClick={()=>void remove()}><Trash2 size={16}/> Sil</Button>}<Button disabled={busy}>{busy?'Kaydediliyor…':'Kaydet'}</Button></div>
  </form>
}

const quickKinds = [['sleep','Uyku kaydet','moon','sleep'],['reading','Kitap okuma kaydet','book','reading'],['workout','Antrenman ekle','dumbbell','fitness'],['journal','Günlük not ekle','notebook','journal']] as const
const quickKeys = [['weight','Kilo gir'],['water','Su ekle'],['cigarettes','Sigara kaydet'],['screen','Ekran süresi gir']] as const
export function QuickEntry({initial,onClose}:{initial:Quick;onClose:()=>void}) {
  const {data,today,profile} = useLife()
  const [p,setP] = useState(initial.parameter)
  const [kind,setKind] = useState(initial.kind??initial.document?.kind)
  const [list,setList] = useState<'custom'|'care'|null>(null)
  const day=initial.date??today
  const active=data.parameters.filter(p=>!p.archivedOn&&!parameterPrivate(p)&&!derivedParameter(p)&&parameterEnabled(p,profile)&&p.start<=day&&(!p.end||p.end>=day))
  return <Modal title={p?.name??(kind?'Kayıt düzenleyici':'Veri Gir')} open onClose={onClose}>
    {(p||kind)&&!initial.parameter&&!initial.kind&&!initial.document&&<button className="text-button" onClick={()=>{setP(undefined);setKind(undefined)}}><ArrowLeft size={16}/> Hızlı giriş</button>}
    {p?<EntryForm key={p.id} p={p} entry={initial.entry} day={day} onClose={onClose}/>:kind?<DocumentForm kind={kind} existing={initial.document} day={day} onClose={onClose}/>:<>
      <p className="muted">Kaydetmek istediğin takibi seç.</p>
      <div className="quick-grid">
        {quickKeys.map(([key,label])=>{const item=active.find(p=>p.template===key);if(!item)return null;const Icon=getIcon(item.icon);return <button key={key} className="quick-tile" onClick={()=>setP(item)}><Icon size={18}/>{label}</button>})}
        {quickKinds.filter(([, , , module])=>profile.modules.includes(module)).map(([value,label,icon])=>{const Icon=getIcon(icon);return <button key={value} className="quick-tile" onClick={()=>setKind(value)}><Icon size={18}/>{label}</button>})}
        {profile.modules.includes('personal-care')&&<button className="quick-tile" onClick={()=>setList(list==='care'?null:'care')}>Bakım rutinini tamamla</button>}
        <button className="quick-tile" onClick={()=>setList(list==='custom'?null:'custom')}><Plus size={18}/> Özel parametre gir</button>
        {list&&<label className="wide">Takip parametresi<select value="" onChange={e=>setP(active.find(p=>p.id===e.target.value))}><option value="">Bir parametre seç</option>{active.filter(p=>list==='custom'||p.category==='personal-care').sort((a,b)=>b.priority-a.priority||a.position-b.position).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      </div>
    </>}
  </Modal>
}
