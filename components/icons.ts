import { Activity, Apple, BookOpen, CalendarDays, ChartNoAxesCombined, Check, Cigarette, Droplet, Dumbbell, House, LockKeyhole, Moon, NotebookPen, Scale, Settings2, SlidersHorizontal, Smartphone, Sparkles, Sun, UserRound } from 'lucide-react'

export const icons = {activity:Activity,apple:Apple,book:BookOpen,calendar:CalendarDays,chart:ChartNoAxesCombined,check:Check,cigarette:Cigarette,droplet:Droplet,dumbbell:Dumbbell,home:House,lock:LockKeyhole,moon:Moon,notebook:NotebookPen,scale:Scale,settings:Settings2,sliders:SlidersHorizontal,smartphone:Smartphone,sparkles:Sparkles,sun:Sun,user:UserRound}
export const moduleIcons = {sleep:Moon,fitness:Dumbbell,nutrition:Apple,smoking:Cigarette,'digital-detox':Smartphone,reading:BookOpen,'personal-care':Sparkles,journal:NotebookPen,private:LockKeyhole}
export const getIcon = (key: string) => icons[key as keyof typeof icons] ?? Activity
