import { session, admin } from '@/lib/supabase'
import { mutationSchema } from '@/lib/schema'
import { InputError, mutate, readData } from '@/lib/repository'
import { sameOrigin, jsonError } from '@/lib/http'

export async function GET() {
  const auth = await session()
  if(!auth) return jsonError('Oturum açman gerekiyor.',401)
  try { return Response.json(await readData(auth.client)) }
  catch { return jsonError('Kayıtlar yüklenemedi.',500) }
}
export async function POST(req: Request) {
  if(!sameOrigin(req)) return jsonError('İstek doğrulanamadı.',403)
  const auth = await session()
  if(!auth) return jsonError('Oturum açman gerekiyor.',401)
  const length = Number(req.headers.get('content-length'))
  if(length > 4_000_000) return jsonError('Yedek dosyası çok büyük.',413)
  const body = await req.text()
  if(body.length > 4_000_000) return jsonError('Yedek dosyası çok büyük.',413)
  let raw
  try { raw = JSON.parse(body) } catch { return jsonError('Geçersiz istek.',400) }
  const op = mutationSchema.safeParse(raw)
  if(!op.success) return jsonError('Alanları ve değerleri kontrol et.',400)
  try { await mutate(auth.client,op.data); return Response.json({ok:true}) }
  catch (error) { return error instanceof InputError ? jsonError(error.message,400) : jsonError('İşlem tamamlanamadı. Tekrar dene.',500) }
}
export async function DELETE(req: Request) {
  if(!sameOrigin(req)) return jsonError('İstek doğrulanamadı.',403)
  const auth = await session()
  if(!auth) return jsonError('Oturum açman gerekiyor.',401)
  const privileged = admin()
  if(!privileged) return jsonError('Hesap silme için sunucu yapılandırması gerekli.',503)
  const body = await req.json().catch(()=>null)
  if(typeof body?.password !== 'string' || !auth.user.email) return jsonError('Parolanı gir.',400)
  const verified = await auth.client.auth.signInWithPassword({email:auth.user.email,password:body.password})
  if(verified.error || verified.data.user.id!==auth.user.id) return jsonError('Parola doğrulanamadı.',400)
  const bucket = privileged.storage.from('reset-private')
  for (;;) {
    const files = await bucket.list(auth.user.id,{limit:100})
    if(files.error) return jsonError('Dosyalar okunamadı.',500)
    if(!files.data.length) break
    const result = await bucket.remove(files.data.map(f=>auth.user.id+'/'+f.name))
    if(result.error) return jsonError('Dosyalar silinemedi.',500)
  }
  const signout = await auth.client.auth.signOut({scope:'global'})
  if(signout.error) return jsonError('Oturumlar kapatılamadı.',500)
  const result = await privileged.auth.admin.deleteUser(auth.user.id)
  if(result.error) return jsonError('Hesap silinemedi.',500)
  return Response.json({ok:true})
}
