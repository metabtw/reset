import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns'
import { tr } from 'date-fns/locale'
import { TZDate } from '@date-fns/tz'
import { sections,type DomainDocument,type Data,type Entry,type Parameter,type Profile,type Rule } from './schema'

export const missing = 'Henüz veri girilmedi'
export const formatNumber = (n: number) => new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(n)
export const dateLabel = (date: string, style = 'd MMMM yyyy') => format(parseISO(date), style, { locale: tr })
export const shift = (date: string, n: number) => format(addDays(parseISO(date), n), 'yyyy-MM-dd')
export const dayInZone = (zone = 'Europe/Istanbul', instant = new Date()) => format(new TZDate(instant.getTime(), zone), 'yyyy-MM-dd')
export function timezoneHour(zone: string, instant = new Date()) { return new TZDate(instant.getTime(), zone).getHours() }
export function localInstant(date: string, time: string, zone: string) {
  const [year, month, day] = date.split('-').map(Number)
  const [hour, minute] = time.split(':').map(Number)
  return new Date(new TZDate(year, month - 1, day, hour, minute, zone).getTime()).toISOString()
}

export function program(profile: Profile, today: string) {
  const elapsed = differenceInCalendarDays(parseISO(today), parseISO(profile.start))
  const day = Math.max(0, Math.min(profile.duration, elapsed + 1))
  return { day, remaining: profile.duration - day, percent: Math.round(day / profile.duration * 100) }
}

const revisionCache=new WeakMap<Rule[],Map<string,Rule[]>>()
function parameterRules(rules:Rule[], parameterId:string) {
  let lookup=revisionCache.get(rules)
  if(!lookup) {
    lookup=new Map()
    for(const rule of rules){
      const list=lookup.get(rule.parameterId)
      if(list)list.push(rule)
      else lookup.set(rule.parameterId,[rule])
    }
    for(const list of lookup.values())list.sort((a,b)=>b.effective.localeCompare(a.effective))
    revisionCache.set(rules,lookup)
  }
  return lookup.get(parameterId)??[]
}

export function revisionAt(rules: Rule[], parameterId: string, date: string) {
  return parameterRules(rules,parameterId).find(rule=>rule.effective<=date&&(!rule.until||rule.until>=date))
}

export function ruleAt(rules: Rule[], parameterId: string, date: string) {
  const revision=revisionAt(rules,parameterId,date)
  if(!revision) return undefined
  const config=parameterRules(rules,parameterId).find(candidate=>candidate.effective<=date&&candidate.cadence)??revision
  const weekday=revision.weekdayTargets?.find(target=>target.day===parseISO(date).getDay())
  return {...revision,cadence:config.cadence,aggregation:config.aggregation,trackingStart:config.trackingStart,trackingEnd:config.trackingEnd,
    ...(weekday?{operator:weekday.operator,target:weekday.target,upper:weekday.upper}:{})}
}

export function archived(p: Parameter, date: string) {
  return Boolean((p.archivedOn && date >= p.archivedOn)
    || p.archiveHistory?.some(span => date >= span.start && date < span.end))
}

export function trackingBounds(p: Parameter, rule: Rule | undefined) {
  return {start:rule?.trackingStart ?? p.start, end:rule?.trackingEnd === undefined ? p.end : rule.trackingEnd}
}

function allowedDate(p: Parameter, rule: Rule | undefined, date: string) {
  const {start,end}=trackingBounds(p,rule)
  return date >= start && (!end || date <= end) && !archived(p,date)
    && (!rule || rule.days.includes(parseISO(date).getDay()))
}

export function scheduled(p: Parameter, rule: Rule | undefined, date: string) {
  if (!allowedDate(p,rule,date)) return false
  const cadence = rule?.cadence ?? p.trackingFrequency
  if (cadence === 'daily') return true
  const {start,end}=trackingBounds(p,rule)
  if (cadence === 'custom' && !end) return false
  const [,periodEnd] = bounds(cadence,date,start,end)
  const last = [periodEnd,end].filter((d): d is string => !!d).sort()[0]
  if (date > last) return false
  // One check-in per interval. The last selected weekday leaves the full interval available for logging.
  for (let candidate=last; candidate>date; candidate=shift(candidate,-1)) {
    if (allowedDate(p,rule,candidate)) return false
  }
  return true
}

