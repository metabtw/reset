'use client'
import { createContext,useContext,useState,type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Bell, ChevronDown, ChevronLeft, ChevronRight, PanelLeftClose, Plus, X } from 'lucide-react'
import { Brand } from './brand'
import { Button } from './ui/button'
import { Modal } from './ui/dialog'
import { icons, moduleIcons } from './icons'
import { moduleNames } from '@/lib/catalog'
import { parameterPrivate, dateLabel,dayInZone,dayStatus,parameterEnabled,ruleAt,scheduled,shift } from '@/lib/tracking'
import { type Data,type Profile,type Mutation,type Parameter,type Entry,type DocumentKind,type DomainDocument } from '@/lib/schema'
import { send } from '@/lib/client'
import { QuickEntry } from './quick-entry'
import { Section } from './section'

export type Quick = { date?:string; parameter?:Parameter; entry?:Entry; kind?:DocumentKind; document?:DomainDocument }
type ShellState = { data:Data; profile:Profile; today:string; demo:boolean; save:(op:Mutation)=>Promise<void>; open:(quick?:Quick)=>void; navigate:(route:string)=>void; notice:(text:string,undo?:()=>Promise<void>)=>void }
const Context = createContext<ShellState | null>(null)
export const useLife = () => {
  const value = useContext(Context)
  if(!value) throw new Error('Missing application context')
  return value
}
const primary = [['dashboard','Bugün',icons.home],['calendar','Takvim',icons.calendar],['habits','Alışkanlıklar',icons.check],['analytics','Analiz',icons.chart]] as const
const update = <T extends {id:string}>(items:T[],item:T) => items.some(i=>i.id===item.id) ? items.map(i=>i.id===item.id?item:i) : [...items,item]
function apply(data:Data, op:Mutation): Data {
  switch(op.action) {
    case 'entry': return {...data,entries:update(data.entries,op.value)}
    case 'document': return {...data,documents:update(data.documents,op.value)}
    case 'parameter': return {...data,parameters:update(data.parameters,op.value),rules:op.rule?update(data.rules,op.rule):data.rules}
    case 'rule': return {...data,rules:[...data.rules.filter(r=>r.parameterId!==op.value.parameterId||r.effective!==op.value.effective),op.value]}
    case 'category': return {...data,categories:update(data.categories,op.value)}
    case 'profile': return {...data,profile:op.value}
    case 'parameterOrder': return {...data,parameters:data.parameters.map(p=>op.ids.includes(p.id)?{...p,position:op.ids.indexOf(p.id)}:p)}
    case 'restore': return op.value.data
    case 'remove': return {...data,[op.table]:data[op.table].filter(r=>r.id!==op.id),documents:op.table==='documents'?data.documents.filter(d=>d.id!==op.id&&d.parentId!==op.id):data.documents}
    default: return data
  }
}

