'use strict'
const $=(selector,root=document)=>root.querySelector(selector)
const all=(selector,root=document)=>[...root.querySelectorAll(selector)]
const en=document.documentElement.lang==='en'
const prefix=en?'/en':''
const t=(th,eng)=>en?eng:th
const params=new URLSearchParams(location.search)
const language=$('[data-language]')
const languageParams=new URLSearchParams(location.search)
languageParams.delete('lang')
language.search=languageParams.toString()
language.hash=location.hash
if(params.get('lang')===(en?'th':'en'))location.replace(language.href)
if(!en&&location.pathname==='/gift-sets/'&&params.get('category')==='notebooks')location.replace('/premium-notebooks/')

const menu=$('#menu'),nav=$('#navigation')
function toggleMenu(open){
 nav.classList.toggle('open',open)
 menu.setAttribute('aria-expanded',String(open))
 if(!open)$('details',nav).open=false
}
menu.onclick=()=>toggleMenu(!nav.classList.contains('open'))
document.addEventListener('click',e=>{if(!nav.contains(e.target)&&!menu.contains(e.target))toggleMenu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)})
for(const b of all('[data-tab]'))b.onclick=()=>{
 for(const tab of all('[data-tab]'))tab.setAttribute('aria-pressed',tab===b)
 for(const panel of all('[data-panel]'))panel.hidden=panel.dataset.panel!==b.dataset.tab
}
for(const b of all('[data-image]'))b.onclick=()=>{
 const img=$('.zoom img')
 img.removeAttribute('srcset')
 img.src=$('.zoom').href=b.dataset.image
 for(const other of all('[data-image]'))other.setAttribute('aria-pressed',other===b)
}
document.addEventListener('click',e=>{
 const b=e.target.closest('.cycle')
 if(!b)return
 const urls=b.dataset.photos.split(',')
 const i=(Number(b.dataset.at||0)+1)%urls.length
 b.dataset.at=i
 const image=$('img',b.parentElement)
 image.removeAttribute('srcset')
 image.src=urls[i]
 $('span',b).textContent=(i+1)+' / '+urls.length
})
const model=$('#model')
if(model)model.addEventListener('toggle',()=>{
 if(!model.open||model.dataset.loaded)return
 model.dataset.loaded='1'
 const s=document.createElement('script')
 s.src='/umbrella.js'
 document.body.append(s)
})
let indexPromise
async function loadIndex(){
 if(!indexPromise)indexPromise=fetch(prefix+'/search-index.json').then(r=>{
   if(!r.ok)throw Error('catalog')
   return r.json()
 }).catch(err=>{indexPromise=null;throw err})
 return indexPromise
}
const norm=s=>s.normalize('NFC').toLowerCase().replaceAll('พรีเมี่ยม','พรีเมียม').replace(/[\s_.-]/g,'')
function matches(text,q){
 const query=norm(q)
 const haystack=norm(text)
 if(/^[a-z]{4}\d{4}$/.test(query))return haystack.startsWith(query)
 return q.trim().split(/\s+/).every(token=>haystack.includes(norm(token)))
}
const count=n=>n?n+t(' รายการ',' results'):t('ไม่พบรายการ ลองเปลี่ยนคำค้นหรือหมวด','No matches. Try a different name or category.')
const failure=t('โหลดข้อมูลไม่สำเร็จ กรุณาลองอีกครั้ง','Could not load results. Try again.')
const finder=$('#finder'),input=$('input',finder),select=$('select',finder),statusText=$('[role=status]',finder)
let limit=12
async function results(){
 let data
 try{data=await loadIndex()}catch{statusText.textContent=failure;return}
 const list=data.filter(p=>(!select.value||p.category===select.value)&&matches([p.code,p.label,p.other,p.categoryName].join(' '),input.value))
 statusText.textContent=count(list.length)
 const container=$('.results',finder)
 container.replaceChildren()
 for(const p of list.slice(0,limit)){
  const row=document.createElement('article'),link=document.createElement('a'),ask=document.createElement('a'),img=new Image()
  img.src=p.image;img.alt='';img.width=img.height=72
  link.href=p.pageUrl
  link.append(img,p.code+' · '+p.label)
  ask.href=p.quoteUrl;ask.textContent=t('สอบถามราคา','Ask for price')
  row.append(link,ask);container.append(row)
 }
 $('.more',finder).hidden=list.length<=limit
}
$('[data-search]').onclick=()=>{
 toggleMenu(false);finder.showModal();input.focus();results()
}
$('[data-close]').onclick=()=>finder.close()
input.oninput=select.onchange=()=>{limit=12;results()}
$('.more',finder).onclick=()=>{limit+=12;results()}
const listing=$('[data-catalog]')
if(listing){
 const q=$('input',listing),filter=$('select',listing),rows=all('.item',listing),more=$('.more',listing)
 let visible=16,dict={},run=0
 if(filter&&params.has('category')&&[...filter.options].some(o=>o.value===params.get('category')))filter.value=params.get('category')
 async function update(){
  const current=++run
  if(q.value){
   try{dict=Object.fromEntries((await loadIndex()).map(p=>[p.code,p.other+' '+p.categoryName]))}catch{}
  }
  if(run!==current)return
  let n=0
  for(const row of rows){
   const valid=(!filter?.value||row.dataset[listing.dataset.catalog]===filter.value)&&(!q.value||matches(row.dataset.code+' '+$('h3',row).textContent+' '+(dict[row.dataset.code]||''),q.value))
   row.hidden=!valid||++n>visible
  }
  $('output',listing).textContent=count(n)
  more.hidden=visible>=n
 }
 q.oninput=()=>{visible=16;update()}
 if(filter)filter.onchange=q.oninput
 more.onclick=()=>{visible+=16;update()}
 update()
}

