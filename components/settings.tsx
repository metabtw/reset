'use client'
import { useState } from 'react'
import Link from 'next/link'
import { ArrowDown,ArrowUp,ChevronRight,Download,LockKeyhole,LogOut } from 'lucide-react'
import { signOut } from '@/app/login/actions'
import { Button } from './ui/button'
import { PageTitle } from './page-parts'
import { useLife } from './shell'
import { ProfileForm } from './profile-form'
import { cardNames,moduleNames } from '@/lib/catalog'
import { fullBackup,photoBackup,photoInfo } from '@/lib/photo-backup'
import { z } from 'zod'
import { backupSchema } from '@/lib/schema'

const download=(name:string,body:string,type:string)=>{
  const url=URL.createObjectURL(new Blob([body],{type}))
  const a=document.createElement('a')
  a.href=url;a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1500)
}
const csvCell=(value:unknown)=>{
  let text=typeof value==='string'?value:JSON.stringify(value??'')
  if(/^[=+\-@\t\r\n]/.test(text))text="'"+text
  return '"'+text.replaceAll('"','""')+'"'
}

export function Settings() {
  const {profile,save,navigate,demo,notice}=useLife()
  const [tab,setTab]=useState('dashboard')
  const [cards,setCards]=useState(profile.cards)
  const move=(index:number,delta:number)=>{
    const copy=[...cards]
    const other=index+delta
    if(other<0||other>=copy.length)return
    ;[copy[other],copy[index]]=[copy[index],copy[other]]
    setCards(copy)
  }
  return <><PageTitle title="Profil ve ayarlar" subtitle="Programını, modüllerini ve kişisel alanını yönet."/>
    <div className="chip-row"><Button variant={tab==='dashboard'?'default':'outline'} onClick={()=>setTab('dashboard')}>Pano düzeni</Button><Button variant={tab==='profile'?'default':'outline'} onClick={()=>setTab('profile')}>Kişisel profil</Button><Button variant="outline" onClick={()=>navigate('settings/parameters')}>Parametreler</Button><Button variant="outline" onClick={()=>navigate('settings/privacy')}><LockKeyhole size={16}/> Gizlilik</Button></div>
    <div className="page-grid two spaced">
      <section className="card panel form-stack">
        {tab==='profile'?<ProfileForm initial={profile} onSave={value=>save({action:'profile',value})}/>:<>
          <h2>Pano düzeni</h2>{cards.map((card,i)=><div className="list-row" key={card.key}><span>{cardNames[card.key]}</span><div className="row-actions">
            <label className="check-label"><input type="checkbox" checked={card.visible} onChange={e=>setCards(cards.map((c,j)=>j===i?{...c,visible:e.target.checked}:c))}/> Göster</label>
            <label className="check-label"><input type="checkbox" checked={card.pinned} onChange={e=>setCards(cards.map((c,j)=>j===i?{...c,pinned:e.target.checked}:c))}/> Sabitle</label>
            <button className="icon-button" aria-label="Yukarı taşı" disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp size={15}/></button>
            <button className="icon-button" aria-label="Aşağı taşı" disabled={i===cards.length-1} onClick={()=>move(i,1)}><ArrowDown size={15}/></button>
          </div></div>)}
          <Button onClick={()=>void save({action:'profile',value:{...profile,cards}}).then(()=>notice('Pano düzeni kaydedildi.')).catch(e=>notice(e.message))}>Düzeni kaydet</Button>
        </>}
      </section>
      <div className="page-grid">
        <section className="card panel"><h2>Takip modülleri</h2>{profile.modules.map(m=><button className="list-row item-button" key={m} onClick={()=>navigate(m)}>{m==='private'?'Özel alan':moduleNames[m]}<ChevronRight size={17}/></button>)}</section>
        <section className="card panel form-stack"><h2>Uygulamayı yükle</h2><p className="muted">iPhone’da Safari paylaşım menüsünden “Ana Ekrana Ekle”yi seç. Android ve masaüstünde tarayıcının “Yükle” seçeneğini kullan.</p>
          {demo?<Button asChild variant="outline"><Link href="/login">Kişisel hesaba giriş yap</Link></Button>:<form action={signOut}><Button variant="outline"><LogOut size={16}/> Çıkış yap</Button></form>}
        </section>
      </div>
    </div>
  </>
}