function bounds(period: Rule['period'], day: string, customStart?: string | null, customEnd?: string | null): [string,string] {
  const d = parseISO(day)
  const key = (n: Date) => format(n, 'yyyy-MM-dd')
  if (period === 'weekly') return [key(startOfWeek(d, { weekStartsOn: 1 })), key(endOfWeek(d, { weekStartsOn: 1 }))]
  if (period === 'monthly') return [key(startOfMonth(d)), key(endOfMonth(d))]
  if (period === 'custom') return [customStart ?? day, customEnd ?? day]
  return [day, day]
}

export function periodBounds(rule: Rule, day: string) {
  return bounds(rule.period,day,rule.rangeStart,rule.rangeEnd)
}

export function revisionSettings(p: Parameter) {
  return {cadence:p.trackingFrequency, aggregation:p.aggregation, trackingStart:p.start, trackingEnd:p.end}
}

export function aggregate(entries: Entry[], method: Parameter['aggregation']) {
  if (!entries.length) return null
  if (method === 'count') return entries.length
  if (method === 'latest') {
    return [...entries].sort((a, b) => b.date.localeCompare(a.date) || (b.timestamp ?? '').localeCompare(a.timestamp ?? ''))[0].value
  }
  if (method === 'completion') return entries.filter(e => e.value === true).length / entries.length * 100
  const numbers = entries.map(e => typeof e.value === 'boolean' ? Number(e.value) : e.value).filter((n): n is number => typeof n === 'number')
  if (!numbers.length) return null
  if (method === 'min') return Math.min(...numbers)
  if (method === 'max') return Math.max(...numbers)
  const sum = numbers.reduce((a, b) => a + b, 0)
  return method === 'average' ? sum / numbers.length : sum
}

export function goalMet(value: ReturnType<typeof aggregate>, rule: Rule): boolean {
  if (value === null) return false
  if (rule.operator === 'complete') return typeof value === 'boolean' ? value : Array.isArray(value) ? value.length > 0 : typeof value === 'number' ? value > 0 : !!value
  if (typeof value !== 'number' || rule.target === null) return false
  if (rule.operator === 'gte') return value >= rule.target
  if (rule.operator === 'lte') return value <= rule.target
  if (rule.operator === 'eq') return value === rule.target
  return rule.operator === 'between' && rule.upper !== null && value >= rule.target && value <= rule.upper
}

export function dayStatus(data: Data, p: Parameter, day: string) {
  const rule = ruleAt(data.rules, p.id, day)
  if (!scheduled(p, rule, day)) return 'unscheduled'
  const tracking = trackingBounds(p,rule)
  const [start, end] = rule && rule.operator !== 'none' ? periodBounds(rule, day)
    : bounds(rule?.cadence ?? p.trackingFrequency,day,tracking.start,tracking.end)
  if (day < start || day > end) return 'unscheduled'
  const entries = observations(data,p).filter(e => e.date >= start && e.date >= tracking.start && e.date <= day && !archived(p,e.date))
  const value = aggregate(entries, rule?.aggregation ?? p.aggregation)
  if (value === null) return 'missing'
  if (!rule || rule.operator === 'none') return 'recorded'
  if (goalMet(value, rule)) return 'complete'
  if (typeof value === 'number' && value > 0 && rule.operator === 'gte' && (rule.target ?? 0) > value) return 'partial'
  return 'incomplete'
}

export function parameterPrivate(p: Parameter) {
  return p.private || p.category==='private'
}

export function parameterEnabled(p: Parameter, profile: Profile | null) {
  if(!profile) return true
  const key = p.category === 'screen-app' ? 'digital-detox' : p.category
  return !sections.some(s=>s===key) || profile.modules.some(s=>s===key)
}