export function AppShell({initial,email,demo=false,children}: {initial:Data;email:string;demo?:boolean;children:ReactNode}) {
  const [data,setData] = useState(initial)
  const [collapsed,setCollapsed] = useState(false)
  const [quick,setQuick] = useState<Quick | null>(null)
  const [reminders,setReminders] = useState(false)
  const [demoRoute,setDemoRoute] = useState('dashboard')
  const [toast,setToast] = useState<{text:string;undo?:()=>Promise<void>}|null>(null)
  const pathname = usePathname()
  const profile = data.profile!
  const today = dayInZone(profile.timezone)
  const route = demo ? demoRoute : pathname.slice(1)
  const due = data.parameters.filter(p=>p.reminder&&!parameterPrivate(p)&&parameterEnabled(p,profile)&&scheduled(p,ruleAt(data.rules,p.id,today),today))
  const careDue=profile.modules.includes('personal-care')?data.documents.filter(doc=>
    (doc.kind==='appointment'&&doc.date>=today&&doc.date<=shift(today,7))||
    (doc.kind==='product'&&doc.data.replacement&&doc.data.replacement>=today&&doc.data.replacement<=shift(today,7))
  ):[]
  const dueCount=due.filter(p=>dayStatus(data,p,today)!=='complete').length+careDue.length
  const label = [...primary,...Object.entries(moduleNames)].find(([path])=>path===route)?.[1] ?? 'Profil'
  const initials = profile.name.split(/\s+/).slice(0,2).map(word=>word[0]).join('').toLocaleUpperCase('tr')
  const save = async (op:Mutation) => {
    if(!demo) await send(op)
    if(!demo && ['restore','rule','parameter','remove','profile'].includes(op.action)) {
      const response = await fetch('/api/data',{cache:'no-store'})
      if(response.ok) { setData(await response.json()); return }
    }
    setData(previous=>apply(previous,op))
  }
  const navigate = (path:string) => { if(demo) {setDemoRoute(path.replace(/^\//,''));window.scrollTo(0,0)} else window.location.assign(path) }
  const open = (value:Quick={}) => setQuick(value)
  const nav = (path:string,text:string,Icon:typeof icons.home) => (
    <Link href={demo?'/demo':'/'+path} key={path} title={text} aria-current={route===path?'page':undefined} className={'nav-item '+(route===path?'selected':'')}
      onClick={demo?e=>{e.preventDefault();navigate(path)}:undefined}><Icon size={19} strokeWidth={1.8}/><span>{text}</span></Link>
  )
  return <Context.Provider value={{ data,profile,today,demo,save,open,navigate,notice:(text,undo)=>setToast({text,undo}) }}>
    <div className={'app-shell '+(collapsed?'collapsed':'')} data-theme={profile.theme}>
      <a className="skip-link" href="#main">İçeriğe geç</a>
      <aside className="sidebar">
        <div className="sidebar-brand"><Brand compact={collapsed} /><button className="icon-button collapse-control" aria-label={collapsed?'Menüyü genişlet':'Menüyü daralt'} onClick={()=>setCollapsed(!collapsed)}>{collapsed?<ChevronRight size={16}/>:<PanelLeftClose size={17}/>}</button></div>
        <nav aria-label="Ana menü" className="desktop-menu">
          <p className="nav-label">GENEL</p>
          {primary.map(([path,text,Icon])=>nav(path,text,Icon))}
          <p className="nav-label modules-label">TAKİP MODÜLLERİ</p>
          {profile.modules.filter(m=>m!=='private').map(path=>nav(path,moduleNames[path],moduleIcons[path]))}
          <p className="nav-label modules-label">KİŞİSEL</p>
          {nav('settings/parameters','Parametreler',icons.sliders)}
          {nav('settings','Ayarlar',icons.settings)}
        </nav>
        <Link href={demo?'/demo':'/settings'} onClick={demo?e=>{e.preventDefault();navigate('settings')}:undefined} className="sidebar-profile">
          <span className="avatar">{initials}</span><span className="profile-text"><b>{profile.name}</b><small>{demo?'Örnek çalışma alanı':email}</small></span><ChevronDown className="profile-text" size={15}/>
        </Link>
      </aside>
      <div className="workspace">
        <header className="topbar"><div className="desktop-breadcrumb"><span>Çalışma alanım</span><ChevronRight size={14}/><strong>{label}</strong></div><div className="mobile-brand"><Brand compact/><strong>RESET<span>.</span></strong></div>
          <div className="top-actions">{demo&&<span className="demo-tag">Örnek veriler</span>}
            <button className="icon-button notification-button" type="button" aria-label="Hatırlatmalar" onClick={()=>setReminders(true)}><Bell size={19}/>{profile.reminders&&dueCount>0&&<span className="notification-dot" aria-label={dueCount+' hatırlatma'}/>}</button>
            <Button onClick={()=>open()} className="desktop-add"><Plus size={18}/> Veri Gir</Button>
          </div>
        </header>
        <main id="main" className="main-content">{demo?<Section section={demoRoute}/>:children}</main>
      </div>
      <nav className="mobile-nav" aria-label="Mobil menü">
        {nav('dashboard','Bugün',icons.home)}{nav('calendar','Takvim',icons.calendar)}
        <button onClick={()=>open()} className="mobile-entry"><span><Plus size={24}/></span>Veri Gir</button>
        {nav('analytics','Analiz',icons.chart)}{nav('settings','Profil',icons.user)}
      </nav>
      {quick && <QuickEntry key={quick.document?.id??quick.entry?.id??quick.parameter?.id??quick.kind??'menu'} initial={quick} onClose={()=>setQuick(null)} />}
      <Modal title="Hatırlatmalar" open={reminders} onClose={()=>setReminders(false)}>
        {profile.reminders ? <div className="form-stack">{due.map(p=><button key={p.id} className="list-row item-button" onClick={()=>{setReminders(false);open({parameter:p})}}><span>{p.name}</span><strong>{p.reminder}</strong></button>)}
          {careDue.map(doc=>doc.kind==='appointment'||doc.kind==='product'?<button key={doc.id} className="list-row item-button" onClick={()=>{setReminders(false);open({document:doc})}}>
            <span>{doc.data.title}<small>{doc.kind==='appointment'?'Bakım randevusu':'Ürün yenileme'}</small></span>
            <strong>{dateLabel(doc.kind==='product'?doc.data.replacement!:doc.date,'d MMM')}{doc.kind==='appointment'&&doc.data.time?' · '+doc.data.time:''}</strong>
          </button>:null)}
          {!due.length&&!careDue.length&&<p className="muted">Planlanmış hatırlatma yok.</p>}</div> : <p className="muted">Hatırlatmalar kapalı.</p>}
      </Modal>
      {toast && <div className="toast" role="status">{toast.text}{toast.undo&&<Button variant="outline" onClick={async()=>{try{await toast.undo?.();setToast({text:'İşlem geri alındı.'})}catch{setToast({text:'İşlem geri alınamadı.'})}}}><ChevronLeft size={14}/> Geri al</Button>}<button className="icon-button" onClick={()=>setToast(null)} aria-label="Bildirimi kapat"><X size={17}/></button></div>}
    </div>
  </Context.Provider>
}
