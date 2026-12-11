import type { Profile,Value } from './schema'
import { formatValue } from './tracking'

export function measurementUnit(unit:string, units:Profile['units']) {
  if(units==='imperial'&&unit==='kg') return {label:'lb',factor:2.2046226218}
  if(units==='imperial'&&unit==='cm') return {label:'in',factor:1/2.54}
  return {label:unit,factor:1}
}

export function displayMeasurement(value:Value|null,unit:string,units:Profile['units']) {
  const {label,factor}=measurementUnit(unit,units)
  return formatValue(typeof value==='number'?value*factor:value,label)
}
