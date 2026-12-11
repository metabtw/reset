import type { Data,Parameter,Profile } from './schema'
import { parameterPrivate, aggregate,dailyProgress,dayList,documentsOn,observations,ruleAt,sleepMinutes } from './tracking'

export const domainSeries = {
  sleep:'Uyku süresi', wake:'Uyanma saati', wakeOffset:'Uyanma tutarlılığı', savings:'Tahmini sigara tasarrufu', recovered:'Kazanılan ekran süresi',
  reading:'Okunan sayfa', workout:'Antrenman sıklığı', completion:'Rutin tutarlılığı', mood:'Ruh hali', energy:'Enerji',
} as const
type Series = keyof typeof domainSeries

export function parameterDay(data:Data, p:Parameter|undefined, day:string) {
  if(!p)return null
  const value=aggregate(observations(data,p).filter(e=>e.date===day),ruleAt(data.rules,p.id,day)?.aggregation??p.aggregation)
  return typeof value==='number'?value:typeof value==='boolean'?Number(value):null
}
export function seriesDay(data:Data, profile:Profile, key:string, day:string):number|null {
  const documents=documentsOn(data,day)
  const byTemplate=(template:string)=>parameterDay(data,data.parameters.find(p=>p.template===template&&!parameterPrivate(p)),day)
  switch(key as Series){
    case 'sleep': {
      const rows=documents.filter(d=>d.kind==='sleep'&&!d.data.nap)
      return rows.length?rows.reduce((sum,d)=>d.kind==='sleep'?sum+sleepMinutes(d.data.onset,d.data.wake):sum,0):null
    }
    case 'wake':case 'wakeOffset': {
      const session=documents.find(d=>d.kind==='sleep'&&!d.data.nap)
      if(session?.kind!=='sleep')return null
      const parts=new Intl.DateTimeFormat('tr-TR',{hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:profile.timezone}).format(new Date(session.data.wake)).split(':').map(Number)
      const clock=parts[0]*60+parts[1]
      if(key==='wake')return clock
      const [hour,minute]=profile.wake.split(':').map(Number)
      const difference=Math.abs(clock-hour*60-minute)
      return Math.min(difference,1440-difference)
    }
    case 'savings': {const value=byTemplate('cigarettes');return value===null?null:(profile.smokingBaseline-value)*profile.packPrice/profile.packCount}
    case 'recovered': {const value=byTemplate('screen');return value===null?null:profile.screenBaseline-value}
    case 'reading':{const rows=documents.filter(d=>d.kind==='reading');return rows.length?rows.reduce((sum,d)=>d.kind==='reading'?sum+d.data.pages:sum,0):null}
    case 'workout':{const rows=documents.filter(d=>d.kind==='workout');return rows.length?rows.filter(d=>d.kind==='workout'&&!d.data.restDay).length:null}
    case 'completion':return dailyProgress(data,day).percent
    case 'mood':case 'energy': {
      const doc=documents.find(d=>d.kind==='journal')
      return doc?.kind==='journal'?doc.data[key as 'mood'|'energy']:null
    }
    default:return parameterDay(data,data.parameters.find(p=>p.id===key&&!parameterPrivate(p)),day)
  }
}
export function mean(values:(number|null)[]) {
  const actual=values.filter((v):v is number=>v!==null)
  return actual.length?actual.reduce((a,b)=>a+b,0)/actual.length:null
}
export function smokeStats(data:Data,p:Parameter|undefined,profile:Profile,start:string,end:string) {
  let streak=0,longest=0,zero=0,logged=0,notSmoked=0
  for(const day of dayList(start,end)) {
    const value=parameterDay(data,p,day)
    if(value!==null){logged++;notSmoked+=profile.smokingBaseline-value}
    if(value===0){zero++;streak++;longest=Math.max(longest,streak)}else streak=0
  }
  return {longest,zero,logged,notSmoked,savings:logged?notSmoked*profile.packPrice/profile.packCount:null}
}
