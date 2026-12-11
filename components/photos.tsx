'use client'
import { useEffect,useState } from 'react'
import { Button } from './ui/button'
import { useLife } from './shell'
import { dateLabel } from '@/lib/tracking'
import { Empty } from './page-parts'
import type { Photo } from '@/lib/photo-backup'
import Image from 'next/image'

const labels={body:'Vücut',skin:'Cilt','hair-front':'Ön saç çizgisi','hair-temples':'Şakaklar','hair-crown':'Tepe',dental:'Diş',screen:'Ekran süresi',book:'Kitap kapağı'}
type Category=keyof typeof labels
export function usePhotoLibrary(category?:Category) {
  const {demo}=useLife()
  const [photos,setPhotos]=useState<Photo[]>([])
  const [revision,setRevision]=useState(0)
  const [error,setError]=useState('')
  useEffect(()=>{
    if(demo)return
    const controller=new AbortController()
    const refresh=async()=>{
      try{
        const response=await fetch('/api/photos'+(category?'?category='+category:''),{cache:'no-store',signal:controller.signal})
        if(!response.ok)throw new Error('Fotoğraflar okunamadı.')
        setPhotos(await response.json())
        setError('')
      }catch{if(!controller.signal.aborted)setError('Fotoğraflar okunamadı.')}
    }
    void refresh()
    const timer=setInterval(()=>void refresh(),70000)
    return()=>{controller.abort();clearInterval(timer)}
  },[demo,revision,category])
  return {photos,error,reload:()=>setRevision(i=>i+1)}
}

export function Photos({categories}:{categories:Category[]}) {
  const {today,demo,notice}=useLife()
  const {photos,error,reload}=usePhotoLibrary(categories.length===1?categories[0]:undefined)
  const [busy,setBusy]=useState(false)
  const [selected,setSelected]=useState<string[]>([])
  const available=photos.filter(p=>categories.includes(p.category))
  const display=selected.length?available.filter(p=>selected.includes(p.id)):available
  return <section className="card panel form-stack"><h2>Özel fotoğraflar</h2>
    {demo?<p className="muted">Fotoğraf yüklemek için kişisel hesabına giriş yap.</p>:<form className="form-grid" onSubmit={async e=>{
      e.preventDefault();setBusy(true)
      try{const response=await fetch('/api/photos',{method:'POST',body:new FormData(e.currentTarget)});if(!response.ok)throw Error((await response.json()).error);reload();notice('Fotoğraf kaydedildi.')}catch(e){notice(e instanceof Error?e.message:'Fotoğraf yüklenemedi.')}finally{setBusy(false)}
    }}><label>Kategori<select name="category">{categories.map(c=><option key={c} value={c}>{labels[c]}</option>)}</select></label><label>Tarih<input type="date" name="date" defaultValue={today} required/></label>
      <label className="wide">Fotoğraf<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required/></label><Button className="wide" disabled={busy}>Özel fotoğraf yükle</Button>
    </form>}
    {available.length>1&&<div className="form-grid">{[0,1].map(i=><label key={i}>Karşılaştırma {i+1}<select value={selected[i]??''} onChange={e=>setSelected(old=>{const next=[...old];next[i]=e.target.value;return next.some(Boolean)?next:[]})}><option value="">Tümü</option>{available.map(p=><option key={p.id} value={p.id}>{dateLabel(p.date)} · {labels[p.category]}</option>)}</select></label>)}</div>}
    <div className="photo-grid">{display.map(p=><div className="card panel" key={p.id}>{p.url&&<Image src={p.url} unoptimized alt={labels[p.category]+' ilerleme fotoğrafı'} width={420} height={420}/>}<p>{dateLabel(p.date)}</p><Button variant="outline" onClick={async()=>{
      if(!window.confirm('Fotoğraf kalıcı olarak silinsin mi?'))return
      const r=await fetch('/api/photos',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:p.id})})
      if(r.ok){setSelected([]);reload()}else notice('Fotoğraf silinemedi.')
    }}>Sil</Button></div>)}</div>
    {error?<p className="error" role="alert">{error}</p>:!available.length&&<Empty>Henüz fotoğraf yüklenmedi.</Empty>}
  </section>
}
