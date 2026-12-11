import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from 'date-fns'
import { tr } from 'date-fns/locale'
import { TZDate } from '@date-fns/tz'
import { sections,type Data,type Entry,type Parameter,type Profile,type Rule } from './schema'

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

export function ruleAt(rules: Rule[], parameterId: string, date: string) {
  return rules.filter(r => r.parameterId === parameterId && r.effective <= date && (!r.until || r.until >= date))
    .sort((a, b) => b.effective.localeCompare(a.effective))[0]
}

export function scheduled(p: Parameter, rule: Rule | undefined, date: string) {
  return p.start <= date && (!p.end || date <= p.end) && (!p.archivedOn || date < p.archivedOn)
    && (!rule || rule.days.includes(parseISO(date).getDay()))
}

export function periodBounds(rule: Rule, day: string): [string, string] {
  const d = parseISO(day)
  const key = (n: Date) => format(n, 'yyyy-MM-dd')
  if (rule.period === 'weekly') return [key(startOfWeek(d, { weekStartsOn: 1 })), key(endOfWeek(d, { weekStartsOn: 1 }))]
  if (rule.period === 'monthly') return [key(startOfMonth(d)), key(endOfMonth(d))]
  if (rule.period === 'custom') return [rule.rangeStart ?? day, rule.rangeEnd ?? day]
  return [day, day]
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
  const [start, end] = rule ? periodBounds(rule, day) : [day, day]
  if (day < start || day > end) return 'unscheduled'
  const entries = observations(data,p).filter(e => e.date >= start && e.date <= day && e.date <= end)
  const value = aggregate(entries, p.aggregation)
  if (value === null) return 'missing'
  if (!rule || rule.operator === 'none') return 'recorded'
  if (goalMet(value, rule)) return 'complete'
  if (typeof value === 'number' && value > 0 && rule.operator === 'gte' && (rule.target ?? 0) > value) return 'partial'
  return 'incomplete'
}

export function parameterEnabled(p: Parameter, profile: Profile | null) {
  if(!profile) return true
  const key = p.category === 'screen-app' ? 'digital-detox' : p.category
  return !sections.some(s=>s===key) || profile.modules.some(s=>s===key)
}

export function dailyProgress(data: Data, day: string) {
  const statuses = data.parameters.filter(p => p.scored && !p.private && parameterEnabled(p,data.profile) && ruleAt(data.rules, p.id, day)?.operator !== 'none')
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

export function observations(data: Data, p: Parameter): Entry[] {
  if (!derivedParameter(p)) return data.entries.filter(entry=>entry.parameterId===p.id)
  return data.documents.flatMap(doc=>{
    let value: number | null = null
    if(p.template==='sleep-minutes'&&doc.kind==='sleep'&&!doc.data.nap) value=sleepMinutes(doc.data.onset,doc.data.wake)
    if(p.template==='reading-pages'&&doc.kind==='reading') value=doc.data.pages
    if(p.template==='reading-minutes'&&doc.kind==='reading') value=doc.data.duration
    if(p.template==='workout-sessions'&&doc.kind==='workout') value=doc.data.restDay?0:1
    return value===null?[]:[{id:doc.id,parameterId:p.id,date:doc.date,timestamp:null,value,note:''}]
  })
}
