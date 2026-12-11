'use client'
import { useState,type FormEvent } from 'react'
import { Plus,Trash2 } from 'lucide-react'
import { useLife } from './shell'
import { Button } from './ui/button'
import { documentSchema,type DocumentKind,type DomainDocument } from '@/lib/schema'
import { dayInZone,localInstant,shift } from '@/lib/tracking'
import { measurementUnit } from '@/lib/measurements'
import { weekdays } from '@/lib/catalog'
import { TZDate } from '@date-fns/tz'
import { format } from 'date-fns'

type Field = { key:string; label:string; kind?:string; options?:Record<string,string>; fallback?:string|number|boolean; max?:number }
const note:Field={key:'note',label:'Not',kind:'textarea'}
const number=(key:string,label:string,fallback=0,max?:number):Field=>({key,label,kind:'number',fallback,max})
const rating=(key:string,label:string):Field=>({key,label,kind:'rating'})
const optionalRating=(key:string,label:string):Field=>({key,label,kind:'optionalRating'})
const optionalNumber=(key:string,label:string,max:number):Field=>({key,label,kind:'optionalNumber',max})
const title=(label:string):Field=>({key:'title',label,kind:'required'})
const fields:Record<DocumentKind,Field[]> = {
  sleep:[{key:'bed',label:'Yatış',kind:'datetime-local'},{key:'onset',label:'Uykuya dalış',kind:'datetime-local'},{key:'wake',label:'Uyanış',kind:'datetime-local'},
    {key:'nap',label:'Gündüz uykusu',kind:'checkbox'},optionalRating('quality','Uyku kalitesi'),optionalNumber('awakenings','Uyanma sayısı',100),optionalRating('energy','Sabah enerjisi'),{key:'caffeine',label:'Son kafein saati',kind:'time'},optionalNumber('phone','Uyumadan önce telefon (dk)',1440),note],
  book:[title('Kitap adı'),{key:'author',label:'Yazar'},number('pages','Toplam sayfa',100,50000),number('current','Güncel sayfa'),{key:'status',label:'Durum',options:{want:'Okumak istiyorum',reading:'Okuyorum',complete:'Tamamlandı'},fallback:'want'},
    {key:'start',label:'Başlama tarihi',kind:'date'},{key:'completed',label:'Bitirme tarihi',kind:'date'},{key:'rating',label:'Kitap puanı',kind:'optionalRating'},{key:'quote',label:'Sevdiğin alıntı',kind:'textarea'},note],
  reading:[{key:'book',label:'Kitap',kind:'book'},number('pages','Okunan sayfa',1,50000),number('duration','Okuma süresi (dk)',0,1440),note],
  exercise:[title('Egzersiz adı'),{key:'category',label:'Kategori'},note],
  plan:[title('Plan adı'),{key:'days',label:'Antrenman günleri',kind:'days'},{key:'exercises',label:'Egzersizler',kind:'exercises'},note],
  workout:[title('Antrenman adı'),{key:'plan',label:'Antrenman planı',kind:'plan'},number('duration','Toplam süre (dk)',0,1440),number('cardio','Kardiyo (dk)',0,1440),
    {key:'restDay',label:'Dinlenme günü',kind:'checkbox'},{key:'sets',label:'Setler',kind:'sets'},note],
  meal:[title('Yiyecek veya öğün adı'),{key:'type',label:'Tür',options:{meal:'Öğün',snack:'Atıştırma'},fallback:'meal'},optionalNumber('calories','Kalori (kcal)',20000),optionalNumber('protein','Protein (g)',2000),optionalNumber('carbohydrate','Karbonhidrat (g)',3000),optionalNumber('fat','Yağ (g)',2000),optionalNumber('fiber','Lif (g)',2000),optionalNumber('produce','Meyve ve sebze (porsiyon)',1000),note],
  product:[title('Ürün adı'),{key:'type',label:'Bakım kategorisi',options:{skin:'Cilt',hair:'Saç',dental:'Diş'},fallback:'skin'},number('stock','Stok adedi',1,10000),{key:'days',label:'Uygulama günleri',kind:'days'},{key:'time',label:'Uygulama saati',kind:'time'},{key:'replacement',label:'Yenileme tarihi',kind:'date'},note],
  journal:[optionalRating('mood','Ruh hali'),optionalRating('energy','Enerji'),optionalRating('stress','Stres'),optionalRating('motivation','Motivasyon'),{key:'achievements',label:'Bugünkü başarılar',kind:'textarea'},{key:'challenges',label:'Zorluklar',kind:'textarea'},
    {key:'well',label:'Neler iyi gitti?',kind:'textarea'},{key:'tomorrow',label:'Yarın neyi iyileştirebilirim?',kind:'textarea'},note],
  urge:[rating('intensity','İstek yoğunluğu'),{key:'trigger',label:'Tetikleyici'},{key:'mood',label:'Ruh hali'},rating('stress','Stres'),rating('boredom','Sıkılma'),{key:'alternative',label:'Alternatif etkinlik',kind:'alternative'},rating('control','Kişisel kontrol'),note],
  appointment:[title('Randevu adı'),{key:'time',label:'Randevu saati',kind:'time'},{key:'cleaning',label:'Profesyonel diş temizliği',kind:'checkbox'},note],
}

