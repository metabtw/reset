import type { Mutation } from './schema'

export async function send(op: Mutation) {
  const response = await fetch('/api/data', {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(op),
  })
  if(!response.ok) {
    const body = await response.json().catch(()=>null)
    throw new Error(body?.error ?? 'İşlem tamamlanamadı.')
  }
}
