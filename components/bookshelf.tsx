'use client'

import { useState } from 'react'
import Image from 'next/image'
import { BookOpen, Pencil, Plus, Upload } from 'lucide-react'
import { usePhotoLibrary } from './photos'
import { useLife } from './shell'
import { Button } from './ui/button'
import { Empty } from './page-parts'
import { Modal } from './ui/dialog'
import type { DomainDocument } from '@/lib/schema'
import { formatNumber } from '@/lib/tracking'

type Book = Extract<DomainDocument,{kind:'book'}>
const labels = {want:'Okumak istiyorum',reading:'Okuyorum',complete:'Tamamlandı'} as const
type BookStatus = keyof typeof labels

export function Bookshelf() {
  const {data,today,demo,open,notice}=useLife()
  const {photos,error,reload}=usePhotoLibrary('book')
  const [status,setStatus]=useState<BookStatus|'all'>('all')
  const [editing,setEditing]=useState<Book|null>(null)
  const [busy,setBusy]=useState(false)
  const books = data.documents.filter((d): d is Book => d.kind==='book')
    .filter(d=>status==='all'||d.data.status===status)

  return <section className="card panel form-stack">
    <div className="card-title">
      <h2>Kitaplık</h2><Button variant="outline" onClick={()=>open({kind:'book'})}><Plus size={16}/> Kitap ekle</Button>
    </div>
    <div className="chip-row">
      <Button variant={status==='all'?'default':'outline'} onClick={()=>setStatus('all')} aria-pressed={status==='all'}>Tümü</Button>
      {Object.entries(labels).map(([key,label])=><Button key={key} aria-pressed={status===key} variant={status===key?'default':'outline'} onClick={()=>setStatus(key as BookStatus)}>{label}</Button>)}
    </div>
    {error&&<p className="error" role="alert">{error}</p>}
    {books.length===0&&<Empty>Bu görünümde kitap yok.</Empty>}
    {books.map(book=>{
      const {title,author,pages,current,coverKey}=book.data
      const cover=photos.find(photo=>photo.bookKey===(coverKey??book.id))
      const percent=Math.round(current/pages*100)
      return <article className="book-row" key={book.id}>
        {cover?.url?<Image className="book-cover" src={cover.url} unoptimized alt={title+' kapağı'} width={48} height={66}/>:<span className="book-cover"><BookOpen size={23}/></span>}
        <div className="book-meta"><h3>{title}</h3><p className="muted">{author||labels[book.data.status]}</p>
          <progress className="book-progress" value={current} max={pages} aria-label={title+' okuma ilerlemesi'}/>
          <small>{formatNumber(current)} / {formatNumber(pages)} sayfa · %{percent}</small>
        </div>
        <div className="row-actions"><button className="icon-button" aria-label={title+' düzenle'} onClick={()=>open({kind:'book',document:book})}><Pencil size={16}/></button>
          {!demo&&<button className="icon-button" aria-label={title+' kapağını yönet'} onClick={()=>setEditing(book)}><Upload size={16}/></button>}
        </div>
      </article>
    })}
    {editing&&<Modal title="Kitap kapağı" description={editing.data.title} open onClose={()=>setEditing(null)}>
      <form className="form-stack spaced" onSubmit={async event=>{
        event.preventDefault()
        const form=new FormData(event.currentTarget)
        form.set('category','book')
        form.set('date',today)
        form.set('bookKey',editing.data.coverKey??editing.id)
        setBusy(true)
        try{
          const response=await fetch('/api/photos',{method:'POST',body:form})
          if(!response.ok)throw new Error((await response.json()).error)
          reload()
          setEditing(null)
          notice('Kitap kapağı kaydedildi.')
        }catch(error){notice(error instanceof Error?error.message:'Kapak yüklenemedi.')}
        finally{setBusy(false)}
      }}>
        <label>Kapak fotoğrafı<input type="file" name="file" accept="image/jpeg,image/png,image/webp" required/></label>
        <Button disabled={busy}>{busy?'Yükleniyor…':'Kapağı kaydet'}</Button>
      </form>
    </Modal>}
  </section>
}
