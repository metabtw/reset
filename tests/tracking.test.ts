import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { defaultProfile,newParameter,newRule,starterData } from '../lib/catalog'
import { backupSchema,emptyData,validValue,type Data,type Entry } from '../lib/schema'
import { aggregate,observations,dailyProgress,dayInZone,dayStatus,localInstant,program,ruleAt,sleepMinutes } from '../lib/tracking'
import { smokeStats } from '../lib/analytics'

const day='2026-06-03'
const p={...newParameter('2026-06-01'),name:'Su',kind:'counter' as const,aggregation:'sum' as const,multiple:true}
const r={...newRule(p,p.start),operator:'gte' as const,target:100}
const e=(value:number,date=day):Entry=>({id:crypto.randomUUID(),parameterId:p.id,date,timestamp:null,value,note:''})
const data=(entries:Entry[]):Data=>({...emptyData,parameters:[p],rules:[r],entries})

test('missing is distinct from an explicitly recorded zero',()=>{
  assert.equal(aggregate([],'sum'),null)
  assert.equal(aggregate([e(0)],'sum'),0)
  assert.equal(dayStatus(data([]),p,day),'missing')
  assert.equal(dayStatus(data([e(0)]),p,day),'incomplete')
})
test('multiple counters aggregate and undo removes only one value',()=>{
  const entries=[e(45),e(65)]
  assert.equal(dayStatus(data(entries),p,day),'complete')
  assert.equal(dayStatus(data(entries.slice(0,1)),p,day),'partial')
})
test('dated revisions preserve historical performance and archived values',()=>{
  const d={...data([e(100)]),rules:[r,{...r,id:crypto.randomUUID(),effective:'2026-06-04',target:200}]}
  assert.equal(ruleAt(d.rules,p.id,day)?.target,100)
  assert.equal(dayStatus(d,{...p,archivedOn:'2026-06-04'},day),'complete')
  assert.equal(dayStatus(d,{...p,archivedOn:'2026-06-04'},'2026-06-04'),'unscheduled')
})
test('weekly aggregation and scheduled weekdays',()=>{
  const d={...data([e(40,'2026-06-01'),e(60)]),rules:[{...r,period:'weekly' as const,days:[1,3]}]}
  assert.equal(dayStatus(d,p,day),'complete')
  assert.equal(dailyProgress(d,'2026-06-02').total,0)
})
test('overnight durations follow offsets, local dates and DST',()=>{
  assert.equal(sleepMinutes(localInstant('2026-06-02','23:00','Europe/Istanbul'),localInstant(day,'07:00','Europe/Istanbul')),480)
  assert.equal(dayInZone('Europe/Istanbul',new Date('2026-06-02T22:10:00Z')),day)
  assert.equal(sleepMinutes(localInstant('2026-03-08','01:00','America/New_York'),localInstant('2026-03-08','04:00','America/New_York')),120)
})
test('program clamps dates before start and after completion',()=>{
  const profile={...defaultProfile(day),duration:30}
  assert.deepEqual(program(profile,'2026-06-02'),{day:0,remaining:30,percent:0})
  assert.equal(program(profile,day).day,1)
  assert.equal(program(profile,'2026-07-05').percent,100)
})
test('tracked consumption alone determines documented smoke-free streaks and savings',()=>{
  const d=data([e(0,'2026-06-01'),e(0,'2026-06-03'),e(4,'2026-06-04')])
  const profile={...defaultProfile(day),smokingBaseline:6,packPrice:40,packCount:20}
  assert.deepEqual(smokeStats(d,p,profile,'2026-06-01','2026-06-04'),{longest:1,zero:2,logged:3,notSmoked:14,savings:28})
})
test('dynamic input types enforce their limits',()=>{
  assert.equal(validValue({...p,kind:'multiple',options:['Bir','İki']},['Bir']),true)
  assert.equal(validValue({...p,kind:'multiple',options:['Bir']},['Bir','Bir']),false)
  assert.equal(validValue({...p,kind:'integer'},2.5),false)
  assert.equal(validValue({...p,kind:'date'},'2026-02-29'),false)
  assert.equal(validValue({...p,kind:'time'},'23:59'),true)
  assert.equal(validValue({...p,kind:'percentage'},101),false)
})
test('the versioned starter data round-trips and incompatible versions are rejected',()=>{
  const d=starterData({...defaultProfile(day),name:'Test'})
  assert.deepEqual(backupSchema.parse(JSON.parse(JSON.stringify({version:1,data:d}))).data,d)
  assert.equal(backupSchema.safeParse({version:999,data:d}).success,false)
})

test('a disabled module is excluded from daily scoring',()=>{
  const moduleParameter={ ...p,category:'fitness' }
  const d={...data([e(100)]),profile:{...defaultProfile(day),modules:['nutrition'] as const},parameters:[moduleParameter]}
  assert.equal(dailyProgress({...d,profile:{...d.profile,modules:[...d.profile.modules]}},day).total,0)
})

test('custom weekday targets are independent of the normal weekday goal',()=>{
  const revision={...r,weekdayTargets:[{day:3,operator:'gte' as const,target:70,upper:null}]}
  const fixture={...data([e(80),e(80,'2026-06-04')]),rules:[revision]}
  assert.equal(dayStatus(fixture,p,day),'complete')
  assert.equal(dayStatus(fixture,p,'2026-06-04'),'partial')
})

test('weekly tracking only scores the last selected weekday',()=>{
  const rule={...r,cadence:'weekly' as const,period:'weekly' as const,days:[1,3,5]}
  const fixture={...data([e(100)]),rules:[rule]}
  assert.equal(dayStatus(fixture,p,day),'unscheduled')
  assert.equal(dayStatus(fixture,p,'2026-06-05'),'complete')
})

test('dated aggregation changes and archive periods retain prior evaluations',()=>{
  const next={...r,id:crypto.randomUUID(),effective:'2026-06-04',aggregation:'latest' as const}
  const fixture={...data([e(60),e(60),e(60,'2026-06-04')]),rules:[{...r,aggregation:'sum' as const},next]}
  assert.equal(dayStatus(fixture,p,day),'complete')
  assert.equal(dayStatus(fixture,p,'2026-06-04'),'partial')
  assert.equal(dayStatus(fixture,{...p,archiveHistory:[{start:'2026-06-04',end:'2026-06-05'}]},'2026-06-04'),'unscheduled')
})

test('manual nutrition totals replace meal totals for the same day and nutrient',()=>{
  const calories={...p,template:'calories',kind:'decimal' as const}
  const meal=(nutrition:number|null)=>({
    id:crypto.randomUUID(),kind:'meal' as const,date:day,parentId:null,
    data:{title:'Test öğün',type:'meal' as const,calories:nutrition,protein:null,carbohydrate:null,fat:null,fiber:null,note:''},
  })
  const fixture={...data([]),parameters:[calories],documents:[meal(250),meal(350),meal(null)]}
  assert.equal(aggregate(observations(fixture,calories),'latest'),600)
  assert.equal(aggregate(observations({...fixture,entries:[e(0)]},calories),'latest'),0)
})
