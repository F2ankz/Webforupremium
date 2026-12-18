import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker,{notify} from './worker.mjs'

test('Validate, persist, deduplicate and retry mail safely', async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
  const DB={prepare(sql){
    const q=db.prepare(sql)
    const query=(...params)=>({
      first:async()=>q.get(...params),
      run:async()=>({meta:q.run(...params)}),
      all:async()=>({results:q.all(...params)})
    })
    return {...query(),bind:query}
  }}
  const env={DB,SUBMISSIONS:{limit:async()=>({success:true})}}
  const id=crypto.randomUUID()
  async function post(mod={},origin='https://forupremium.com'){
    const form=new FormData()
    for(const [k,v] of Object.entries({id,lang:'en',contact:'test@example.invalid',name:'test',quantity:'20',product:'untrusted',reference:'GIFT-0019',...mod}))form.set(k,v)
    const request=new Request('https://example.invalid/api/quotes',{method:'POST',body:form,headers:{origin,'X-ForU-Quote':'1','Content-Length':'2000'}})
    return worker.fetch(request,env,{waitUntil:()=>{}})
  }
  assert.equal((await post({},'https://example.invalid')).status,403)
  for(const fields of [{website:'spam'},{reference:'bad'},{quantity:'-2'},{date:'2020-01-01'},{file:new Blob(['text'],{type:'image/jpeg'})}])
    assert.equal((await post(fields)).status,400)
  const first=await post()
  assert.equal(first.status,201)
  assert.deepEqual(await first.json(),{saved:true,id,manual:true})
  assert.equal((await post()).status,200)
  assert.equal((await post({quantity:'21'})).status,409)
  assert.equal(db.prepare('SELECT count(*) AS n FROM quotes').get().n,1)
  const row=()=>db.prepare('SELECT * FROM quotes').get()
  assert.equal(JSON.parse(row().details).url,'https://forupremium.com/en/products/gift-0019/')
  const mail=[]
  let answer={success:'false',message:'needs Activation'}
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    const payload=options.body
    if(typeof payload==='string'){
      assert.equal(options.headers['Content-Type'],'application/json')
      mail.push({url,text:JSON.parse(payload).message})
    }else{
      mail.push({url,text:payload.get('message'),size:payload.get('attachment').size})
    }
    return Response.json(answer)
  })
  await worker.scheduled({},env)
  assert.equal(mail.length,1)
  assert(!mail[0].text.includes('test@example.invalid'))
  assert.equal(row().attempts,0)
  db.exec('UPDATE mail_channel SET check_after=0')
  answer={success:'true'}
  await worker.scheduled({},env)
  assert.equal(mail.length,3)
  assert.equal(mail[2].url,'https://formsubmit.co/ajax/sales@forupremium.com')
  assert(mail[2].text.includes('test@example.invalid'))
  assert(mail[2].text.includes('GIFT-0019'))
  assert(!mail[2].text.includes('untrusted'))
  assert(row().accepted_at)
  await worker.scheduled({},env)
  assert.equal(mail.length,3)
  db.exec("UPDATE quotes SET accepted_at=NULL,retry_at=0,image=x'ffd8ffd9'")
  answer={success:false}
  await Promise.all([notify(env,id),notify(env,id)])
  assert.equal(mail.length,4)
  assert.equal(mail[3].size,4)
  assert.equal(row().accepted_at,null)
  assert(row().retry_at>Date.now()/1000)
  env.SUBMISSIONS.limit=async()=>({success:false})
  assert.equal((await post()).status,429)
})
