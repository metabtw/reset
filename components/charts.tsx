'use client'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useId } from 'react'
import { Empty } from './page-parts'
import { formatNumber } from '@/lib/tracking'

export type Point = { label:string; value:number|null; compare?:number|null }
export function TrendChart({points,color='#d4f7a3',bars=false,unit='',compare=false,height=190}:{points:Point[];color?:string;bars?:boolean;unit?:string;compare?:boolean;height?:number}) {
  const id = useId().replace(/:/g,'')
  if(!points.some(p=>p.value!==null || p.compare!=null)) return <Empty />
  const axes = <>
    <CartesianGrid stroke="var(--line)" vertical={false} strokeDasharray="3 4"/>
    <XAxis dataKey="label" tick={{fill:'var(--muted)',fontSize:11}} tickLine={false} axisLine={false} minTickGap={18}/>
    <YAxis width={31} tick={{fill:'var(--muted)',fontSize:10}} tickLine={false} axisLine={false} tickFormatter={v=>formatNumber(v)} />
    <Tooltip contentStyle={{background:'var(--card)',border:'1px solid var(--line)',borderRadius:10,color:'var(--text)'}} formatter={v=>`${formatNumber(Number(v))} ${unit}`}/>
  </>
  return <div className="chart" style={{height}} aria-label="Zaman serisi grafiği">
    <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
      {bars ? <BarChart data={points} margin={{top:8,right:4,left:0,bottom:0}}>{axes}
        <Bar dataKey="value" name="Seçilen dönem" isAnimationActive={false} fill={color} radius={[5,5,0,0]} maxBarSize={35}/>
        {compare&&<Bar dataKey="compare" name="Karşılaştırma" isAnimationActive={false} fill="#b3b2ef" radius={[5,5,0,0]} maxBarSize={35}/>}
      </BarChart> : <AreaChart data={points} margin={{top:8,right:8,left:0,bottom:0}}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".23"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient></defs>
      {axes}<Area dataKey="value" name="Seçilen dönem" type="monotone" isAnimationActive={false} stroke={color} strokeWidth={2.5} fill={`url(#${id})`} connectNulls={false} dot={points.filter(p=>p.value!==null).length<10} />
      {compare&&<Area dataKey="compare" name="Karşılaştırma" type="monotone" isAnimationActive={false} stroke="#b3b2ef" fill="none" strokeDasharray="4 3" />}
      </AreaChart>}
    </ResponsiveContainer>
  </div>
}
