'use client'
import { Area, Bar, ComposedChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useId } from 'react'
import { Empty } from './page-parts'
import { formatNumber } from '@/lib/tracking'

export type Point = {
  label:string
  value:number|null
  compare?:number|null
  target?:number|null
  upper?:number|null
  date?:string
  compareDate?:string
}

export function TrendChart({points,color='#d4f7a3',bars=false,unit='',compare=false,height=190,valueFormat,autoScale=false}:{
  points:Point[];color?:string;bars?:boolean;unit?:string;compare?:boolean;height?:number
  valueFormat?:(n:number)=>string;autoScale?:boolean
}) {
  const id = useId().replace(/:/g,'')
  const recorded=points.filter(p=>p.value!==null)
  if(!recorded.length&&!points.some(p=>p.compare!=null)) return <Empty />
  const hasTarget=points.some(p=>p.target!=null)
  const hasUpper=points.some(p=>p.upper!=null)
  const format=valueFormat??(n=>formatNumber(n)+(unit?' '+unit:''))
  return <div className="chart" style={{height}} aria-label="Zaman serisi grafiği">
    <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
      <ComposedChart data={points} margin={{top:8,right:7,left:0,bottom:0}}>
        <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".23"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient></defs>
        <CartesianGrid stroke="var(--line)" vertical={false} strokeDasharray="3 4"/>
        <XAxis dataKey="label" tick={{fill:'var(--muted)',fontSize:11}} tickLine={false} axisLine={false} minTickGap={18}/>
        <YAxis domain={autoScale?['auto','auto']:undefined} width={valueFormat?45:31} tick={{fill:'var(--muted)',fontSize:10}} tickLine={false} axisLine={false} tickFormatter={valueFormat??(v=>formatNumber(v))} />
        <Tooltip contentStyle={{background:'var(--card)',border:'1px solid var(--line)',borderRadius:10,color:'var(--text)'}}
          labelFormatter={(label,payload)=>{
            const point=payload[0]?.payload as Point|undefined
            return compare&&point?.date&&point.compareDate?point.date+' · '+point.compareDate:label
          }}
          formatter={v=>format(Number(v))}/>
        {bars?<Bar dataKey="value" name="Kayıt" isAnimationActive={false} fill={color} radius={[5,5,0,0]} maxBarSize={35}/>
          :<Area dataKey="value" name="Kayıt" type="monotone" isAnimationActive={false} stroke={color} strokeWidth={2.5} fill={`url(#${id})`} dot={recorded.length<10}/>}
        {compare&&(bars?<Bar dataKey="compare" name="Karşılaştırma" isAnimationActive={false} fill="#b3b2ef" radius={[5,5,0,0]} maxBarSize={35}/>
          :<Line dataKey="compare" name="Karşılaştırma" isAnimationActive={false} stroke="#b3b2ef" strokeDasharray="4 3" dot={false}/>)}
        {hasTarget&&<Line dataKey="target" name={hasUpper?'Hedef alt sınırı':'Hedef'} isAnimationActive={false} stroke="var(--muted)" strokeDasharray="5 4" dot={false}/>}
        {hasUpper&&<Line dataKey="upper" name="Hedef üst sınırı" isAnimationActive={false} stroke="var(--muted)" strokeDasharray="5 4" dot={false}/>}
      </ComposedChart>
    </ResponsiveContainer>
  </div>
}