export function dailyProgress(data: Data, day: string) {
  const statuses = data.parameters.filter(p => p.scored && !parameterPrivate(p) && parameterEnabled(p,data.profile) && !['none',undefined].includes(ruleAt(data.rules, p.id, day)?.operator))
    .map(p => dayStatus(data, p, day)).filter(s => s !== 'unscheduled' && s !== 'recorded')
  const completed = statuses.filter(s => s === 'complete').length
  return { completed, total: statuses.length, percent: statuses.some(s=>s!=='missing') ? Math.round(completed / statuses.length * 100) : null }
}

export function sleepMinutes(onset: string, wake: string) {
  return Math.round((Date.parse(wake) - Date.parse(onset)) / 60000)
}

export function dayList(start: string, end: string, max = 1096) {
  const length = Math.min(max, differenceInCalendarDays(parseISO(end), parseISO(start)) + 1)
  return Array.from({ length: Math.max(0, length) }, (_, i) => shift(start, i))
}
export const formatValue = (value: ReturnType<typeof aggregate>, unit = '') => value === null ? missing
  : typeof value === 'boolean' ? (value ? 'Tamamlandı' : 'Tamamlanmadı')
  : Array.isArray(value) ? value.join(', ') : (typeof value === 'number' ? formatNumber(value) : value) + (unit ? ' ' + unit : '')

export function derivedParameter(p: Parameter) {
  return ['sleep-minutes','reading-pages','reading-minutes','workout-sessions'].includes(p.template??'')
}

const documentCache = new WeakMap<Data,Map<string,DomainDocument[]>>()
export function documentsOn(data:Data,day:string) {
  let index=documentCache.get(data)
  if(!index) {
    index=new Map()
    for(const doc of data.documents) {
      const collection=index.get(doc.date)
      if(collection)collection.push(doc)
      else index.set(doc.date,[doc])
    }
    documentCache.set(data,index)
  }
  return index.get(day)??[]
}

export const mealMetrics = ['calories','protein','carbohydrate','fat','fiber','produce'] as const
type MealMetric = typeof mealMetrics[number]
export function isMealMetric(key:string|null):key is MealMetric {
  return mealMetrics.some(metric=>metric===key)
}
const observationCache = new WeakMap<Data,Map<string,Entry[]>>()

export function observations(data: Data, p: Parameter): Entry[] {
  let index=observationCache.get(data)
  if(!index) {
    index=new Map()
    observationCache.set(data,index)
  }
  const cached=index.get(p.id)
  if(cached) return cached
  const manual=data.entries.filter(entry=>entry.parameterId===p.id)
  const manualDays=new Set(manual.map(e=>e.date))
  const metric=p.template
  const fromDocuments=derivedParameter(p)||isMealMetric(metric)
  const entries=fromDocuments?data.documents.flatMap(doc=>{
    let value: number | null = null
    if(p.template==='sleep-minutes'&&doc.kind==='sleep'&&!doc.data.nap) value=sleepMinutes(doc.data.onset,doc.data.wake)
    if(p.template==='reading-pages'&&doc.kind==='reading') value=doc.data.pages
    if(p.template==='reading-minutes'&&doc.kind==='reading') value=doc.data.duration
    if(p.template==='workout-sessions'&&doc.kind==='workout') value=doc.data.restDay?0:1
    if(isMealMetric(metric)&&doc.kind==='meal'&&!manualDays.has(doc.date)) value=doc.data[metric]??null
    return value===null?[]:[{id:doc.id,parameterId:p.id,date:doc.date,timestamp:null,value,note:''}]
  }):[]
  if(isMealMetric(metric)) {
    const daily=new Map<string,Entry>()
    for(const entry of entries) {
      const previous=daily.get(entry.date)
      daily.set(entry.date,{...entry,value:Number(previous?.value??0)+Number(entry.value)})
    }
    const combined=[...manual,...daily.values()]
    index.set(p.id,combined)
    return combined
  }
  const combined=derivedParameter(p)?entries:manual
  index.set(p.id,combined)
  return combined
}
