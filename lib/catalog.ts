import { emptyData, cardIds, sections, type Data, type Profile, type Parameter, type Rule } from './schema'
import { dayInZone, localInstant, revisionSettings, shift } from './tracking'

export const moduleNames = {
  sleep: 'Uyku', fitness: 'Fitness', nutrition: 'Beslenme', smoking: 'Sigara Takibi',
  'digital-detox': 'Dijital Detoks', reading: 'Okuma', 'personal-care': 'Kişisel Bakım',
  journal: 'Günlük', private: 'Özel Alan',
}
export const kindNames = {
  boolean:'Onay kutusu', integer:'Tam sayı', decimal:'Ondalık sayı', counter:'Sayaç', percentage:'Yüzde',
  duration:'Süre', time:'Saat', date:'Tarih', rating:'Puan (1–5)', text:'Serbest metin',
  single:'Tek seçim', multiple:'Çoklu seçim', measurement:'Ölçüm', currency:'Para birimi',
}
export const periodNames = { daily:'Günlük', weekly:'Haftalık', monthly:'Aylık', custom:'Özel tarih aralığı' }
export const aggregationNames = { sum:'Toplam', average:'Ortalama', min:'En düşük', max:'En yüksek', latest:'Son değer', count:'Kayıt sayısı', completion:'Tamamlanma yüzdesi' }
export const operatorNames = { gte:'En az', lte:'En çok', eq:'Eşit', between:'Aralık', complete:'Tamamlama', none:'Sadece takip' }
export const routineNames = { morning:'Sabah', daytime:'Gün içi', evening:'Akşam' }
export const categoryNames = { genel:'Genel', 'screen-app':'Uygulamalar', ...moduleNames }
export const cardNames = { program:'Dönüşüm programı', habits:'Günlük tamamlama', metrics:'Öne çıkan takipler', routines:'Günlük rutinler', workout:'Antrenman planı', trend:'Haftalık görünüm', records:'Son kayıtlar', note:'Günün notu' }
export const colors = { green:'#d4f7a3', water:'#78b9e8', sleep:'#b3b2ef', gold:'#e8bd8d', pink:'#e5a4ab' }
export const weekdays = ['Paz','Pzt','Sal','Çar','Per','Cum','Cmt']

export function defaultProfile(start = dayInZone()): Profile {
  return {
    name:'', age:25, height:170, weight:70, targetWeight:70, wake:'07:00', bedtime:'23:00',
    smokingBaseline:0, screenBaseline:180, activity:'medium', goals:'', start, duration:90, units:'metric',
    timezone:'Europe/Istanbul', dailyRoutines:'', modules:sections.filter(s => s !== 'private'),
    theme:'dark', cards:cardIds.map(key=>({key,visible:true,pinned:false})), waterPresets:[150,250,500],
    packPrice:0, packCount:20, quitDate:null, privateName:'Özel Alan', reminders:true, badges:false, showBmi:false,
  }
}

export const newParameter = (start: string, category = 'genel'): Parameter => ({
  id:crypto.randomUUID(), name:'', description:'', category, kind:'boolean', icon:'check', color:colors.green,
  unit:'', defaultValue:null, min:null, max:null, step:1, aggregation:'latest', options:[], multiple:false,
  start, end:null, reminder:null, trackingFrequency:'daily', priority:0, pinned:false, scored:true,
  private:category === 'private', archivedOn:null, position:0, routine:null, template:null,
})
export function newRule(p: Parameter, effective: string): Rule {
  return { ...revisionSettings(p),id:crypto.randomUUID(), parameterId:p.id, effective, until:null, days:[0,1,2,3,4,5,6],
    operator:p.kind === 'boolean' ? 'complete' : 'none', target:null, upper:null, period:'daily', rangeStart:null, rangeEnd:null }
}

