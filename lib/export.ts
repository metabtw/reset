import type { Data } from './schema'

function cell(value:unknown) {
  let text = typeof value==='string'?value:JSON.stringify(value??'')
  if(/^[\s\uFEFF]*[=+@-]/.test(text))text="'"+text
  return '"'+text.replaceAll('"','""')+'"'
}

const documentLabels={
  sleep:'Uyku',book:'Kitap',reading:'Okuma seansı',exercise:'Egzersiz',plan:'Antrenman planı',
  workout:'Antrenman',meal:'Öğün',product:'Bakım ürünü',journal:'Günlük',urge:'Özel kayıt',appointment:'Randevu',
}
export function exportCsv(data:Data) {
  const parameters=new Map(data.parameters.map(p=>[p.id,p]))
  const rows:unknown[][]=[['Tarih','Zaman (UTC)','Tür','Ad','Değer','Birim','Not']]
  for(const entry of data.entries){
    const p=parameters.get(entry.parameterId)
    rows.push([entry.date,entry.timestamp??'','Takip kaydı',p?.name??'',entry.value,p?.unit??'',entry.note])
  }
  for(const document of data.documents){
    const label=documentLabels[document.kind]
    rows.push([document.date,document.kind==='sleep'?document.data.wake:'',label,
      'title'in document.data?document.data.title:label,document.data,'',document.data.note])
  }
  return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n')
}
