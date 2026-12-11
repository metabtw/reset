import { z } from 'zod'
import { createHash } from 'node:crypto'
import { photoCategories,photoInfo } from '@/lib/photo-backup'
import { session } from '@/lib/supabase'
import { sameOrigin,jsonError } from '@/lib/http'

const types:Record<string,string>={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}

export async function GET(req:Request) {
  const auth=await session()
  if(!auth)return jsonError('Oturum açman gerekiyor.',401)
  const fileId = new URL(req.url).searchParams.get('attachment')
  if(fileId) {
    if(!z.uuid().safeParse(fileId).success)return jsonError('Fotoğraf bulunamadı.',404)
    const photo=await auth.client.from('progress_photos').select('path').eq('id',fileId).maybeSingle()
    if(photo.error||!photo.data)return jsonError('Fotoğraf bulunamadı.',404)
    const file=await auth.client.storage.from('reset-private').download(photo.data.path)
    if(file.error)return jsonError('Fotoğraf indirilemedi.',500)
    return new Response(file.data,{headers:{'Content-Type':file.data.type,'Content-Disposition':'attachment','Cache-Control':'private, no-store'}})
  }
  const category=z.enum(photoCategories).safeParse(new URL(req.url).searchParams.get('category'))
  const query=auth.client.from('progress_photos').select('id,path,category,record_date,book_key').order('created_at',{ascending:false}).order('id')
  if(category.success)query.eq('category',category.data)
  const result=await query
  if(result.error)return jsonError('Fotoğraflar okunamadı.',500)
  if(!result.data.length)return Response.json([])
  const keys=result.data.flatMap(p=>p.book_key?[p.book_key]:[])
  const books=keys.length?await auth.client.from('domain_records').select('id,data').eq('kind','book'):null
  if(books?.error)return jsonError('Kitap kapakları okunamadı.',500)
  const bookKeys=new Set(books?.data?.map(b=>b.data.data.coverKey??b.id))
  const urls=await auth.client.storage.from('reset-private').createSignedUrls(result.data.map(p=>p.path),90)
  if(urls.error)return jsonError('Fotoğraf bağlantısı oluşturulamadı.',500)
  return Response.json(result.data.map((p,i)=>({id:p.id,category:p.category,date:p.record_date,bookKey:bookKeys.has(p.book_key)?p.book_key:null,url:urls.data[i]?.signedUrl??null})))
}
export async function POST(req:Request) {
  if(!sameOrigin(req))return jsonError('İstek doğrulanamadı.',403)
  const auth=await session()
  if(!auth)return jsonError('Oturum açman gerekiyor.',401)
  if(Number(req.headers.get('content-length'))>4_250_000)return jsonError('Fotoğraf en fazla 4 MB olabilir.',413)
  const form=await req.formData().catch(()=>null)
  if(!form)return jsonError('Dosya okunamadı.',400)
  const file=form.get('file')
  const fields=photoInfo.safeParse({...Object.fromEntries(form),bookKey:form.get('bookKey')||null})
  if(!fields.success||!(file instanceof File)||!types[file.type]||file.size<8||file.size>4_194_304)return jsonError('4 MB altında JPEG, PNG veya WebP yükle.',400)
  if(fields.data.bookKey) {
    if(fields.data.category!=='book') return jsonError('Bu fotoğraf kategorisi kitaba bağlanamaz.',400)
    const books=await auth.client.from('domain_records').select('id,data').eq('kind','book')
      .or(`id.eq.${fields.data.bookKey},data->data->>coverKey.eq.${fields.data.bookKey}`)
    if(books.error||!books.data.some(b=>(b.data.data.coverKey??b.id)===fields.data.bookKey))return jsonError('Kitap bulunamadı.',404)
  }
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer())
  const valid=file.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:file.type==='image/png'?bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71:Buffer.from(bytes).toString('ascii',0,4)==='RIFF'&&Buffer.from(bytes).toString('ascii',8,12)==='WEBP'
  if(!valid)return jsonError('Fotoğraf biçimi geçersiz.',400)
  const fingerprint=createHash('sha256')
    .update(auth.user.id+'|'+fields.data.category+'|'+fields.data.date+'|'+file.type+(fields.data.bookKey?'|'+fields.data.bookKey:''))
    .update(Buffer.from(await file.arrayBuffer())).digest('hex')
  const id=[fingerprint.slice(0,8),fingerprint.slice(8,12),'4'+fingerprint.slice(13,16),'8'+fingerprint.slice(17,20),fingerprint.slice(20,32)].join('-')
  const duplicate=await auth.client.from('progress_photos').select('id').eq('id',id).maybeSingle()
  if(duplicate.data)return Response.json({ok:true})
  const path=auth.user.id+'/'+id+'.'+types[file.type]
  const bucket=auth.client.storage.from('reset-private')
  const upload=await bucket.upload(path,file,{contentType:file.type,cacheControl:'0',upsert:false})
  if(upload.error)return jsonError('Fotoğraf yüklenemedi.',500)
  const result=await auth.client.from('progress_photos').insert({id,path,category:fields.data.category,record_date:fields.data.date,book_key:fields.data.bookKey??null})
  if(result.error){await bucket.remove([path]);return jsonError(result.error.code==='23503'?'Kitap bulunamadı.':'Fotoğraf kaydedilemedi.',result.error.code==='23503'?404:500)}
  return Response.json({ok:true})
}
export async function DELETE(req:Request) {
  if(!sameOrigin(req))return jsonError('İstek doğrulanamadı.',403)
  const auth=await session()
  if(!auth)return jsonError('Oturum açman gerekiyor.',401)
  const input=z.object({id:z.uuid()}).safeParse(await req.json().catch(()=>null))
  if(!input.success)return jsonError('Fotoğraf kimliği geçersiz.',400)
  const photo=await auth.client.from('progress_photos').select('path').eq('id',input.data.id).maybeSingle()
  if(photo.error||!photo.data)return jsonError('Fotoğraf bulunamadı.',404)
  const file=await auth.client.storage.from('reset-private').remove([photo.data.path])
  if(file.error)return jsonError('Fotoğraf silinemedi.',500)
  const result=await auth.client.from('progress_photos').delete().eq('id',input.data.id)
  return result.error?jsonError('Fotoğraf kaydı silinemedi.',500):Response.json({ok:true})
}
