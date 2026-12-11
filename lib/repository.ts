import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { emptyData, validValue, type Data, type DomainDocument, type Entry, type Mutation, type Parameter } from './schema'
import { starterData } from './catalog'
import { dayInZone,derivedParameter,revisionSettings } from './tracking'

export async function getProfile(client: SupabaseClient) {
  const { data,error } = await client.from('profiles').select('data').maybeSingle()
  if (error) throw error
  return data ? data.data as Data['profile'] : null
}

async function rows<T>(client: SupabaseClient, table: string): Promise<T[]> {
  const values: T[] = []
  for (let offset = 0;; offset += 500) {
    const {data,error} = await client.from(table).select('data').order('created_at').order('id').range(offset,offset+499)
    if (error) throw error
    values.push(...data.map(row => row.data as T))
    if (data.length < 500) return values
  }
}

export async function readData(client: SupabaseClient): Promise<Data> {
  const [profile,categories,parameters,rules,entries,documents] = await Promise.all([
    getProfile(client), rows<Data['categories'][number]>(client,'categories'),
    rows<Parameter>(client,'tracking_parameters'), rows<Data['rules'][number]>(client,'parameter_rules'),
    rows<Entry>(client,'parameter_entries'), rows<DomainDocument>(client,'domain_records'),
  ])
  return { profile,categories,parameters,rules,entries,documents }
}

export class InputError extends Error {}
async function ownedParameter(client: SupabaseClient, id: string) {
  const { data,error } = await client.from('tracking_parameters').select('data').eq('id',id).maybeSingle()
  if (error || !data) throw new InputError('Parametre bulunamadı.')
  return data.data as Parameter
}
async function checkDocumentLinks(client: SupabaseClient, doc: DomainDocument) {
  const links: [string | null, string][] = []
  if(doc.kind==='workout'&&doc.data.restDay&&(doc.data.sets.length||doc.data.duration||doc.data.cardio))throw new InputError('Dinlenme gününde antrenman süresi ve setler boş olmalı.')
  if (doc.kind === 'reading') links.push([doc.data.book,'book'])
  if (doc.kind === 'workout') links.push([doc.data.plan,'plan'],...doc.data.sets.map(s=>[s.exercise,'exercise'] as [string,string]))
  if (doc.kind === 'plan') links.push(...doc.data.exercises.map(i=>[i,'exercise'] as [string,string]))
  const ids = [...new Set(links.map(([id])=>id).filter((id): id is string=>!!id))]
  if (!ids.length) return
  const {data,error} = await client.from('domain_records').select('id,kind').in('id',ids)
  if (error || links.some(([id,kind])=>id && !data.some(r=>r.id===id && r.kind===kind))) throw new InputError('Bağlantılı kayıt bulunamadı.')
}

