import { strict as assert } from 'node:assert'
import { readdir,readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { defaultProfile,starterData } from '../lib/catalog'

test('migration, owner RLS, transactional restore and Storage path policies',async()=>{
  const pg=new PGlite()
  try{
    await pg.exec(`
      create role anon; create role authenticated;
      create schema auth; create schema storage;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('app.test_user',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select '{"is_anonymous":false}'::jsonb$$;
      grant usage on schema auth,storage to authenticated;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid default gen_random_uuid(), name text,bucket_id text);
      alter table storage.objects enable row level security;
      grant select,insert,delete on storage.objects to authenticated;
      create function storage.foldername(name text) returns text[] language sql immutable as $$select string_to_array(name,'/')$$;
    `)
    for(const name of (await readdir('supabase/migrations')).filter(n=>n.endsWith('.sql')).sort()) await pg.exec(await readFile('supabase/migrations/'+name,'utf8'))
    const alice=crypto.randomUUID()
    const bob=crypto.randomUUID()
    await pg.query('insert into auth.users(id) values ($1),($2)',[alice,bob])
    await pg.exec('set role anon')
    await assert.rejects(pg.query('select * from public.profiles'),/permission denied/)
    await pg.exec('reset role;set role authenticated')
    await pg.query("select set_config('app.test_user',$1,false)",[alice])
    const fixture=starterData({...defaultProfile('2026-06-01'),name:'Test'})
    await pg.query('select public.reset_restore($1,true)',[JSON.stringify(fixture)])
    assert.equal((await pg.query('select * from public.profiles')).rows.length,1)
    await assert.rejects(pg.query('select public.reset_restore($1,true)',[JSON.stringify(fixture)]),/Profile already exists/)
    const pid=fixture.parameters[0].id
    await pg.query("insert into storage.objects(name,bucket_id) values($1,'reset-private')",[alice+'/file.jpg'])
    assert.equal((await pg.query('select * from storage.objects')).rows.length,1)
    await pg.query("select set_config('app.test_user',$1,false)",[bob])
    for(const table of ['profiles','tracking_parameters','parameter_rules','parameter_entries','categories','domain_records','progress_photos']) {
      assert.equal((await pg.query('select * from public.'+table)).rows.length,0)
    }
    assert.equal((await pg.query('select * from storage.objects')).rows.length,0)
    assert.equal((await pg.query("delete from storage.objects where name=$1 returning id",[alice+'/file.jpg'])).rows.length,0)
    await assert.rejects(pg.query("insert into storage.objects(name,bucket_id) values($1,'reset-private')",[alice+'/new.jpg']),/row-level security/)
    await assert.rejects(pg.query("insert into public.parameter_entries(parameter_id,record_date,data) values($1,'2026-06-01','{\"value\":1}')",[pid]),/foreign key/)
    assert.equal((await pg.query("update public.tracking_parameters set data=data where id=$1 returning id",[pid])).rows.length,0)
    await pg.query("select set_config('app.test_user',$1,false)",[alice])
    assert.equal((await pg.query('select * from public.tracking_parameters')).rows.length,fixture.parameters.length)
  }finally{await pg.close()}
})