type Template = [string, string, string, Parameter['kind'], string, string, string, number?, Rule['operator']?, Parameter['routine']?]
const templates: Template[] = [
  ['sleep-minutes','Gece uykusu süresi','sleep','duration','dk','moon',colors.sleep,420,'between'],
  ['reading-pages','Okunan sayfa','reading','integer','sayfa','book',colors.sleep,5,'gte'],
  ['reading-minutes','Okuma süresi','reading','duration','dk','book',colors.sleep,10,'gte'],
  ['workout-sessions','Antrenman sayısı','fitness','integer','adet','dumbbell',colors.green,3,'gte'],
  ['water','Su tüketimi','nutrition','counter','ml','droplet',colors.water,2000,'gte'],
  ['screen','Ekran süresi','digital-detox','duration','dk','smartphone',colors.gold,120,'lte'],
  ['weight','Vücut ağırlığı','fitness','measurement','kg','scale',colors.green],
  ['cigarettes','Sigara','smoking','counter','adet','cigarette',colors.gold],
  ['wake-routine','Erken kalk','genel','boolean','','sun',colors.gold,undefined,'complete','morning'],
  ['water-routine','Bir bardak su iç','genel','boolean','','droplet',colors.water,undefined,'complete','morning'],
  ['move-routine','Hareket et','fitness','boolean','','activity',colors.green,undefined,'complete','daytime'],
  ['read-routine','Kitap oku','reading','boolean','','book',colors.sleep,undefined,'complete','daytime'],
  ['reflection-routine','Gününü değerlendir','journal','boolean','','notebook',colors.sleep,undefined,'complete','evening'],
  ['face-am','Sabah yüz temizliği','personal-care','boolean','','sparkles',colors.pink,undefined,'complete','morning'],
  ['moisturizer-am','Nemlendirici sür','personal-care','boolean','','sparkles',colors.pink,undefined,'complete','morning'],
  ['spf','Güneş koruyucu','personal-care','boolean','','sun',colors.gold,undefined,'complete','morning'],
  ['face-pm','Akşam yüz temizliği','personal-care','boolean','','moon',colors.sleep,undefined,'complete','evening'],
  ['moisturizer-pm','Akşam nemlendiricisi','personal-care','boolean','','sparkles',colors.pink,undefined,'complete','evening'],
  ['dental-am','Sabah diş fırçalama','personal-care','boolean','','sparkles',colors.green,undefined,'complete','morning'],
  ['dental-pm','Akşam diş fırçalama','personal-care','boolean','','sparkles',colors.green,undefined,'complete','evening'],
  ...[
    ['waist','Bel çevresi','measurement','cm'],['chest','Göğüs çevresi','measurement','cm'],['arm','Kol çevresi','measurement','cm'],
    ['bodyfat','Vücut yağ oranı','percentage','%'],['steps','Adım','integer','adım'],['walk','Yürüyüş','duration','dk'],
    ['run','Koşu','duration','dk'],['heart','Dinlenik nabız','integer','atım/dk'],
  ].map(([key,name,kind,unit]): Template => [key,name,'fitness',kind as Parameter['kind'],unit,'activity',colors.green]),
  ...[
    ['calories','Kalori','kcal'],['protein','Protein','g'],['carbohydrate','Karbonhidrat','g'],['fat','Yağ','g'],
    ['fiber','Lif','g'],['produce','Meyve ve sebze','porsiyon'],
  ].map(([key,name,unit]): Template => [key,name,'nutrition','decimal',unit,'apple',colors.green]),
  ...['Instagram','X','YouTube','Tarayıcı','Oyun'].map((name,i): Template => ['app-'+i,name,'screen-app','duration','dk','smartphone',colors.gold]),
  ...[['productive','Üretken ekran süresi'],['recreational','Eğlence ekran süresi']].map(([key,name]): Template => [key,name,'digital-detox','duration','dk','smartphone',colors.gold]),
  ['phone-am','Telefonsuz sabah','digital-detox','boolean','','smartphone',colors.gold,undefined,'complete','morning'],
  ['phone-pm','Telefonsuz akşam','digital-detox','boolean','','smartphone',colors.gold,undefined,'complete','evening'],
  ['hairwash','Saç yıkama','personal-care','boolean','','droplet',colors.water],
  ['shampoo','Kullanılan şampuan','personal-care','text','','droplet',colors.water],
  ['oil','Saç derisi yağlanması','personal-care','rating','','droplet',colors.water],
  ['itch','Saç derisi kaşıntısı','personal-care','rating','','droplet',colors.water],
  ['dandruff','Kepek gözlemi','personal-care','text','','notebook',colors.water],
  ['shedding','Saç dökülmesi gözlemi','personal-care','text','','notebook',colors.water],
  ['doctor','Hekimin önerdiği bakımı uygulama','personal-care','boolean','','check',colors.green],
  ['irritation','Cilt tahrişi gözlemi','personal-care','text','','notebook',colors.pink],
  ['sensitivity','Diş hassasiyeti','personal-care','text','','notebook',colors.pink],
  ['brush-time','Diş fırçalama süresi','personal-care','duration','dk','activity',colors.green],
  ['floss','Diş ipi','personal-care','boolean','','check',colors.green],
  ['private-count','Günlük sıklık','private','counter','adet','lock',colors.sleep],
  ['craving','İstek yoğunluğu','smoking','rating','','activity',colors.gold],
  ['trigger','Tetikleyici','smoking','text','','notebook',colors.gold],
]
export function starterData(profile: Profile): Data {
  const parameters: Parameter[] = []
  const rules: Rule[] = []
  for (const [key,name,category,kind,unit,icon,color,target,operator,routine] of templates) {
    const moduleKey = category === 'screen-app' ? 'digital-detox' : category
    if (moduleKey !== 'genel' && !profile.modules.some(m => m === moduleKey)) continue
    const p: Parameter = { ...newParameter(profile.start,category), name, kind, unit, icon, color, template:key,
      multiple:kind === 'counter', aggregation:kind === 'counter'||['sleep-minutes','reading-pages','reading-minutes','workout-sessions'].includes(key) ? 'sum' : 'latest',
      step:['measurement','decimal'].includes(kind)?0.1:1,min:['measurement','integer','decimal'].includes(kind)?0:null,
      pinned:['water','screen','weight'].includes(key), scored:!!routine, position:parameters.length, routine:routine ?? null }
    const r = { ...newRule(p,profile.start), target:target ?? null, operator:operator ?? 'none' } satisfies Rule
    if(key==='sleep-minutes') r.upper=540
    if(key==='workout-sessions') r.period='weekly'
    if (key === 'screen' && profile.screenBaseline) r.target = profile.screenBaseline
    if (key === 'cigarettes') { r.operator = 'lte'; r.target = profile.smokingBaseline }
    parameters.push(p)
    rules.push(r)
  }
  for (const [position,name] of profile.dailyRoutines.split('\n').map(s=>s.trim()).filter(Boolean).slice(0,50).entries()) {
    const p = { ...newParameter(profile.start), name:name.slice(0,100), position:parameters.length, routine:position % 2 ? 'evening' as const : 'morning' as const }
    parameters.push(p)
    rules.push(newRule(p,profile.start))
  }
  return { ...emptyData, profile, parameters, rules }
}