export async function mutate(client: SupabaseClient, op: Mutation) {
  let response
  switch (op.action) {
    case 'onboard':
      response = await client.rpc('reset_restore',{payload:starterData(op.value),onboarding:true}); break
    case 'profile':
      response = await client.rpc('reset_save_profile',{p:op.value,defaults:starterData({...op.value,start:dayInZone(op.value.timezone)})}); break
    case 'parameter': {
      if (op.rule && op.rule.parameterId !== op.value.id) throw new InputError('Hedef parametreyle eşleşmiyor.')
      const { data:existing,error } = await client.from('tracking_parameters').select('data').eq('id',op.value.id).maybeSingle()
      if(error) throw error
      if(existing&&op.rule) {
        const profile=await getProfile(client)
        if(op.rule.effective<dayInZone(profile?.timezone)) throw new InputError('Geçmiş bir hedef değiştirilemez.')
      }
      if(op.value.trackingFrequency==='custom'&&!op.value.end) throw new InputError('Özel takip sıklığı için bitiş tarihi seç.')
      if(existing && (existing.data.kind !== op.value.kind || existing.data.multiple !== op.value.multiple)) {
        const {count,error} = await client.from('parameter_entries').select('id',{count:'exact',head:true}).eq('parameter_id',op.value.id)
        if(error) throw error
        if(count) throw new InputError('Kayıtlı bir parametrenin veri türü ve giriş biçimi değiştirilemez.')
      }
      response = await client.rpc('reset_save_parameter',{ p:op.value,r:op.rule ?? null }); break
    }
    case 'rule': {
      const parameter = await ownedParameter(client,op.value.parameterId)
      const {data:profile} = await client.from('profiles').select('data').maybeSingle()
      if(op.value.effective < dayInZone(profile?.data.timezone)) throw new InputError('Yeni hedef için bugün veya ileride bir tarih seç.')
      const {data:existing} = await client.from('parameter_rules').select('id').eq('parameter_id',op.value.parameterId).eq('effective',op.value.effective).maybeSingle()
      const value = { ...op.value,...revisionSettings(parameter),id:existing?.id ?? op.value.id }
      response = await client.from('parameter_rules').upsert({ id:value.id,parameter_id:value.parameterId,effective:value.effective,data:value },{onConflict:'parameter_id,effective'}); break
    }
    case 'entry': {
      const p = await ownedParameter(client,op.value.parameterId)
      if(derivedParameter(p)) throw new InputError('Bu ölçüm modül kayıtlarından hesaplanır.')
      if(!validValue(p,op.value.value)) throw new InputError('Girdiğin değer bu parametre için geçersiz.')
      const value = op.value
      response = await client.from('parameter_entries').upsert({id:value.id,parameter_id:value.parameterId,record_date:value.date,occurred_at:value.timestamp,single_entry:!p.multiple,data:value}); break
    }
    case 'document': {
      await checkDocumentLinks(client,op.value)
      const doc = op.value
      if(doc.kind==='book') {
        const {data:existing,error}=await client.from('domain_records').select('data').eq('id',doc.id).maybeSingle()
        if(error) throw error
        doc.data.coverKey=existing?.data?.data?.coverKey ?? doc.id
      }
      response = await client.from('domain_records').upsert({id:doc.id,kind:doc.kind,parent_id:doc.parentId,record_date:doc.date,data:doc}); break
    }
    case 'category':
      response = await client.from('categories').upsert({id:op.value.id,data:op.value}); break
    case 'parameterOrder':
      response = await client.rpc('reset_reorder',{ids:op.ids}); break
    case 'remove': {
      const table = { entries:'parameter_entries',documents:'domain_records',rules:'parameter_rules',categories:'categories' }[op.table]
      if(op.table==='rules') {
        const {data} = await client.from('parameter_rules').select('effective').eq('id',op.id).maybeSingle()
        const profile = await getProfile(client)
        if(data && data.effective <= dayInZone(profile?.timezone)) throw new InputError('Geçerli ya da geçmiş hedef silinemez.')
      }
      response = await client.from(table).delete().eq('id',op.id); break
    }
    case 'restore': {
      const data = op.value.data
      if (!data.profile) throw new InputError('Yedekte profil bulunamadı.')
      const parameters = new Map(data.parameters.map(p=>[p.id,p]))
      if (data.entries.some(e=>!parameters.has(e.parameterId) || !validValue({...parameters.get(e.parameterId)!,min:null,max:null,options:Array.isArray(e.value)?e.value:typeof e.value==='string'?[e.value]:[]},e.value)) ||
          data.rules.some(r=>!parameters.has(r.parameterId))) throw new InputError('Yedekte geçersiz parametre bağlantıları var.')
      const existing = new Map<string,string>()
      for (const collection of [data.categories,data.parameters,data.rules,data.entries,data.documents]) {
        for (const row of collection) {
          if(existing.has(row.id)) throw new InputError('Yedekte tekrarlanan kayıt kimliği var.')
          existing.set(row.id,crypto.randomUUID())
        }
      }
      const documentIds = new Map(data.documents.map(d=>[d.id,d.kind]))
      const linked = (value:string, kind:string) => {
        if(documentIds.get(value)!==kind) throw new InputError('Yedekte geçersiz bağlantılı kayıt var.')
        return existing.get(value)!
      }
      const documents = data.documents.map(doc=>{
        const base = { ...doc,id:existing.get(doc.id)!,parentId:doc.parentId ? existing.get(doc.parentId)! : null }
        if(doc.kind==='book') return {...base,data:{...doc.data,coverKey:doc.data.coverKey??doc.id}}
        if(doc.kind==='reading') return {...base,data:{...doc.data,book:linked(doc.data.book,'book')}}
        if(doc.kind==='plan') return {...base,data:{...doc.data,exercises:doc.data.exercises.map(id=>linked(id,'exercise'))}}
        if(doc.kind==='workout') return {...base,data:{...doc.data,plan:doc.data.plan?linked(doc.data.plan,'plan'):null,sets:doc.data.sets.map(s=>({...s,exercise:linked(s.exercise,'exercise')}))}}
        return base
      })
      const payload = {...emptyData,profile:data.profile,documents,
        categories:data.categories.map(x=>({...x,id:existing.get(x.id)})),
        parameters:data.parameters.map(x=>({...x,id:existing.get(x.id)})),
        rules:data.rules.map(x=>({...x,id:existing.get(x.id),parameterId:existing.get(x.parameterId)})),
        entries:data.entries.map(x=>({...x,id:existing.get(x.id),parameterId:existing.get(x.parameterId)})),
      }
      response = await client.rpc('reset_restore',{payload}); break
    }
  }
  if (response.error) {
    if(response.error.code==='23505') throw new InputError('Bu tarih veya ad için zaten bir kayıt var.')
    if(response.error.code==='23503') throw new InputError('Bu işlem bağlantılı kayıtlar nedeniyle tamamlanamadı.')
    throw response.error
  }
}
