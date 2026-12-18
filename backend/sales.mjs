const labels = {
  name:'ชื่อผู้ติดต่อ',company:'บริษัท',contact:'ช่องทางติดต่อ',product:'สินค้า',
  reference:'รหัส',url:'หน้าสินค้า',quantity:'จำนวน',date:'วันที่ใช้งาน',
  budget:'งบต่อชิ้น (บาท)',details:'รายละเอียด',lang:'ภาษา'
}
export async function configured(env) {
  if(env.RESEND_API_KEY && env.MAIL_FROM)return true
  const row=await env.DB.prepare("SELECT active FROM mail_channel WHERE name='sales'").first()
  return row?.active===1
}

async function relay(subject,text,image) {
  const headers={Accept:'application/json',Origin:'https://forupremium.com',Referer:'https://forupremium.com/quote/'}
  let body
  if(image) {
    body=new FormData()
    body.set('_subject',subject)
    body.set('message',text)
    body.set('attachment',new Blob([new Uint8Array(image)],{type:'image/jpeg'}),'reference.jpg')
  } else {
    headers['Content-Type']='application/json'
    body=JSON.stringify({_subject:subject,message:text})
  }
  const response=await fetch('https://formsubmit.co/ajax/sales@forupremium.com',{
    method:'POST',signal:AbortSignal.timeout(65000),redirect:'manual',headers,body
  })
  if(!response.ok)return 'provider_'+response.status
  const result=await response.json().catch(()=>({}))
  if(result.success===true||result.success==='true')return 'accepted'
  if(/activat/i.test(result.message||''))return 'activation'
  return 'no_receipt'
}

// Test only with a non-customer message until Sales has verified the destination.
export async function checkChannel(env) {
  if(await configured(env))return true
  const lock=await env.DB.prepare("UPDATE mail_channel SET check_after=unixepoch()+600 WHERE name='sales' AND active=0 AND check_after<=unixepoch() RETURNING name").first()
  if(!lock)return false
  let status
  try {
    status=await relay('For U Premium · ทดสอบระบบแจ้งคำขอราคา','การทดสอบระบบจาก forupremium.com ไม่มีคำขอจากลูกค้า ไม่ต้องจัดทำใบเสนอราคา')
  }catch{status='network'}
  const ready=status==='accepted'
  await env.DB.prepare("UPDATE mail_channel SET active=?,status=?,check_after=unixepoch()+? WHERE name='sales'").bind(ready?1:0,status,status==='activation'?86400:3600).run()
  return ready
}

function encode(blob) {
  const bytes=new Uint8Array(blob)
  let ascii=''
  for(let i=0;i<bytes.length;i+=8192)ascii+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(ascii)
}

export async function deliver(env,id,data) {
  const row=await env.DB.prepare('SELECT image FROM quotes WHERE id=?').bind(id).first()
  const message={
    from:env.MAIL_FROM,
    to:['sales@forupremium.com'],
    subject:'For U Premium · ขอใบเสนอราคา '+(data.reference||'')+' '+id,
    text:['เลขอ้างอิง '+id,...Object.entries(labels).filter(([key])=>data[key])
      .map(([key,label])=>label+' — '+data[key])].join('\n')
  }
  if(!env.RESEND_API_KEY || !env.MAIL_FROM) {
    const status=await relay(message.subject,message.text,row.image)
    if(status==='activation')await env.DB.prepare("UPDATE mail_channel SET active=0,status='activation',check_after=unixepoch()+86400 WHERE name='sales'").run()
    return status
  }
  if(row.image)message.attachments=[{filename:'reference.jpg',content:encode(row.image)}]
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',signal:AbortSignal.timeout(15000),redirect:'error',
    headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'quote/'+id},
    body:JSON.stringify(message)
  })
  if(!response.ok)return 'provider_'+response.status
  const result=await response.json()
  return typeof result.id==='string' && result.id ? 'accepted' : 'no_receipt'
}