export function demoData(today: string): Data {
  const profile = { ...defaultProfile(shift(today,-23)), name:'Deniz', weight:76, targetWeight:72, smokingBaseline:8 }
  const data = starterData(profile)
  const find = (key:string) => data.parameters.find(p=>p.template===key)!
  const keys = ['wake-routine','water-routine','move-routine','read-routine','reflection-routine','face-am','dental-am','dental-pm']
  for (const p of data.parameters) {
    if (p.routine && !keys.includes(p.template ?? '')) p.routine = null
    p.scored = keys.includes(p.template ?? '')
  }
  for (const [key,value] of Object.entries({water:1250, screen:96, weight:74.2, 'wake-routine':true, 'water-routine':true,'move-routine':true,'face-am':true,'dental-am':true})) {
    data.entries.push({ id:crypto.randomUUID(), parameterId:find(key).id, date:today, timestamp:null, value, note:'' })
  }
  for (let days=6; days>0; days--) {
    for (const [i,key] of keys.entries()) {
      if (i < [4,6,4,7,5,6][6-days]) data.entries.push({id:crypto.randomUUID(),parameterId:find(key).id,date:shift(today,-days),timestamp:null,value:true,note:''})
    }
    data.entries.push({id:crypto.randomUUID(),parameterId:find('weight').id,date:shift(today,-days),timestamp:null,value:[75.1,75.3,74.8,74.9,74.5,74.4][6-days],note:''})
  }
  data.documents.push({
    id:crypto.randomUUID(),kind:'sleep',parentId:null,date:today,data:{
      bed:localInstant(shift(today,-1),'22:55',profile.timezone),onset:localInstant(shift(today,-1),'23:08',profile.timezone),
      wake:localInstant(today,'06:50',profile.timezone),nap:false,quality:4,awakenings:1,energy:4,caffeine:null,phone:12,note:'',
    },
  })
  return data
}
