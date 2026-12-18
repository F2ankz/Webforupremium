'use strict'
const form=$('#quote-form'),fields=form.elements,notice=$('#status'),result=$('#quote-result')
const submit=$('button[type=submit]',form),source=$('#source')
const today=new Date()
fields.date.min=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10)
let current,requestId
function resetResult(){
 result.hidden=true
 notice.textContent=''
 requestId=null
 submit.disabled=false
}
function clearSource(){
 current=null;fields.reference.value='';source.hidden=true
}
form.oninput=resetResult
fields.product.oninput=clearSource
async function prefill(){
 try{
  const ref=params.get('reference')?.toUpperCase()
  const [options,data]=await Promise.all([fetch(prefix+'/quote-options.json').then(r=>r.json()),loadIndex()])
  for(const value of [...Object.values(options),...data.map(p=>p.code+' · '+p.label)])$('#options').append(new Option(value,value))
  function selectItem(p){
    current=p
    fields.product.value=p.code+' · '+p.label
    fields.reference.value=p.code
    source.href=p.pageUrl
    source.textContent='https://forupremium.com'+p.pageUrl
    source.hidden=false
    for(const a of all('a[href*="line.me"]'))a.href='https://line.me/R/oaMessage/%40forupremium/?'+encodeURIComponent(fields.product.value+'\n'+source.textContent)
  }
  fields.product.oninput=()=>{
    clearSource()
    for(const a of all('a[href*="line.me"]'))a.href='https://line.me/R/oaMessage/%40forupremium/'
    const p=data.find(x=>fields.product.value===x.code+' · '+x.label)
    if(p)selectItem(p)
  }
  if(fields.product.value)return
  const p=data.find(p=>p.code===ref)
  if(p)selectItem(p)
  else if(ref)notice.textContent=t('ไม่พบรหัส กรุณาระบุสินค้าที่ต้องการ','Unknown code. Please enter a product.')
  else if(Object.hasOwn(options,params.get('product')))fields.product.value=options[params.get('product')]
 }catch{notice.textContent=failure}
}
prefill()
function draft(){
 const summary=Array.from(form.querySelectorAll('label:not([hidden])')).map(l=>{
   const input=l.querySelector('input,textarea')
   return input.type!=='file'&&input.value?$('span',l).textContent+' — '+input.value:''
 }).filter(Boolean)
 if(current)summary.push(source.textContent)
 const text=summary.join('\n')
 $('#quote-summary').textContent=text
 $('#email-quote').onclick=()=>{track('click_email');location.href='mailto:sales@forupremium.com?subject='+encodeURIComponent(t('ขอใบเสนอราคา ','Quote request ')+fields.product.value)+'&body='+encodeURIComponent(text)}
 $('#download').href='data:text/plain;charset=utf-8,'+encodeURIComponent(text)
 result.hidden=false
}
if($('#draft'))$('#draft').onclick=()=>{if(form.reportValidity())draft()}
$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('#quote-summary').textContent);notice.textContent=t('คัดลอกแล้ว','Copied')}
 catch{notice.textContent=t('กรุณาเลือกข้อความเพื่อคัดลอก','Select the text to copy it.')}
}
async function referenceImage(file){
 const image=new Image(),url=URL.createObjectURL(file)
 try{
   image.src=url
   await image.decode()
   if(image.naturalWidth*image.naturalHeight>20000000)throw Error()
   const canvas=document.createElement('canvas')
   let scale=Math.min(1,2000/Math.max(image.naturalWidth,image.naturalHeight))
   for(let step=0;step<4;step++,scale*=0.75){
     canvas.width=Math.max(1,Math.round(image.naturalWidth*scale))
     canvas.height=Math.max(1,Math.round(image.naturalHeight*scale))
     const ctx=canvas.getContext('2d')
     ctx.fillStyle='#fff'
     ctx.fillRect(0,0,canvas.width,canvas.height)
     ctx.drawImage(image,0,0,canvas.width,canvas.height)
     const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.85))
     if(blob && blob.size<1400000)return blob
   }
   throw Error()
 }catch{throw Error('400')}
 finally{URL.revokeObjectURL(url)}
}
form.onsubmit=async e=>{
 e.preventDefault()
 if(submit.disabled)return
 if(form.hasAttribute('data-draft-only')){
   draft()
   result.scrollIntoView({block:'center'})
   $('#email-quote').focus({preventScroll:true})
   return
 }
 const file=fields.file.files[0]
 if(file&&(file.size>4194304||!['image/png','image/jpeg'].includes(file.type))){
   notice.textContent=t('ใช้ไฟล์ JPG หรือ PNG ไม่เกิน 4 MB','Use JPG or PNG up to 4 MB.');return
 }
 const data=new FormData(form)
 if(!file)data.delete('file')
 requestId??=crypto.randomUUID()
 data.set('id',requestId)
 data.set('lang',document.documentElement.lang)
 result.hidden=true
 const controls=all('button,input,textarea',form)
 controls.forEach(b=>b.disabled=true)
 notice.textContent=t('กำลังส่งคำขอ…','Submitting…')
 let ok=false
 try{
   const external=new URL(form.action).origin!==location.origin
   if(external&&file)data.set('file',await referenceImage(file),'reference.jpg')
   const response=await fetch(form.action,{method:'POST',body:data,headers:external?{'X-ForU-Quote':'1'}:{},credentials:'omit',redirect:'error',referrerPolicy:'origin',signal:AbortSignal.timeout(30000)})
   const body=await response.json().catch(()=>({}))
   if(!response.ok||body.saved!==true||body.id!==requestId)throw Error(String(response.status))
   ok=true
   notice.textContent=t('บันทึกคำขอแล้ว เลขอ้างอิง ','Request saved. Reference ')+body.id
   if(body.manual){
     notice.textContent+=t(' · อีเมลแจ้งฝ่ายขายยังไม่เปิดใช้งาน หากต้องการติดต่อทันที กรุณาส่งร่างด้านล่างทางอีเมลหรือ LINE',' · Sales email notifications are pending activation. For immediate contact, send the draft below by email or LINE.')
     draft()
   }
   track('generate_lead');track('successful_form_submission')
 }catch(err){
   notice.textContent=err.message==='429'?t('ส่งคำขอถี่เกินไป กรุณาลองใหม่ภายหลัง','Too many requests. Please try later.'):['400','413'].includes(err.message)?t('ตรวจสอบข้อมูลติดต่อ วันที่ และไฟล์แนบอีกครั้ง','Check the contact details, date and attachment.'):t('ยังยืนยันการรับคำขอไม่ได้ ลองอีกครั้งหรือส่งร่างทางอีเมล','Could not confirm receipt. Retry or send the draft by email.')
   draft()
 }finally{
  controls.forEach(b=>b.disabled=false)
  submit.disabled=ok
 }
}
