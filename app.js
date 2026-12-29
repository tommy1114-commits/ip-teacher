const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog'),titles=['著作權','營業秘密','專利','商標','保密契約'],colors=['#baddff','#b8edda','#ffe59b','#ded2ff','#ffcbb5'],en=['COPYRIGHT','TRADE SECRET','PATENT','TRADEMARK','NDA'],qs=['網路找到的照片，<br>可以放進簡報嗎？','還沒完成的企劃，<br>可以寄回家繼續做嗎？','新產品準備參展，<br>該先公開還是先申請？','新品牌取好名字，<br>怎麼查有沒有人用過？','合作廠商簽了 NDA，<br>圖面就能轉交嗎？']
let db=JSON.parse(localStorage.getItem('zhicai1')||'null')||{mode:['plain','plain'],done:{},marks:[],draft:{},font:0},t,n,m,d,l,key,sel,passages,stage,answers={}
const save=()=>localStorage.setItem('zhicai1',JSON.stringify(db)),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),link=(u,s)=>'<a class="link" target="_blank" rel="noopener" href="'+u+'">'+esc(s)+'</a>',btn=(s,fn,c='')=>'<button class="'+c+'" onclick="'+fn+'">'+s+'</button>',go=(s,h)=>'<a class="btn" href="#'+h+'">'+s+'</a>',law=i=>'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode='+['J0070017','J0080028'][i],terms=courses.flatMap((x,i)=>x.terms.map(a=>({...a,i})))
function apply(){document.body.style.setProperty('--delta',[-2,0,4][db.font+1]+'px')}
function popup(s){dlg.innerHTML=s;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function size(){if(typeof readerPrefs==="function")return readerPrefs();popup('<h2>閱讀字級</h2><div class="flex">'+['A－','A','A＋'].map((s,i)=>btn(s,'db.font='+(i-1)+';save();apply();dlg.close()',db.font===i-1?'on':'')).join('')+'</div>')}

const readingKey='zhicai-reading-v1'
const lessonIds=courses.flatMap((course,i)=>course.plain.map((_,j)=>i+'-'+j))
function cleanReading(raw){
  const out={}
  for(const id of lessonIds){
    const item=raw?.[id]
    if(!Number.isSafeInteger(item?.at)||item.at<=0||item.at>8640000000000000)continue
    const steps=['','/case','/case/show','/quiz']
    if(hasParts(id))chapterParts(id).slice(1).forEach((_,i)=>steps.push('?lesson='+(i+2)))
    if(id.startsWith('0-'))steps.push('/extra')
    out[id]={at:item.at,read:item.read===true,mode:item.mode==='pro'?'pro':'plain',step:steps.includes(item.step)?item.step:''}
  }
  return out
}
function loadReading(){
  try{return cleanReading(JSON.parse(localStorage.getItem(readingKey)))}catch{return {}}
}
let reading=loadReading(),readingError=false
for(const id of lessonIds)if(db.done[id]&&!reading[id])reading[id]={at:1,read:true,step:'',mode:'plain'}
function recordVisit(){
  const id=t+'-'+n
  const step=location.hash.slice(4)
  reading[id]={at:Date.now(),mode:m,read:!!reading[id]?.read,step}
  reading=cleanReading(reading)
  try{localStorage.setItem(readingKey,JSON.stringify(reading));readingError=false}
  catch{readingError=true}
}
// 舊章節已讀只沿用到第一篇。原課後測驗另列為整課複習。
function hasParts(id){return typeof chapterParts==='function'&&lessonIds.includes(id)}
function partRead(id){return /[a-z]$/.test(id)?!!prefs.records[id]?.done:!!reading[subPath(id).replace('/','-')]?.read}
function chapterRead(id){return hasParts(id)?chapterParts(id).every(partRead):!!reading[id]?.read}
function continueStep(id){
 const step=reading[id]?.step||''
 if(!hasParts(id))return step
 if(step.startsWith('/')&&!db.done[id])return step
 const ids=chapterParts(id),idx=Number(step.split('=')[1]||1)-1
 const next=[...ids.slice(idx),...ids.slice(0,idx)].find(k=>!partRead(k))||ids.find(k=>!prefs.records[k]?.finished)
 return next?subPath(next).slice(3):''
}
function statusOf(id){
 if(chapterRead(id))return (hasParts(id)?chapterParts(id).every(k=>prefs.records[k]?.finished):db.done[id])?'已完成':'已讀'
 return db.done[id]||reading[id]||hasParts(id)&&chapterParts(id).some(k=>partRead(k)||prefs.records[k]?.finished)||db.marks.some(a=>a.t+'-'+a.n===id)||Object.keys(db.draft).some(k=>k.startsWith(id+'-')&&db.draft[k])?'閱讀中':'未開始'
}
function latestReading(ids){
  return ids.filter(id=>reading[id]&&(statusOf(id)==='閱讀中'||hasParts(id)&&statusOf(id)==='已讀')).sort((a,b)=>reading[b].at-reading[a].at)[0]
}
function lessonStrip(ids){
  const labels=ids.map(statusOf)
  return '<span class="strip" role="img" aria-label="'+labels.map((v,j)=>'第'+(j+1)+'課'+v).join('，')+'">'+labels.map(v=>'<i data-state="'+v+'"></i>').join('')+'</span>'
}
function progressSummary(topicId){
  const ids=lessonIds.filter(id=>topicId===undefined||id.startsWith(topicId+'-'))
  const read=ids.filter(chapterRead).length
  const active=ids.filter(id=>statusOf(id)==='閱讀中').length
  const last=latestReading(ids)
  let resume=''
  if(last){
    const [i,j]=last.split('-').map(Number), item=reading[last]
    const suffix=continueStep(last),sub=hasParts(last)&&!suffix.startsWith('/')?Number(suffix.split('=')[1]||1):0
    const step={'':'課文','/case':'案例','/case/show':'案例解析','/quiz':'測驗','/extra':'延伸閱讀'}[suffix]||'課文'
    resume='<a class="resume" href="#'+i+'/'+j+suffix+'"><span><small>'+new Date(item.at).toLocaleDateString('zh-TW')+' · 第 '+(sub?(j+1)+'-'+sub:j+1)+' 課 · '+step+'</small><br><strong>'+esc(sub?unitData[chapterParts(last)[sub-1]].title:courses[i].plain[j].title)+'</strong></span><span class="btn">繼續閱讀 →</span></a>'
  }
  return '<section class="progress" aria-label="學習進度"><div class="tally"><strong>已讀 '+read+' / '+ids.length+' 課</strong>'+lessonStrip(ids)+'<small>閱讀中 '+active+'　未開始 '+(ids.length-read-active)+'</small></div>'+resume+'</section>'
}
function readControl(){
  
  const read=reading[t+'-'+n].read
  return '<button id="read-toggle" aria-pressed="'+read+'" onclick="toggleRead()">'+(read?'✓ 已讀 · 取消已讀':'標為已讀')+'</button>'
}
function toggleRead(){
  const item=reading[t+'-'+n]
  item.read=!item.read
  recordVisit()
  document.querySelector('#read-control').innerHTML=readControl()
  document.querySelector('#read-toggle').focus()
  if(hasParts(t+'-'+n)&&!stage)document.querySelectorAll('.series').forEach(nav=>nav.outerHTML=seriesNav())
  if(readingError)alert('瀏覽器無法儲存進度，重新整理後可能遺失。')
}
function home(){return '<h1>今天想了解哪一種智財？</h1><p class="sub">從工作中遇到的問題，找到適合你的課。共 5 個專區、18 堂課。</p><div class="grid">'+titles.map(homeTile).join('')+'</div>'}
function homeTile(title,i){
  const course=courses[i]
  const ids=lessonIds.filter(id=>id.startsWith(i+'-'))
  const read=ids.filter(chapterRead).length
  const last=latestReading(ids)
  let detail=course?(i===4?'3 課 · 12 篇':i?'8 課 · 22 篇':'7 課 · 23 篇'):'課程籌備中'
  if(read)detail='已讀 '+read+' / '+ids.length+' 課'
  let target='#'+i, action=course?(read?'查看課程':'開始學習'):'看看預告'
  if(last){
    const number=Number(last.split('-')[1])
    const suffix=continueStep(last)
    target+='/'+number+suffix
    action='續讀第 '+(hasParts(last)&&!suffix.startsWith('/')?(number+1)+'-'+(suffix.split('=')[1]||1):number+1)+' 課'
    if(!read)detail='共 '+ids.length+' 課'
  }
  return '<article class="tile '+(course?'live':'')+'" style="--tone:'+colors[i]+'">'+
    '<a class="face" href="#'+i+'"><div><span class="en">0'+(i+1)+'　'+en[i]+'</span><h2>'+title+'</h2><strong>'+qs[i]+'</strong></div>'+art[i]+'</a>'+
    '<div class="foot"><span>'+detail+(read||last?lessonStrip(ids):'')+'</span><a class="btn" href="'+target+'" aria-label="'+title+'，'+action+'">'+action+'</a></div></article>'
}
// 各列按白話段落順序排列。數字為同課專業段落，字串指向跨課補充。
const studyMap={
  C01:[[0],[1],[2],[3]],
  C02:[[0,1,2,3,5,7],[4],[6]],
  C03:[[2],[0],[1]],
  C04:[['C03-P2'],[0,2],[1]],
  C05:[[1],[2],[0]],
  C06:[[2],[0],[1]],
  C07:[[0],[1],[2]],
  TS01:[[1,'TS02-P1'],['TS02-P2'],['TS02-P3']],
  TS02:[[0],[1],[2]],TS03:[[0],[1],[2]],TS04:[[2],[1],[0]],
  TS05:[[0],[1],[2]],TS06:[[0],[1],[2]],TS07:[[0],[1],[2]],
  TS08:[[1],[0],[2]]
}
function studySection(a,id,deep){
  const heading=a.title||a.heading
  const lawName=a.articles?'著作權法'+a.articles:a.law
  const source='<small>'+link(a.articleUrl||a.url||law(t),lawName)+(a.reference?' · '+link(a.reference.url,a.reference.title):'')+'</small>'
  if(!deep){
    const previous=a.originalDetail&&db.marks.some(mark=>mark.key===key&&mark.id==='d'+id&&mark.original===a.originalDetail)
    return para(a.scene,'scene'+id)+para(a.rule||a.meaning,'r'+id)+
      para(a.interpretation||a.detail,'d'+id+(a.originalDetail?'v2':''))+
      (previous?'<details open><summary>原文與我的標記</summary>'+para(a.originalDetail,'d'+id)+'</details>':'')+
      (a.evidence?'<b>實務檢查</b>'+para(a.evidence,'e'+id):'')+source
  }
  const guide=typeof studyGuides==='undefined'?null:studyGuides[l.id]
  const example=guide?.related?.[a.id]||guide?.examples[id]
  const worked=example?'<div class="worked"><b>舉例來說</b>'+para(example[0],'example'+id)+
    '<b>怎麼判斷</b>'+para(example[1],'reason'+id)+'</div>':''
  return para(heading,'deepconceptTitle'+id,'h3')+worked+
    '<b>法條怎麼看</b>　'+source+
    para(a.rule||a.meaning,'deepr'+id)+para(a.interpretation||a.detail,'deepd'+id)+
    (a.evidence?'<b>實務檢查</b>'+para(a.evidence,'deepe'+id):'')
}
function studyButton(id,label,title){
  return '<button class="study-toggle" aria-controls="'+id+'" aria-expanded="false" aria-label="'+esc(label+'，'+title)+'" onclick="toggleStudy(this)">'+label+'</button>'
}
function toggleStudy(button){
  const panel=document.getElementById(button.getAttribute('aria-controls'))
  panel.hidden=!panel.hidden
  button.setAttribute('aria-expanded',String(!panel.hidden))
}
function studyPanel(id,body){
  return '<div class="study-panel" id="'+id+'" hidden>'+body+'</div>'
}
function integratedLesson(){
  const advanced=d.pro[n], sections=advanced.sections||advanced.concepts
  const map=studyMap[l.id]
  const used=new Set(map.flat())
  function detail(ref){
    if(typeof ref==='number')return studySection(sections[ref],ref,true)
    const source=d.pro.find(v=>v.id===ref.split('-')[0])
    const a=(source.sections||source.concepts).find(v=>v.id===ref)
    return '<small>選自第 '+(d.pro.indexOf(source)+1)+' 課</small>'+studySection(a,ref.replace('-',''),true)
  }
  const cards=l.concepts.map((a,i)=>{
    const id='study'+i,title=a.heading||a.title
    return box('<div class="study-head">'+para(title,'conceptTitle'+i,'h2')+studyButton(id,'詳細研讀',title)+'</div>'+
      studySection(a,i,false)+studyPanel(id,map[i].map(detail).join('')))
  }).join('')
  const more=sections.map((a,i)=>used.has(i)?'':detail(i)).join('')
  const overview=advanced.summary&&advanced.summary!==l.summary?para(advanced.summary,'deepsummary'):''
  return para(l.summary,'summary')+cards+
    (more||overview?'<div class="more-study">'+studyButton('studyMore',more?'延伸研讀':'研讀提要',l.title)+studyPanel('studyMore',overview+more)+'</div>':'')
}
function practice(mode,part){
  db.mode[t]=mode
  location.hash=t+'/'+n+'/'+part
}
function chapterRow(v,i){
 const key=t+'-'+i,state=statusOf(key)
 const badge='<small class="state" data-state="'+state+'">'+state+'</small>'
 if(!hasParts(key))return '<a class="row" href="#'+t+'/'+i+'"><b>'+(i+1)+'</b>'+v.title+badge+'</a>'
 const ids=chapterParts(key),name=[['創作與保護','公開資料的使用','創作歸屬與授權','引用與圖片使用','活動錄影與傳播','保護期間','重新錄歌的授權'],['辨認營業秘密','經濟價值與保密措施','研發成果的歸屬','授權與處分','取得與使用資料','外洩後的處理','離職後的限制','訴訟中的保密'],,,['簽約前的準備','看懂保密條款','審約與履約管理']][t][i]
 return '<details class="chapter-list"><summary class="row"><b>'+(i+1)+'</b><span>'+name+' ▾<br><small>已讀 '+ids.filter(partRead).length+' / '+ids.length+' 篇　已測驗 '+ids.filter(id=>prefs.records[id]?.finished).length+' 篇</small></span>'+badge+'</summary><nav class="series">'+ids.map((id,j)=>'<a href="#'+subPath(id)+'">'+(i+1)+'-'+(j+1)+'　'+esc(unitData[id].title)+'<br><small>'+partLabel(id)+'</small></a>').join('')+'<a href="#'+t+'/'+i+'/quiz">整課複習'+(db.done[key]?' ✓ 已完成':'')+'</a></nav></details>'
}
function topic(){return '<a href="#">首頁</a> ／ '+titles[t]+'<div class="chapter"><div class="heading"><div><h1>'+titles[t]+'</h1>'+(d?qs[t]:'課程籌備中')+'</div>'+art[t]+'</div>'+(d?progressSummary(t):'')+'</div>'+(d?d.plain.map(chapterRow).join('')+'<p class="guide">每篇讀完後請標為已讀，並完成本篇測驗。全課每篇都完成後，才會顯示「已完成」。整課複習可自由選做。</p>':'<div class="box"><h2>'+qs[t]+'</h2><p>'+(t===2?'從發明、新型與設計的差別開始，練習安排產品發表與申請的時程。':'從品牌名稱、圖樣和商品類別開始，練習查找相近的商標。')+'</p>'+go('回到所有課程','')+'</div>')}
function rich(s){
 let result='',offset=0
 const items=terms.filter(a=>a.i===t&&s.includes(a.term)).sort((a,b)=>b.term.length-a.term.length)
 while(items.length){
 let at=s.length,item
 for(const a of items){const pos=s.indexOf(a.term,offset);if(pos>=0&&pos<at){item=a;at=pos}}
 if(!item)break
 items.splice(items.indexOf(item),1)
 if(!stage&&typeof seenV!=='undefined'){if(seenV.has(item.term))continue;seenV.add(item.term)}
 result+=esc(s.slice(offset,at))+'<span role="button" tabindex="0" class="term" title="'+esc(item.text).replaceAll('"','&quot;')+'" onclick="if(!String(getSelection()))word('+terms.indexOf(item)+')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();this.click()}">'+esc(item.term)+'</span>'
 offset=at+item.term.length
 }
 return result+esc(s.slice(offset))
}
function passageIdentity(id){
  if(/^deep(?:conceptTitle|summary|[rde]\d)/.test(id))return {key:[t,n,'pro',''].join('-'),id:id.slice(4),m:'pro'}
  return {key,id,m}
}
function para(s,id,heading){if(!s)return '';passages[id]=s;let j=0,out=''
const identity=passageIdentity(id);for(let a of db.marks.filter(a=>a.key===identity.key&&a.id===identity.id&&a.original===s).sort((a,b)=>a.start-b.start)){out+=rich(s.slice(j,a.start))+'<mark id="m'+a.uid+'" onclick="edit('+a.uid+')">'+esc(a.text)+'</mark>';j=a.end}
if(heading)return '<'+heading+' data-id="'+id+'">'+out+rich(s.slice(j))+'</'+heading+'>'
return '<div class="line"><p data-id="'+id+'">'+out+rich(s.slice(j))+'</p>'+btn('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><title>整段加筆記</title><path d="M14 4H4v16h16V10M9 15l1-4L19 2l3 3-9 9z"/></svg>',"whole('"+id+"')",'pen')+'</div>'}
function box(s){return '<section class="box">'+s+'</section>'}
function quizPrompt(q,i){
  const id='q'+i
  if(!q.previousPrompt)return para(q.prompt,id)
  const old=db.marks.some(a=>a.key===key&&a.id===id&&a.original===q.previousPrompt)
  const legacy=old?'<details open><summary>原題與我的標記</summary>'+para(q.previousPrompt,id)+'</details>':''
  return para(q.prompt,id+'v3')+legacy
}
function previousNotes(html){
 if(!l||stage==='case')return html
 const old=db.marks.filter(a=>a.path===location.hash&&(!stage||a.m===m)&&!html.includes('id="m'+a.uid+'"'))
 if(!old.length)return html
 return html+'<details class="box"><summary>舊版原文與我的標記（'+old.length+'）</summary>'+old.map(a=>'<p>'+esc(a.original.slice(0,a.start))+'<mark id="m'+a.uid+'" onclick="edit('+a.uid+')">'+esc(a.text)+'</mark>'+esc(a.original.slice(a.end))+'</p>').join('')+'</details>'
}
function reviewQuestion(q,i){
 const selected=answers[i]
 const chosen=q.options.find(o=>o.id===selected)
 const right=q.options.find(o=>o.id===q.answer)
 const choices=q.options.map(o=>btn(o.id+'．'+esc(o.text),"choose("+i+",'"+o.id+"')",'answer '+(chosen?(o===right?'correct':o===chosen?'wrong':'') :''))).join('')
 let feedback=''
 if(chosen){
 const order=chosen===right?[right]:[chosen,right]
 const reason=o=>'<h4>'+(o===right?'正確選項':o===chosen?'你的選擇':'其他選項')+' '+o.id+'　'+esc(o.text)+'</h4>'+para(o.why,'reasonV3'+i+o.id)
 feedback='<div class="exam-review" tabindex="-1" id="reviewQ'+i+'"><h3>'+(chosen===right?'答對了，關鍵在這裡':'你選了 '+chosen.id+'，比較一下 '+right.id+' 的理由')+'</h3>'+order.map(reason).join('')+
 '<details><summary>其他選項為什麼不適用？</summary>'+q.options.filter(o=>!order.includes(o)).map(reason).join('')+'</details>'+
 '<small>'+link(q.url||law(t),q.law)+'</small></div>'
 }
 return box('<b>第 '+(i+1)+' 題</b>'+quizPrompt(q,i)+choices+feedback)
}

function lesson(){
 if(!stage&&typeof unitData!=='undefined'&&unitData[l.id])return readerView()
 let base=t+'/'+n,pro=l.exercise,quiz=l.quiz||d.plain[n].quiz
let html='<div class="reading"><a href="#">首頁</a> ／ <a href="#'+t+'">'+titles[t]+'</a> ／ 第 '+(n+1)+' 課'+(stage&&m==='pro'?' ／ 進階練習':'')+'<h1 class="lesson-title">'+l.title+'</h1>'
if(!stage){
  html+=integratedLesson()+'<div class="flex">'+go('看案例',base+'/case')+
    btn('進階案例',"practice('pro','case')")+(d.pro[n].quiz?btn('進階測驗',"practice('pro','quiz')"):'')+'</div>'
}
else if(stage==='case'){html+=box(para(l.caseHeading||l.question||l.title,'caseTitle','h2')+para(pro?.facts||l.scenario,'facts')+para(l.caseTask||'你會怎麼處理這個情況？請說明理由。','task')+'<label>你的判斷<textarea placeholder="先寫你的決定，再說明理由…" oninput="db.draft[key]=this.value;save()">'+esc(db.draft[key])+'</textarea></label>'+btn('查看參考意見',"location.hash+='/show'",'on')+'<div id="review"></div>')+go('回到觀念',base)}
else if(stage==='extra'){let x=d.extra[n];html+=box('<h2>'+x.title+'</h2>'+x.teaching.map((v,i)=>para(v,'x'+i)).join('')+link(x.url,x.law))+go('回到本課',base)}
else{html+=(hasParts(t+'-'+n)?'<h2>整課複習</h2>':'<h2>課後測驗</h2>')+quiz.map(reviewQuestion).join('')+'<div class="flex">'+go('複習觀念',base)+(Object.keys(answers).length===quiz.length?btn(hasParts(t+'-'+n)?'完成整課複習':'完成本課','finish()','on')+btn('重新測驗','answers={};render()'):'請完成所有題目')+'</div>'}
return html+'<div class="flex read-actions"><span id="read-control">'+(hasParts(t+'-'+n)?go('回到本課第一篇',base):readControl())+'</span>'+go('回課程目錄',t)+'</div>'+(readingError?'<p role="alert">無法儲存閱讀進度</p>':'')+'<footer>'+link(law(t),titles[t]+'法全文')+'　教材供學習使用，現行條文以全國法規資料庫為準。</footer></div>'}
function choose(i,v){if(String(getSelection()))return;answers[i]=v;render(true);const panel=$('#reviewQ'+i);panel?.focus?.({preventScroll:true});if(panel?.getBoundingClientRect?.().top>window.innerHeight*.72)panel.scrollIntoView({block:'start'})}
function finish(){
 const id=t+'-'+n
 db.done[id]=true;save()
 if(hasParts(id)){
   const ids=chapterParts(id),next=ids.find(k=>!partRead(k))||ids.find(k=>!prefs.records[k]?.finished)
   popup('<h2>已完成第 '+(n+1)+' 課複習</h2><p>已讀 '+ids.filter(partRead).length+' / '+ids.length+' 篇。各篇測驗分開記錄。</p><div class="flex">'+(next?go('繼續學習　'+esc(unitData[next].title),subPath(next)):n+1<d.plain.length?go('下一課',t+'/'+(n+1)):'')+go('回課程目錄',t)+'</div>')
   return
 }
 $('#read-control').innerHTML=readControl();popup('<h2>完成第 '+(n+1)+' 課</h2><div class="flex">'+go('回課程目錄',t)+(n+1<d.plain.length?go('下一課',t+'/'+(n+1)):'')+(!t?go('延伸閱讀',t+'/'+n+'/extra'):'')+'</div>')}
function render(keep=false){
const expanded=keep&&!stage&&main.querySelectorAll?Array.from(main.querySelectorAll('.study-toggle[aria-expanded=true]'),b=>b.getAttribute('aria-controls')):[]
dlg.close();$('#bar').hidden=true;passages={};let parts=location.hash.slice(1).split('?')[0].split('/');t=parseInt(parts[0]);n=parseInt(parts[1]);stage=parts[2];d=courses[t];m=stage?db.mode[t]:'plain';l=d?.[m]?.[n];if(l)recordVisit();let next=[t,n,m,stage].join('-');if(key!==next)answers={};key=next;main.style.setProperty('--tone',colors[t]);main.innerHTML=l?previousNotes(lesson()):titles[t]?topic():home()
for(const id of expanded){const button=main.querySelector('[aria-controls="'+id+'"]');if(button)toggleStudy(button)}
if(!stage&&l&&typeof requestAnimationFrame==='function')requestAnimationFrame(readerScroll)
if(l&&stage==='case'&&parts[3]){let e=l.exercise;$('#review').previousElementSibling.hidden=true;$('#review').innerHTML='<h2>參考意見</h2>'+(e?para(e.analysis,'analysis')+para('換個條件想想','variationTitle','h3')+para(e.variation,'variation'):l.steps.map((a,i)=>para(a.heading,'stepTitle'+i,'h3')+para(a.text,'step'+i)).join('')+para(l.action,'action'))+'<div class="flex">'+go('整課複習',t+'/'+n+'/quiz')+(!t?go('延伸閱讀',t+'/'+n+'/extra'):'')+'</div>';if(!keep)$('#review').scrollIntoView()}else if(!keep)scrollTo(0,0)}
function enterCourse(){
  const [topicId,lessonId,part]=location.hash.slice(1).split('/')
  if(courses[topicId]){
    const prior=reading[topicId+'-'+lessonId]
    if(!part)db.mode[topicId]='plain'
    else if(+topicId!==t||+lessonId!==n){
      db.mode[topicId]=prior?.step===location.hash.slice(4)?prior.mode:'plain'
    }
  }
  render()
}
onhashchange=enterCourse;onscroll=()=>{$('#topper').hidden=scrollY<450};apply();enterCourse()
