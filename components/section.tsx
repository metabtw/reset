'use client'
import { Dashboard } from './dashboard'
import { Calendar,Habits } from './history'
import { Analytics } from './analytics'
import { Parameters } from './parameters'
import { Privacy,Settings } from './settings'
import { ModulePage } from './modules'
import { sections } from '@/lib/schema'

export function Section({section}:{section:string}) {
  switch(section){
    case 'dashboard':return <Dashboard/>
    case 'calendar':return <Calendar/>
    case 'habits':return <Habits/>
    case 'analytics':return <Analytics/>
    case 'settings':return <Settings/>
    case 'settings/parameters':case 'parameters':return <Parameters/>
    case 'settings/privacy':case 'privacy':return <Privacy/>
    default:return sections.some(s=>s===section)?<ModulePage key={section} module={section as typeof sections[number]}/>:null
  }
}
