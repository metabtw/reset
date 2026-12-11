import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  let response = NextResponse.next({ request })
  if (url && key) {
    const client = createServerClient(url,key,{ cookies:{
      getAll:()=>request.cookies.getAll(),
      setAll:values=>{
        for (const {name,value} of values) request.cookies.set(name,value)
        response = NextResponse.next({request})
        for (const {name,value,options} of values) response.cookies.set(name,value,{...options,httpOnly:true})
      }
    } })
    await client.auth.getClaims()
  }
  response.headers.set('Cache-Control','private, no-store')
  return response
}
export const config = { matcher:['/((?!_next/static|_next/image|icons/|hero.webp|sw.js|offline.html|manifest.webmanifest|favicon.ico).*)'] }