export function Privacy() {
  const {data,demo,save,notice}=useLife()
  const [file,setFile]=useState<File|null>(null)
  const [password,setPassword]=useState('')
  const [confirm,setConfirm]=useState(false)
  const [busy,setBusy]=useState(false)
  const exportFull=async()=>{
    setBusy(true)
    try{
      const result=await fetch('/api/photos',{cache:'no-store'})
      if(!result.ok)throw Error('Fotoğraf listesi indirilemedi.')
      const list=z.array(photoInfo.extend({id:z.uuid()})).parse(await result.json())
      const photos=[]
      for(const p of list){
        const response=await fetch('/api/photos?attachment='+encodeURIComponent(p.id),{cache:'no-store'})
        if(!response.ok)throw Error('Fotoğraf indirilemedi.')
        const blob=await response.blob()
        const content=await new Promise<string>((resolve,reject)=>{
          const reader=new FileReader()
          reader.onerror=reject
          reader.onload=()=>resolve(String(reader.result).split(',')[1]??'')
          reader.readAsDataURL(blob)
        })
        const parsed=photoBackup.safeParse({category:p.category,date:p.date,mime:blob.type,content})
        if(!parsed.success)throw Error('Fotoğraf biçimi yedeğe uygun değil.')
        photos.push(parsed.data)
      }
      download('reset-tam-yedek-v2.json',JSON.stringify({version:2,data,photos}),'application/json')
    }catch(e){notice(e instanceof Error?e.message:'Tam yedek indirilemedi.')}
    finally{setBusy(false)}
  }
  const restore=async()=>{
    if(!file||!window.confirm('Mevcut takip kayıtlarını bu yedekle değiştirmek istiyor musun?'))return
    setBusy(true)
    let restored=false
    try{
      if(file.size>60_000_000)throw Error('Yedek dosyası çok büyük.')
      const raw=JSON.parse(await file.text())
      const parsed=raw?.version===2?fullBackup.safeParse(raw):backupSchema.safeParse(raw)
      if(!parsed.success)throw Error('Dosya geçerli bir RESET v1 veya v2 yedeği değil.')
      await save({action:'restore',value:{version:1,data:parsed.data.data}})
      restored=true
      if(!demo&&'photos' in parsed.data)for(const p of parsed.data.photos){
        const bytes=Uint8Array.from(atob(p.content),c=>c.charCodeAt(0))
        const form=new FormData()
        form.set('category',p.category);form.set('date',p.date)
        form.set('file',new Blob([bytes],{type:p.mime}),'fotoğraf')
        const response=await fetch('/api/photos',{method:'POST',body:form})
        if(!response.ok)throw Error('Fotoğraf yüklenemedi.')
      }
      notice('Yedek geri yüklendi.')
    }catch(e){notice(restored?'Takip verileri yüklendi. Bazı fotoğraflar yüklenemedi. Aynı yedeği yeniden deneyebilirsin.':e instanceof Error?e.message:'Yedek geri yüklenemedi.')}
    finally{setBusy(false)}
  }
  return <><PageTitle title="Gizlilik ve veriler" subtitle="Verilerini indir, geri yükle veya hesabını sil."/>
    <div className="page-grid two">
      <section className="card panel form-stack"><h2>Verileri dışa aktar</h2><p className="muted">JSON yedeği profil, hedef, rutin ve kayıtları içerir. Fotoğrafları dahil etmek için tam yedeği kullan.</p><div className="chip-row">
        <Button variant="outline" onClick={()=>download('reset-yedek-v1.json',JSON.stringify({version:1,data},null,2),'application/json')}><Download size={17}/> JSON yedeği</Button>
        {!demo&&<Button variant="outline" disabled={busy} onClick={()=>void exportFull()}><Download size={17}/> Fotoğraflarla tam yedek</Button>}
        <Button variant="outline" onClick={()=>{const rows=[['Tarih','Parametre','Değer','Birim','Not'],...data.entries.map(e=>{const p=data.parameters.find(p=>p.id===e.parameterId);return [e.date,p?.name,e.value,p?.unit,e.note]})];download('reset-kayitlar.csv','\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'),'text/csv')}}><Download size={17}/> CSV kayıtları</Button>
      </div></section>
      <section className="card panel form-stack"><h2>Yedeği geri yükle</h2><p className="muted">Bu işlem mevcut takip kayıtlarının yerine yedektekileri yükler.</p><label>JSON dosyası<input type="file" accept=".json,application/json" onChange={e=>setFile(e.target.files?.[0]??null)}/></label>
        <Button disabled={!file||busy} onClick={()=>void restore()}>Yedeği yükle</Button>
      </section>
      {!demo&&<section className="card panel form-stack"><h2>Hesabı sil</h2><p className="muted">Hesabın, takip verilerin ve özel fotoğrafların kalıcı olarak silinir.</p>
        <label>Parola<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label><label className="check-label"><input type="checkbox" checked={confirm} onChange={e=>setConfirm(e.target.checked)}/> Kalıcı silmeyi onaylıyorum.</label>
        <Button variant="outline" disabled={!confirm||!password||busy} onClick={async()=>{
          setBusy(true)
          try{const result=await fetch('/api/data',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});if(!result.ok)throw Error((await result.json()).error);location.replace('/login')}catch(e){notice(e instanceof Error?e.message:'Hesap silinemedi.');setBusy(false)}
        }}>Hesabı kalıcı olarak sil</Button></section>}
    </div>
  </>
}
