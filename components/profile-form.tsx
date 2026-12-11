'use client'
import { useState } from 'react'
import { useForm,useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { profileSchema, sections, type Profile } from '@/lib/schema'
import { defaultProfile, moduleNames } from '@/lib/catalog'
import { send } from '@/lib/client'
import { Button } from './ui/button'

const steps = ['Profil','Program','Rutin ve modüller']
export function ProfileForm({ initial, onboarding, onSave }: { initial?: Profile; onboarding?: boolean; onSave?: (profile:Profile)=>Promise<void> }) {
  const router = useRouter()
  const [step,setStep] = useState(0)
  const [message,setMessage] = useState('')
  const {register,handleSubmit,control,setValue,trigger,formState:{errors,isSubmitting}} = useForm<Profile>({defaultValues:initial ?? defaultProfile(),resolver:zodResolver(profileSchema)})
  const modules = useWatch({control,name:'modules'})
  const duration = useWatch({control,name:'duration'})
  const timezone = useWatch({control,name:'timezone'})
  const next = async () => {
    const fields = step===0 ? ['name','age','height','weight','targetWeight','units'] as const : ['start','duration','wake','bedtime','smokingBaseline','screenBaseline','timezone'] as const
    if(await trigger([...fields])) setStep(step+1)
  }
  const save = handleSubmit(async profile=>{
    setMessage('')
    try {
      if(onboarding) { await send({action:'onboard',value:profile}); router.replace('/dashboard'); router.refresh() }
      else if(onSave) { await onSave(profile); setMessage('Ayarların kaydedildi.') }
    } catch(error) { setMessage(error instanceof Error ? error.message : 'Kaydedilemedi.') }
  })
  const show = (i:number) => !onboarding || step===i
  return <form className="form-stack" onSubmit={save}>
    {onboarding && <ol className="step-list">{steps.map((label,i)=><li key={label} className={step===i?'current':''}>{i+1}. {label}</li>)}</ol>}
    {show(0) && <section className="form-section"><h2>Kişisel bilgilerin</h2><div className="form-grid">
      <label>Adın<input {...register('name')} autoComplete="given-name" /></label>
      <label>Yaş<input type="number" {...register('age',{valueAsNumber:true})} /></label>
      <label>Boy (cm)<input type="number" {...register('height',{valueAsNumber:true})} /></label>
      <label>Mevcut kilo (kg)<input type="number" step="0.1" {...register('weight',{valueAsNumber:true})} /></label>
      <label>Hedef kilo (kg)<input type="number" step="0.1" {...register('targetWeight',{valueAsNumber:true})} /></label>
      <label>Ölçüm birimleri<select {...register('units')}><option value="metric">Metrik</option><option value="imperial">İngiliz ölçü sistemi</option></select></label>
    </div></section>}
    {show(1) && <section className="form-section"><h2>Dönüşüm programın</h2><div className="form-grid">
      <label>Başlangıç tarihi<input type="date" {...register('start')} /></label>
      <label>Program süresi (gün)<input type="number" {...register('duration',{valueAsNumber:true})} /></label>
      <div className="chip-row wide">{[30,60,90].map(n=><Button type="button" key={n} variant={duration===n?'default':'outline'} onClick={()=>setValue('duration',n)}>{n} gün</Button>)}</div>
      <label>Hedef uyanma saati<input type="time" {...register('wake')} /></label>
      <label>Hedef yatış saati<input type="time" {...register('bedtime')} /></label>
      <label>Günlük sigara başlangıç düzeyi<input type="number" {...register('smokingBaseline',{valueAsNumber:true})} /></label>
      <label>Günlük ekran süresi (dk)<input type="number" {...register('screenBaseline',{valueAsNumber:true})} /></label>
      <label>Fiziksel aktivite düzeyi<select {...register('activity')}><option value="low">Düşük</option><option value="medium">Orta</option><option value="high">Yüksek</option></select></label>
      <label>Saat dilimi<input list="zones" {...register('timezone')} /><datalist id="zones">{[...new Set(['Europe/Istanbul',timezone,...Intl.supportedValuesOf('timeZone')])].map(zone=><option key={zone} value={zone} />)}</datalist></label>
      <label className="wide">Kişisel gelişim hedefleri<textarea {...register('goals')} /></label>
    </div></section>}
    {show(2) && <section className="form-section"><h2>Rutin ve takip modülleri</h2>
      <label>Günlük rutinlerin<textarea {...register('dailyRoutines')} placeholder="Her satıra bir rutin yaz" /></label>
      <div className="chip-row">{sections.map(key=><Button key={key} type="button" aria-pressed={modules.includes(key)} variant={modules.includes(key)?'default':'outline'} onClick={()=>setValue('modules',modules.includes(key)?modules.filter(m=>m!==key):[...modules,key])}>{moduleNames[key]}</Button>)}</div>
    </section>}
    {!onboarding && <section className="form-section"><h2>Tercihler</h2><div className="form-grid">
      <label>Tema<select {...register('theme')}><option value="dark">Koyu</option><option value="light">Açık</option><option value="system">Sistem</option></select></label>
      <label>Özel alanın adı<input {...register('privateName')} /></label>
      <label>Paket fiyatı (₺)<input type="number" step="0.01" {...register('packPrice',{valueAsNumber:true})} /></label>
      <label>Paketteki sigara sayısı<input type="number" {...register('packCount',{valueAsNumber:true})} /></label>
      <label>Bırakma tarihi<input type="date" {...register('quitDate',{setValueAs:value=>value||null})} /></label>
      <div className="form-grid wide">{[0,1,2].map(i=><label key={i}>Su kısayolu {i+1} (ml)<input type="number" {...register(('waterPresets.'+i) as 'waterPresets.0',{valueAsNumber:true})} /></label>)}</div>
      <label className="check-label"><input type="checkbox" {...register('reminders')} /> Uygulama içi hatırlatmalar</label>
      <label className="check-label"><input type="checkbox" {...register('badges')} /> Başarı rozetleri</label>
      <label className="check-label"><input type="checkbox" {...register('showBmi')} /> Fitness sayfasında VKİ göster</label>
    </div></section>}
    {Object.keys(errors).length>0 && <p className="error" role="alert">İşaretli adımda eksik veya geçersiz alan var. </p>}
    {message && <p role="status">{message}</p>}
    <div className="form-actions">
      {onboarding && step>0 && <Button type="button" variant="outline" onClick={()=>setStep(step-1)}><ArrowLeft size={16}/> Geri</Button>}
      {onboarding && step<2 ? <Button type="button" onClick={next}>Devam et <ArrowRight size={16}/></Button> : <Button disabled={isSubmitting}>{onboarding?'Programı başlat':'Ayarları kaydet'}</Button>}
    </div>
  </form>
}
