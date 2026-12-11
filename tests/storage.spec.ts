import { readFile } from 'node:fs/promises'
import { createClient } from '@supabase/supabase-js'
import { expect,test } from '@playwright/test'

const url=process.env.RESET_TEST_SUPABASE_URL
const publishable=process.env.RESET_TEST_SUPABASE_PUBLISHABLE_KEY
const secret=process.env.RESET_TEST_SUPABASE_SECRET_KEY

test('private uploads, book cover backups and account deletion use real Storage',async({page})=>{
  test.skip(process.env.RESET_TEST_STORAGE!=='1'||!url||!publishable||!secret,'Requires the Supabase Storage integration environment.')
  test.setTimeout(45_000)
  const auth={persistSession:false,autoRefreshToken:false}
  const privileged=createClient(url!,secret!,{auth})
  const owner=createClient(url!,publishable!,{auth})
  const peer=createClient(url!,publishable!,{auth})
  const accounts=[owner,peer]
  const emails=accounts.map(()=>crypto.randomUUID()+'@example.com')
  const password=crypto.randomUUID()+'!Aa2'
  const ids:string[]=[]
  try{
    for(const [index,account] of accounts.entries()){
      const created=await privileged.auth.admin.createUser({email:emails[index],password,email_confirm:true})
      expect(created.error).toBeNull()
      ids.push(created.data.user!.id)
      expect((await account.auth.signInWithPassword({email:emails[index],password})).error).toBeNull()
    }

    await page.goto('/login')
    await page.getByLabel('E-posta').fill(emails[0])
    await page.getByLabel('Parola').fill(password)
    await page.getByRole('button',{name:'Giriş yap'}).click()
    await page.getByLabel('Adın').fill('Fotoğraf Testi')
    await page.getByRole('button',{name:'Devam et'}).click()
    await page.getByRole('button',{name:'Devam et'}).click()
    await page.getByRole('button',{name:'Programı başlat'}).click()
    await expect(page).toHaveURL(/\/dashboard$/)
    const date='2026-06-01'
    const origin=new URL(page.url()).origin
    const bookKey=crypto.randomUUID()
    const book=await page.request.post('/api/data',{headers:{origin},data:{
      action:'document',value:{id:bookKey,date,kind:'book',parentId:null,data:{
        title:'Test kitabı',author:'Test',pages:110,current:10,status:'reading',start:date,completed:null,rating:null,quote:'',note:'',
      }},
    }})
    expect(book.ok(),await book.text()).toBeTruthy()
    const file={name:'test-card.png',mimeType:'image/png',buffer:await readFile('public/icons/icon-192.png')}
    for(const category of ['body','book']){
      const upload=await page.request.post('/api/photos',{headers:{origin},multipart:{category,date,file,...(category==='book'?{bookKey}:{})}})
      expect(upload.ok(),await upload.text()).toBeTruthy()
    }
    const list=await page.request.get('/api/photos')
    expect(list.ok(),await list.text()).toBeTruthy()
    const records=await list.json()
    expect(records).toHaveLength(2)
    const cover=records.find((p:{category:string})=>p.category==='book')
    expect(cover).toMatchObject({bookKey})
    expect(cover.url).toContain('/object/sign/reset-private/')
    expect((await page.request.get(cover.url)).ok()).toBeTruthy()
    const metadata=await owner.from('progress_photos').select('path').eq('id',cover.id).single()
    expect(metadata.error).toBeNull()
    const denied=await peer.storage.from('reset-private').createSignedUrl(metadata.data!.path,90)
    expect(denied.error).toBeTruthy()
    expect((await peer.from('progress_photos').select('id')).data).toEqual([])

    await page.goto('/reading')
    await expect(page.getByRole('img',{name:'Test kitabı kapağı'})).toBeVisible()
    await page.goto('/settings/privacy')
    const downloadPromise=page.waitForEvent('download')
    await page.getByRole('button',{name:'Fotoğraflarla tam yedek'}).click()
    const download=await downloadPromise
    const savedPath=await download.path()
    expect(savedPath).toBeTruthy()
    const backup=JSON.parse(await readFile(savedPath!,'utf8'))
    expect(backup.version).toBe(2)
    expect(backup.photos.find((p:{category:string})=>p.category==='book').bookKey).toBe(bookKey)
    await page.getByLabel('JSON dosyası').setInputFiles(savedPath!)
    page.once('dialog',async dialog=>{await dialog.accept()})
    await page.getByRole('button',{name:'Yedeği yükle'}).click()
    await expect(page.getByRole('status')).toContainText('Yedek geri yüklendi.')
    await page.goto('/reading')
    await expect(page.getByRole('img',{name:'Test kitabı kapağı'})).toBeVisible()
    const duplicateCheck=await page.request.get('/api/photos')
    expect(await duplicateCheck.json()).toHaveLength(2)

    await page.goto('/settings/privacy')
    await page.getByLabel('Parola',{exact:true}).fill(password)
    await page.getByRole('checkbox',{name:'Kalıcı silmeyi onaylıyorum.'}).check()
    await page.getByRole('button',{name:'Hesabı kalıcı olarak sil'}).click()
    await expect(page).toHaveURL(/\/login$/)
    const deleted=await privileged.auth.admin.getUserById(ids[0])
    expect(deleted.data.user).toBeNull()
    expect((await privileged.storage.from('reset-private').list(ids[0])).data).toEqual([])
    expect((await page.request.get('/api/photos')).status()).toBe(401)
  }finally{
    for(const id of ids){
      const bucket=privileged.storage.from('reset-private')
      const files=await bucket.list(id)
      if(files.data?.length)await bucket.remove(files.data.map(file=>id+'/'+file.name))
      await privileged.auth.admin.deleteUser(id)
    }
  }
})