// Only public catalogue codes and fixed event names can enter analytics.
const consent=$('#consent'),settings=$('[data-settings]'),started=Date.now()
let allowed=false
const getChoice=()=>{try{return localStorage.getItem('foru_measurement')}catch{return null}}
const ads='AW-18494901185'
const destinations={click_line:ads+'/RdhNCKGAypUdEMGXh_NE',click_phone:ads+'/WCRHCKSAypUdEMGXh_NE'}
const {ga,gtm,view,code:sku}=document.body.dataset
const production=['forupremium.com','www.forupremium.com'].includes(location.hostname)
window.dataLayer=window.dataLayer||[]
function tag(){window.dataLayer.push(arguments)}
function track(event){
 if(!allowed)return
 const data=sku?{item_id:sku}:{}
 if(gtm||!ga)window.dataLayer.push({event,...data})
 else tag('event',event,data)
 if(destinations[event]&&Date.now()-started>=5000){
   if(event==='click_phone'&&!matchMedia('(pointer:coarse)').matches)return
   try{
     if(sessionStorage.getItem(event))return
     sessionStorage.setItem(event,'1')
   }catch{}
   tag('event','conversion',{send_to:destinations[event]})
 }
}
function enable(){
 if(allowed)return
 allowed=true
 tag('consent','default',{ad_storage:'granted',analytics_storage:'granted',ad_user_data:'denied',ad_personalization:'denied'})
 tag('js',new Date())
 tag('set',{page_location:location.origin+location.pathname,page_referrer:''})
 tag('config',ads)
 if(ga&&!gtm)tag('config',ga)
 if(production){
  const load=path=>{const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/'+path;document.head.append(s)}
  load('gtag/js?id='+ads)
  if(gtm){window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});load('gtm.js?id='+gtm)}
 }
 if(view)track(view)
}
settings.onclick=()=>consent.showModal()
$('[data-agree]').onclick=()=>{
 try{localStorage.setItem('foru_measurement','yes')}catch{}
 consent.close();enable()
}
$('[data-deny]').onclick=()=>{
 try{localStorage.setItem('foru_measurement','no')}catch{}
 consent.close()
 if(allowed){
   allowed=false
   tag('consent','update',{ad_storage:'denied',analytics_storage:'denied'})
   location.reload()
 }
}
if(getChoice()==='yes')enable()
else if(!getChoice())settings.textContent=t('อนุญาตหรือปฏิเสธคุกกี้วัดผล','Allow or decline measurement cookies')
document.addEventListener('click',e=>{
 const a=e.target.closest('a')
 if(!a)return
 if(a.hostname==='line.me')track('click_line')
 else if(a.protocol==='tel:')track('click_phone')
 else if(a.protocol==='mailto:')track('click_email')
 else if(a.pathname.endsWith('.pdf'))track('download_catalog')
 else if(a.pathname.endsWith('/quote/')&&!a.hash)track('request_quote')
})
