import { createClient } from '@supabase/supabase-js'
import { expect,test } from '@playwright/test'

const url=process.env.RESET_TEST_SUPABASE_URL
const publishable=process.env.RESET_TEST_SUPABASE_PUBLISHABLE_KEY
const secret=process.env.RESET_TEST_SUPABASE_SECRET_KEY

test('Supabase owner login, onboarding, persistence and cross-user isolation',async({page})=>{
  test.skip(!url||!publishable||!secret,'Requires an isolated live Supabase test instance.')
  const admin=createClient(url!,secret!,{auth:{persistSession:false,autoRefreshToken:false}})
  const client=()=>createClient(url!,publishable!,{auth:{persistSession:false,autoRefreshToken:false}})
  const first='reset-test-'+crypto.randomUUID()+'@example.com'
  const second='reset-test-'+crypto.randomUUID()+'@example.com'
  const password=crypto.randomUUID()+'!Aa2'
  const owners:string[]=[]
  try{
    const signup=await client().auth.signUp({email:'reset-signup-'+crypto.randomUUID()+'@example.com',password})
    expect(signup.error).toBeTruthy()
    for(const email of [first,second]){
      const result=await admin.auth.admin.createUser({email,password,email_confirm:true})
      expect(result.error).toBeNull()
      owners.push(result.data.user!.id)
    }
    await page.goto('/login')
    await page.getByLabel('E-posta').fill(first)
    await page.getByLabel('Parola').fill('wrong')
    await page.getByRole('button',{name:'Giriş yap'}).click()
    await expect(page.getByText('E-posta adresi veya parola geçersiz.')).toBeVisible()
    await page.getByLabel('Parola').fill(password)
    await page.getByRole('button',{name:'Giriş yap'}).click()
    await expect(page).toHaveURL(/\/onboarding$/)
    await page.getByLabel('Adın').fill('Test Kullanıcısı')
    await page.getByRole('button',{name:'Devam et'}).click()
    await page.getByRole('button',{name:'60 gün'}).click()
    await page.getByRole('button',{name:'Devam et'}).click()
    await page.getByRole('button',{name:'Programı başlat'}).click()
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByRole('heading',{name:'60 Günlük Reset'})).toBeVisible()
    await page.goto('/settings/parameters')
    await page.getByRole('button',{name:'Yeni parametre'}).click()
    await page.getByLabel('Ad',{exact:true}).fill('Canlı test ölçümü')
    await page.getByRole('button',{name:'Kaydet',exact:true}).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.reload()
    await expect(page.getByText('Canlı test ölçümü',{exact:true})).toBeVisible()
    const origin=new URL(page.url()).origin
    const initialData=await (await page.request.get('/api/data')).json()
    const custom=initialData.parameters.find((p:{name:string})=>p.name==='Canlı test ölçümü')
    const firstEntry=await page.request.post('/api/data',{headers:{origin},data:{
      action:'entry',value:{id:crypto.randomUUID(),parameterId:custom.id,date:custom.start,timestamp:null,value:true,note:'İlk kayıt'},
    }})
    expect(firstEntry.ok()).toBe(true)
    const backup=await (await page.request.get('/api/data')).json()
    const update=await page.request.post('/api/data',{headers:{origin},data:{
      action:'restore',value:{version:1,data:{...backup,profile:{...backup.profile,duration:30}}},
    }})
    expect(update.ok()).toBe(true)
    const restored=await (await page.request.get('/api/data')).json()
    expect(restored.profile.duration).toBe(30)
    expect(restored.entries[0].value).toBe(true)
    expect(restored.entries[0].parameterId).not.toBe(custom.id)
    const intruder=client()
    expect((await intruder.auth.signInWithPassword({email:second,password})).error).toBeNull()
    const result=await intruder.from('tracking_parameters').select('id')
    expect(result.error).toBeNull()
    expect(result.data).toEqual([])
    await page.goto('/settings')
    await page.getByRole('button',{name:'Çıkış yap'}).click()
    await expect(page).toHaveURL(/\/login$/)
  }finally{
    for(const id of owners)await admin.auth.admin.deleteUser(id)
  }
})
