import { z } from 'zod'

export const date = z.iso.date()
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
export const id = z.uuid()
export const kinds = ['boolean', 'integer', 'decimal', 'counter', 'percentage', 'duration', 'time', 'date', 'rating', 'text', 'single', 'multiple', 'measurement', 'currency'] as const
export const aggregates = ['sum', 'average', 'min', 'max', 'latest', 'count', 'completion'] as const
export const operators = ['gte', 'lte', 'eq', 'between', 'complete', 'none'] as const
export const periods = ['daily', 'weekly', 'monthly', 'custom'] as const
export const routines = ['morning', 'daytime', 'evening'] as const
export const sections = ['sleep','fitness','nutrition','smoking','digital-detox','reading','personal-care','journal','private'] as const
const optionalNumber = z.number().finite().nullable()
const short = z.string().trim().max(100)
const jsonValue = z.union([z.boolean(), z.number().finite(), z.string().max(8000), z.array(z.string().max(100)).max(100)])
export const parameterSchema = z.object({
  id, name: short.min(1), description: z.string().max(1000), category: short.min(1),
  kind: z.enum(kinds), icon: short, color: z.string().regex(/^#[\da-f]{6}$/i), unit: short,
  defaultValue: jsonValue.nullable(), min: optionalNumber, max: optionalNumber,
  step: z.number().finite().positive(), aggregation: z.enum(aggregates),
  options: z.array(short.min(1)).max(100), multiple: z.boolean(),
  start: date, end: date.nullable(), reminder: time.nullable(), trackingFrequency: z.enum(periods),
  priority: z.number().int().min(0).max(10000), pinned: z.boolean(), scored: z.boolean(),
  private: z.boolean(), archivedOn: date.nullable(), archiveHistory: z.array(z.object({start:date,end:date}).refine(span=>span.start<span.end)).max(1000).optional(), position: z.number().int().nonnegative(),
  routine: z.enum(routines).nullable(), template: short.nullable(),
}).refine(p => p.min === null || p.max === null || p.min <= p.max, 'Alt sınır üst sınırı aşamaz.')
  .refine(p => p.category!=='private' || p.private, 'Özel alan parametreleri gizli kalır.')
  .refine(p => p.trackingFrequency!=='custom'||p.end!==null,'Özel takip sıklığı için bitiş tarihi seç.')
  .refine(p => !p.end || p.end >= p.start, 'Bitiş tarihi başlangıçtan önce olamaz.')
  .refine(p => !['single','multiple'].includes(p.kind) || p.options.length > 0, 'En az bir seçenek ekle.')
  .refine(p => p.defaultValue === null || validValue(p, p.defaultValue), 'Varsayılan değer geçersiz.')

const targetFields = { operator: z.enum(operators), target: optionalNumber, upper: optionalNumber }
function hasTarget(rule: {operator: typeof operators[number];target:number|null}) {
  return ['none','complete'].includes(rule.operator) || rule.target !== null
}
function validUpper(rule: {operator: typeof operators[number];target:number|null;upper:number|null}) {
  return rule.operator !== 'between' || (rule.upper !== null && rule.target !== null && rule.upper >= rule.target)
}
const weekdayTarget = z.object({ day:z.number().int().min(0).max(6), ...targetFields })
  .refine(hasTarget,'Hedef değerini gir.')
  .refine(validUpper,'Hedef üst sınırı geçersiz.')

export const ruleSchema = z.object({
  id, parameterId: id, effective: date, until: date.nullable(), days: z.array(z.number().int().min(0).max(6)).max(7),
  ...targetFields, period: z.enum(periods), rangeStart: date.nullable(), rangeEnd: date.nullable(),
  cadence: z.enum(periods).optional(), aggregation: z.enum(aggregates).optional(),
  trackingStart: date.optional(), trackingEnd: date.nullable().optional(),
  weekdayTargets: z.array(weekdayTarget).max(7).optional(),
}).refine(r => !r.until || r.until >= r.effective, 'Hedef bitiş tarihi geçersiz.')
  .refine(r => !r.trackingStart || !r.trackingEnd || r.trackingStart <= r.trackingEnd, 'Takip aralığı geçersiz.')
  .refine(r => r.period !== 'custom' || !!(r.rangeStart && r.rangeEnd && r.rangeStart <= r.rangeEnd), 'Hedef aralığı geçersiz.')
  .refine(r => r.cadence !== 'custom' || !!(r.trackingStart && r.trackingEnd), 'Özel takip sıklığı için başlangıç ve bitiş tarihi seç.')
  .refine(r => !r.weekdayTargets?.length || (r.period==='daily' && new Set(r.weekdayTargets.map(t=>t.day)).size===r.weekdayTargets.length), 'Günlere özel hedefler günlük hedeflere eklenebilir.')
  .refine(hasTarget,'Hedef değerini gir.')
  .refine(validUpper,'Hedef üst sınırı geçersiz.')

export const entrySchema = z.object({
  id, parameterId: id, date, timestamp: z.iso.datetime({ offset: true }).nullable(), value: jsonValue, note: z.string().max(8000),
})

export const cardIds = ['program','habits','metrics','routines','trend','workout','records','note'] as const
export const profileSchema = z.object({
  name: short.min(1), age: z.number().int().min(1).max(120), height: z.number().positive().max(300),
  weight: z.number().positive().max(650), targetWeight: z.number().positive().max(650),
  wake: time, bedtime: time, smokingBaseline: z.number().int().min(0).max(500),
  screenBaseline: z.number().int().min(0).max(1440), activity: z.enum(['low','medium','high']),
  goals: z.string().max(3000), start: date, duration: z.number().int().min(1).max(1095),
  units: z.enum(['metric','imperial']), timezone: short.refine(value => {
    try { new Intl.DateTimeFormat('tr', { timeZone: value }); return true } catch { return false }
  }, 'Saat dilimi geçersiz.'),
  dailyRoutines: z.string().max(3000), modules: z.array(z.enum(sections)).max(sections.length),
  theme: z.enum(['dark','light','system']), cards: z.array(z.object({ key: z.enum(cardIds), visible: z.boolean(), pinned: z.boolean() })).length(cardIds.length)
    .refine(cards => new Set(cards.map(c => c.key)).size === cardIds.length),
  waterPresets: z.array(z.number().int().min(1).max(5000)).length(3),
  packPrice: z.number().nonnegative().max(100000), packCount: z.number().int().min(1).max(1000),
  quitDate: date.nullable(), privateName: short.min(1), reminders: z.boolean(), badges: z.boolean(),
  showBmi: z.boolean(),
})

export const documentKinds = ['sleep','book','reading','exercise','plan','workout','meal','product','journal','urge','appointment'] as const
const title = short.min(1)
const note = z.string().max(8000)
const minutes = z.number().int().min(0).max(1440)
const rating = z.number().int().min(1).max(5)
const instant = z.iso.datetime({ offset: true })
export const documentPayload = {
  sleep: z.object({ bed: instant, onset: instant, wake: instant, nap: z.boolean(), quality: rating.nullable(), awakenings: z.number().int().min(0).max(100).nullable(), energy: rating.nullable(), caffeine: time.nullable(), phone: minutes.nullable(), note }).refine(d => Date.parse(d.onset) >= Date.parse(d.bed) && Date.parse(d.wake) > Date.parse(d.onset) && Date.parse(d.wake) - Date.parse(d.onset) <= 86400000, 'Uyku saatlerini kontrol et.'),
  book: z.object({ title, coverKey:id.optional(), author: short, pages: z.number().int().positive().max(50000), current: z.number().int().min(0), status: z.enum(['want','reading','complete']), start: date.nullable(), completed: date.nullable(), rating: rating.nullable(), quote: note, note }).refine(b => b.current <= b.pages, 'Sayfa numarası kitabın sayfa sayısını aşamaz.'),
  reading: z.object({ book: id, pages: z.number().int().positive().max(50000), duration: minutes, note }),
  exercise: z.object({ title, category: short, note }),
  plan: z.object({ title, days: z.array(z.number().int().min(0).max(6)).max(7), exercises: z.array(id).max(100), note }),
  workout: z.object({ title, plan: id.nullable(), duration: minutes, cardio: minutes, restDay: z.boolean(), sets: z.array(z.object({ exercise: id, reps: z.number().int().min(0).max(2000), weight: z.number().min(0).max(2000), rest: minutes, note })).max(100), note }),
  meal: z.object({ title, type: z.enum(['meal','snack']), calories: z.number().min(0).max(20000).nullable(), protein: z.number().min(0).max(2000).nullable(), carbohydrate: z.number().min(0).max(3000).nullable(), fat: z.number().min(0).max(2000).nullable(), fiber: z.number().min(0).max(2000).nullable(), produce:z.number().min(0).max(1000).nullish(), note }),
  product: z.object({ title, type: z.enum(['skin','hair','dental']), stock: z.number().int().min(0).max(10000), days: z.array(z.number().int().min(0).max(6)).max(7), time: time.nullable(), replacement: date.nullable(), note }),
  journal: z.object({ mood: rating.nullable(), energy: rating.nullable(), stress: rating.nullable(), motivation: rating.nullable(), achievements: note, challenges: note, well: note, tomorrow: note, note }),
  urge: z.object({ intensity: rating, trigger: short, mood: short, stress: rating, boredom: rating, alternative: short, control: rating, note }),
  appointment: z.object({ title, time: time.nullable(), cleaning: z.boolean(), note }),
}
const envelope = z.object({ id, date, parentId: id.nullable() })
export type DocumentKind = typeof documentKinds[number]
export type DomainDocument = { [K in DocumentKind]: z.infer<typeof envelope> & { kind: K; data: z.infer<typeof documentPayload[K]> } }[DocumentKind]
export const documentSchema = z.object({ ...envelope.shape, kind: z.enum(documentKinds), data: z.unknown() }).transform((d, ctx) => {
  const result = documentPayload[d.kind].safeParse(d.data)
  if (!result.success) {
    for (const issue of result.error.issues) ctx.addIssue({ ...issue, path: ['data', ...issue.path] })
    return z.NEVER
  }
  if ((d.kind === 'reading' && d.parentId !== (result.data as z.infer<typeof documentPayload.reading>).book) ||
      (d.kind === 'workout' && d.parentId !== (result.data as z.infer<typeof documentPayload.workout>).plan) ||
      (!['reading','workout'].includes(d.kind) && d.parentId !== null)) {
    ctx.addIssue({ code: 'custom', message: 'Bağlantılı kayıt geçersiz.' })
    return z.NEVER
  }
  return { ...d, data: result.data } as DomainDocument
})

export const categorySchema = z.object({ id, name: short.min(1) })
export const dataSchema = z.object({
  profile: profileSchema.nullable(), categories: z.array(categorySchema).max(2000),
  parameters: z.array(parameterSchema).max(5000), rules: z.array(ruleSchema).max(30000),
  entries: z.array(entrySchema).max(100000), documents: z.array(documentSchema).max(30000),
})
export const backupSchema = z.object({ version: z.literal(1), data: dataSchema })
export type Parameter = z.infer<typeof parameterSchema>
export type Rule = z.infer<typeof ruleSchema>
export type Entry = z.infer<typeof entrySchema>
export type Profile = z.infer<typeof profileSchema>
export type Data = z.infer<typeof dataSchema>
export type Value = z.infer<typeof jsonValue>
export const emptyData: Data = { profile: null, categories: [], parameters: [], rules: [], entries: [], documents: [] }

export function validValue(p: { kind: typeof kinds[number]; options: string[]; min:number|null; max:number|null }, value: Value): boolean {
  switch (p.kind) {
    case 'boolean': return typeof value === 'boolean'
    case 'text': return typeof value === 'string' && !!value.trim()
    case 'time': return time.safeParse(value).success
    case 'date': return date.safeParse(value).success
    case 'single': return typeof value === 'string' && p.options.includes(value)
    case 'multiple': return Array.isArray(value) && new Set(value).size === value.length && value.every(v => p.options.includes(v))
    default: {
      if (typeof value !== 'number' || !Number.isFinite(value)) return false
      const floors: Partial<Record<typeof kinds[number],number>> = { counter:0,percentage:0,duration:0,rating:1,currency:0 }
      const floor = floors[p.kind] ?? -Infinity
      const ceiling = p.kind === 'percentage' ? 100 : p.kind === 'rating' ? 5 : Infinity
      return value >= Math.max(floor, p.min ?? -Infinity) && value <= Math.min(ceiling, p.max ?? Infinity)
        && (!['integer','counter','rating'].includes(p.kind) || Number.isInteger(value))
    }
  }
}

export const mutationSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('profile'), value: profileSchema }),
  z.object({ action: z.literal('onboard'), value: profileSchema }),
  z.object({ action: z.literal('parameter'), value: parameterSchema, rule: ruleSchema.optional() }),
  z.object({ action: z.literal('rule'), value: ruleSchema }),
  z.object({ action: z.literal('entry'), value: entrySchema }),
  z.object({ action: z.literal('document'), value: documentSchema }),
  z.object({ action: z.literal('category'), value: categorySchema }),
  z.object({ action: z.literal('remove'), table: z.enum(['entries','documents','rules','categories']), id }),
  z.object({ action: z.literal('parameterOrder'), ids: z.array(id).max(5000) }),
  z.object({ action: z.literal('restore'), value: backupSchema }),
])
export type Mutation = z.infer<typeof mutationSchema>