type SetRow = {exercise:string;reps:number;weight:number;rest:number;note:string}
const alternatives=['Yürüyüş','Egzersiz','Okuma','Odadan çıkma','Arkadaşımı arama','Etkinlik değiştirme']
export const documentNames:Record<DocumentKind,string> = {sleep:'Uyku kaydı',book:'Kitap',reading:'Okuma seansı',exercise:'Egzersiz',plan:'Antrenman planı',workout:'Antrenman',meal:'Öğün',product:'Bakım ürünü',journal:'Günlük not',urge:'Özel kayıt',appointment:'Bakım randevusu'}

export function DocumentForm({kind,existing,day,onClose}:{kind:DocumentKind;existing?:DomainDocument;day:string;onClose:()=>void}) {
  const { data,profile,save,notice } = useLife()
  const initial = existing ?? (kind==='journal'?data.documents.find(d=>d.kind==='journal'&&d.date===day):undefined)
  const [date,setDate] = useState(initial?.date??day)
  const [values,setValues] = useState<Record<string,unknown>>(()=>initial?{...initial.data}:Object.fromEntries(fields[kind].map(f=>[f.key,
    f.kind==='days'||f.kind==='sets'||f.kind==='exercises'?[]:f.kind==='checkbox'?false:f.kind==='datetime-local'?
      localInstant(f.key==='wake'?day:shift(day,-1),f.key==='wake'?profile.wake:profile.bedtime,profile.timezone):
      f.kind==='date'||f.kind==='time'||f.kind==='plan'||f.kind==='optionalRating'||f.kind==='optionalNumber'?null:f.fallback??''
  ])))
  const [message,setMessage] = useState('')
  const [busy,setBusy] = useState(false)
  const set=(key:string,value:unknown)=>setValues(old=>({...old,[key]:value}))
  const weightUnit=measurementUnit('kg',profile.units)
  const exercises=data.documents.filter(d=>d.kind==='exercise')
  const submit=async(e:FormEvent)=>{
    e.preventDefault()
    const current = initial ?? (kind==='journal'?data.documents.find(d=>d.kind==='journal'&&d.date===date):undefined)
    const parentId=kind==='reading'?values.book:kind==='workout'?values.plan:null
    const recordDate=kind==='sleep'&&typeof values.wake==='string'?dayInZone(profile.timezone,new Date(values.wake)):date
    const parsed=documentSchema.safeParse({ id:current?.id??crypto.randomUUID(),kind,date:recordDate,parentId,data:values })
    if(!parsed.success){setMessage(parsed.error.issues[0]?.message.includes('Invalid')?'Zorunlu alanları ve değerleri kontrol et.':parsed.error.issues[0]?.message??'Alanları kontrol et.');return}
    setBusy(true)
    try {
      await save({action:'document',value:parsed.data})
      notice('Kayıt kaydedildi.',()=>current?save({action:'document',value:current}):save({action:'remove',table:'documents',id:parsed.data.id}))
      onClose()
    }catch(error){setMessage(error instanceof Error?error.message:'Kayıt tamamlanamadı.')}
    finally{setBusy(false)}
  }
  return <form className="form-stack" onSubmit={submit}>
    {kind!=='sleep'&&<label>Tarih<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label>}
    <div className="form-grid">{fields[kind].map(f=>{
      const value=values[f.key]
      if(f.kind==='sets'){
        const sets=value as SetRow[]
        const edit=(i:number,patch:Partial<SetRow>)=>set(f.key,sets.map((s,j)=>i===j?{...s,...patch}:s))
        return <div className="wide form-stack" key={f.key}><h3>Setler</h3>{sets.map((s,i)=><div className="card panel form-grid" key={i}>
          <label className="wide">Egzersiz<select required value={s.exercise} onChange={e=>edit(i,{exercise:e.target.value})}>{exercises.map(x=><option value={x.id} key={x.id}>{x.data.title}</option>)}</select></label>
          <label>Tekrar<input type="number" min="0" value={s.reps} onChange={e=>edit(i,{reps:e.target.valueAsNumber})}/></label>
          <label>Ağırlık ({weightUnit.label})<input type="number" step="any" min="0" value={Math.round(s.weight*weightUnit.factor*1000)/1000} onChange={e=>edit(i,{weight:e.target.valueAsNumber/weightUnit.factor})}/></label>
          <label>Dinlenme (dk)<input type="number" min="0" value={s.rest} onChange={e=>edit(i,{rest:e.target.valueAsNumber})}/></label>
          <label>Set notu<input value={s.note} onChange={e=>edit(i,{note:e.target.value})}/></label>
          <Button type="button" variant="outline" onClick={()=>set(f.key,sets.filter((_,j)=>i!==j))}>Seti kaldır</Button>
        </div>)}<Button type="button" variant="outline" disabled={!exercises.length} onClick={()=>set(f.key,[...sets,{exercise:exercises[0].id,reps:10,weight:0,rest:1,note:''}])}><Plus size={15}/> Set ekle</Button>{!exercises.length&&<p className="muted">Set eklemek için Fitness bölümünde bir egzersiz oluştur.</p>}</div>
      }
      if(f.kind==='days'||f.kind==='exercises') {
        const items=f.kind==='days'?[1,2,3,4,5,6,0].map(v=>({v,label:weekdays[v]})):exercises.map(d=>({v:d.id,label:d.data.title}))
        const selected=value as (string|number)[]
        return <fieldset key={f.key} className="wide"><legend className="muted">{f.label}</legend><div className="chip-row">{items.map(({v,label})=><Button key={v} type="button" variant={selected.includes(v)?'default':'outline'} aria-pressed={selected.includes(v)} onClick={()=>set(f.key,selected.includes(v)?selected.filter(i=>i!==v):[...selected,v])}>{label}</Button>)}</div></fieldset>
      }
      if(f.kind==='checkbox')return <label className="check-label" key={f.key}><input type="checkbox" checked={!!value} onChange={e=>set(f.key,e.target.checked)}/>{f.label}</label>
      if(f.kind==='textarea')return <label className="wide" key={f.key}>{f.label}<textarea value={String(value??'')} onChange={e=>set(f.key,e.target.value)}/></label>
      if(f.kind==='datetime-local')return <label key={f.key}>{f.label}<input type="datetime-local" required value={value?format(new TZDate(new Date(String(value)).getTime(),profile.timezone),"yyyy-MM-dd'T'HH:mm"):''} onChange={e=>{const [date,time]=e.target.value.split('T');set(f.key,date&&time?localInstant(date,time,profile.timezone):'')}}/></label>
      if(f.kind==='book'||f.kind==='plan')return <label key={f.key}>{f.label}<select required={f.kind==='book'} value={String(value??'')} onChange={e=>set(f.key,e.target.value||null)}><option value="">Seç</option>{data.documents.filter(d=>d.kind===f.kind).map(d=><option key={d.id} value={d.id}>{'title'in d.data?d.data.title:''}</option>)}</select></label>
      if(f.options)return <label key={f.key}>{f.label}<select value={String(value??'')} onChange={e=>set(f.key,e.target.value)}>{Object.entries(f.options).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      if(f.kind==='rating'||f.kind==='optionalRating')return <label key={f.key}>{f.label}<select value={String(value??'')} onChange={e=>set(f.key,e.target.value?Number(e.target.value):null)}>{<option value="" disabled={f.kind==='rating'}>{f.kind==='rating'?'Puan seç':'Puansız'}</option>}{[1,2,3,4,5].map(i=><option key={i}>{i}</option>)}</select></label>
      return <label key={f.key}>{f.label}<input required={f.kind==='required'||f.kind==='number'} list={f.kind==='alternative'?'alternative-list':undefined} type={f.kind==='required'||f.kind==='alternative'?'text':f.kind==='optionalNumber'?'number':f.kind??'text'} min={f.kind==='number'||f.kind==='optionalNumber'?0:undefined} max={f.max} step={kind==='meal'?'any':undefined} value={String(value??'')} onChange={e=>set(f.key,f.kind==='number'||f.kind==='optionalNumber'?(e.target.value?e.target.valueAsNumber:null):(f.kind==='time'||f.kind==='date')?(e.target.value||null):e.target.value)}/>{f.kind==='alternative'&&<datalist id="alternative-list">{alternatives.map(a=><option key={a} value={a}/>)}</datalist>}</label>
    })}</div>
    {message&&<p className="error" role="alert">{message}</p>}
    <div className="form-actions">{initial&&<Button variant="outline" disabled={busy} type="button" onClick={async()=>{setBusy(true);try{await save({action:'remove',table:'documents',id:initial.id});notice('Kayıt silindi.');onClose()}catch(e){setMessage(e instanceof Error?e.message:'Silinemedi.')}finally{setBusy(false)}}}><Trash2 size={15}/> Sil</Button>}<Button disabled={busy}>Kaydet</Button></div>
  </form>
}
