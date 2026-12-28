const $=s=>document.querySelector(s),main=$('main'),dlg=$('dialog'),titles=['著作權','營業秘密','專利','商標'],colors=['#baddff','#b8edda','#ffe59b','#ded2ff'],en=['COPYRIGHT','TRADE SECRET','PATENT','TRADEMARK'],qs=['網路找到的照片，<br>可以放進簡報嗎？','還沒完成的企劃，<br>可以寄回家繼續做嗎？','新產品準備參展，<br>該先公開還是先申請？','新品牌取好名字，<br>怎麼查有沒有人用過？']
let db=JSON.parse(localStorage.getItem('zhicai1')||'null')||{mode:['plain','plain'],done:{},marks:[],draft:{},font:0},t,n,m,d,l,key,sel,passages,stage,answers={}
const save=()=>localStorage.setItem('zhicai1',JSON.stringify(db)),esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'),link=(u,s)=>'<a class="link" target="_blank" rel="noopener" href="'+u+'">'+esc(s)+'</a>',btn=(s,fn,c='')=>'<button class="'+c+'" onclick="'+fn+'">'+s+'</button>',go=(s,h)=>'<a class="btn" href="#'+h+'">'+s+'</a>',law=i=>'https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode='+['J0070017','J0080028'][i],terms=courses.flatMap((x,i)=>x.terms.map(a=>({...a,i})))
function apply(){document.body.style.setProperty('--delta',[-2,0,4][db.font+1]+'px')}
function popup(s){dlg.innerHTML=s;if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function size(){popup('<h2>閱讀字級</h2><div class="flex">'+['A－','A','A＋'].map((s,i)=>btn(s,'db.font='+(i-1)+';save();apply();dlg.close()',db.font===i-1?'on':'')).join('')+'</div>')}

const readingKey='zhicai-reading-v1'
const lessonIds=courses.flatMap((course,i)=>course.plain.map((_,j)=>i+'-'+j))
function cleanReading(raw){
  const out={}
  for(const id of lessonIds){
    const item=raw?.[id]
    if(!Number.isSafeInteger(item?.at)||item.at<=0||item.at>8640000000000000)continue
    const steps=['','/case','/case/show','/quiz']
    if(id.startsWith('0-'))steps.push('/extra')
    out[id]={at:item.at,read:item.read===true,step:steps.includes(item.step)?item.step:''}
  }
  return out
}
function loadReading(){
  try{return cleanReading(JSON.parse(localStorage.getItem(readingKey)))}catch{return {}}
}
let reading=loadReading(),readingError=false
function recordVisit(){
  const id=t+'-'+n
  const step=location.hash.slice(4)
  reading[id]={at:Date.now(),read:!!reading[id]?.read,step}
  reading=cleanReading(reading)
  try{localStorage.setItem(readingKey,JSON.stringify(reading));readingError=false}
  catch{readingError=true}
}
function statusOf(id){
  if(db.done[id])return '已完成'
  if(reading[id]?.read)return '已讀'
  return reading[id]||db.marks.some(a=>a.t+'-'+a.n===id)||Object.keys(db.draft).some(k=>k.startsWith(id+'-')&&db.draft[k])?'閱讀中':'未開始'
}
function latestReading(ids){
  return ids.filter(id=>reading[id]&&statusOf(id)==='閱讀中').sort((a,b)=>reading[b].at-reading[a].at)[0]
}
function lessonStrip(ids){
  const labels=ids.map(statusOf)
  return '<span class="strip" role="img" aria-label="'+labels.map((v,j)=>'第'+(j+1)+'課'+v).join('，')+'">'+labels.map(v=>'<i data-state="'+v+'"></i>').join('')+'</span>'
}
function progressSummary(topicId){
  const ids=lessonIds.filter(id=>topicId===undefined||id.startsWith(topicId+'-'))
  const read=ids.filter(id=>db.done[id]||reading[id]?.read).length
  const active=ids.filter(id=>statusOf(id)==='閱讀中').length
  const last=latestReading(ids)
  let resume=''
  if(last){
    const [i,j]=last.split('-').map(Number), item=reading[last]
    const step={'':'課文','/case':'案例','/case/show':'案例解析','/quiz':'測驗','/extra':'延伸閱讀'}[item.step]
    resume='<a class="resume" href="#'+i+'/'+j+item.step+'"><span><small>'+new Date(item.at).toLocaleDateString('zh-TW')+' · 第 '+(j+1)+' 課 · '+step+'</small><br><strong>'+esc(courses[i].plain[j].title)+'</strong></span><span class="btn">繼續閱讀 →</span></a>'
  }
  return '<section class="progress" aria-label="學習進度"><div class="tally"><strong>已讀 '+read+' / '+ids.length+' 課</strong>'+lessonStrip(ids)+'<small>閱讀中 '+active+'　未開始 '+(ids.length-read-active)+'</small></div>'+resume+'</section>'
}
function readControl(){
  if(db.done[t+'-'+n])return '<strong>✓ 已完成本課測驗</strong>'
  const read=reading[t+'-'+n].read
  return '<button id="read-toggle" aria-pressed="'+read+'" onclick="toggleRead()">'+(read?'✓ 已讀 · 取消已讀':'標為已讀')+'</button>'
}
function toggleRead(){
  const item=reading[t+'-'+n]
  item.read=!item.read
  recordVisit()
  document.querySelector('#read-control').innerHTML=readControl()
  document.querySelector('#read-toggle').focus()
  if(readingError)alert('瀏覽器無法儲存進度，重新整理後可能遺失。')
}
function home(){return '<h1>今天想了解哪一種智財？</h1><p class="sub">從工作中遇到的問題，找到適合你的課。共 4 個專區、15 堂課。</p><div class="grid">'+titles.map(homeTile).join('')+'</div>'}
function homeTile(title,i){
  const course=courses[i]
  const ids=lessonIds.filter(id=>id.startsWith(i+'-'))
  const read=ids.filter(id=>db.done[id]||reading[id]?.read).length
  const last=latestReading(ids)
  let detail=course?(i?'入門 8 課':'基礎 6 課 · 進階 1 課'):'課程籌備中'
  if(read)detail='已讀 '+read+' / '+ids.length+' 課'
  let target='#'+i, action=course?(read?'查看課程':'開始學習'):'看看預告'
  if(last){
    const number=Number(last.split('-')[1])
    target+='/'+number+reading[last].step
    action='續讀第 '+(number+1)+' 課'
    if(!read)detail='共 '+ids.length+' 課'
  }
  return '<article class="tile '+(course?'live':'')+'" style="--tone:'+colors[i]+'">'+
    '<a class="face" href="#'+i+'"><div><span class="en">0'+(i+1)+'　'+en[i]+'</span><h2>'+title+'</h2><strong>'+qs[i]+'</strong></div>'+art[i]+'</a>'+
    '<div class="foot"><span>'+detail+(read||last?lessonStrip(ids):'')+'</span><a class="btn" href="'+target+'" aria-label="'+title+'，'+action+'">'+action+'</a></div></article>'
}
function modes(){return '<div class="flex">'+['plain','pro'].map((v,i)=>btn(i?'專業研讀'+(t?'（預覽）':''):'白話入門',"db.mode[t]='"+v+"';save();render()",m===v?'on':'')).join('')+'</div>'}
function topic(){return '<a href="#">首頁</a> ／ '+titles[t]+'<div class="chapter"><div class="heading"><div><h1>'+titles[t]+'</h1>'+(d?qs[t]:'課程籌備中')+'</div>'+art[t]+'</div>'+(d?progressSummary(t):'')+'</div>'+(d?modes()+d[m].map((v,i)=>'<a class="row" href="#'+t+'/'+i+'"><b>'+String(i+1).padStart(2,'0')+'</b>'+v.title+'<small class="state" data-state="'+statusOf(t+'-'+i)+'">'+statusOf(t+'-'+i)+'</small></a>').join('')+'<p class="guide">讀完課文後，可在頁尾標為已讀。完成測驗後會顯示「已完成」。</p>':'<div class="box"><h2>'+qs[t]+'</h2><p>'+(t===2?'從發明、新型與設計的差別開始，練習安排產品發表與申請的時程。':'從品牌名稱、圖樣和商品類別開始，練習查找相近的商標。')+'</p>'+go('回到所有課程','')+'</div>')}
function rich(s){let items=terms.filter(a=>a.i===t&&s.includes(a.term)).sort((a,b)=>b.term.length-a.term.length);if(!items.length)return esc(s)
let a=items[0],j=s.indexOf(a.term);return esc(s.slice(0,j))+'<span role="button" tabindex="0" class="term" onclick="if(!String(getSelection()))word('+terms.indexOf(a)+')" onkeydown="if(event.key===\'Enter\')this.click()">'+a.term+'</span>'+esc(s.slice(j+a.term.length))}
function para(s,id,heading){if(!s)return '';passages[id]=s;let j=0,out=''
for(let a of db.marks.filter(a=>a.key===key&&a.id===id&&a.original===s).sort((a,b)=>a.start-b.start)){out+=rich(s.slice(j,a.start))+'<mark id="m'+a.uid+'" onclick="edit('+a.uid+')">'+esc(a.text)+'</mark>';j=a.end}
if(heading)return '<'+heading+' data-id="'+id+'">'+out+rich(s.slice(j))+'</'+heading+'>'
return '<div class="line"><p data-id="'+id+'">'+out+rich(s.slice(j))+'</p>'+btn('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><title>整段加筆記</title><path d="M14 4H4v16h16V10M9 15l1-4L19 2l3 3-9 9z"/></svg>',"whole('"+id+"')",'pen')+'</div>'}
function box(s){return '<section class="box">'+s+'</section>'}
function quizPrompt(q,i){
  const id='q'+i
  if(!q.previousPrompt)return para(q.prompt,id)
  const old=db.marks.some(a=>a.key===key&&a.id===id&&a.original===q.previousPrompt)
  const legacy=old?'<details open><summary>原題與我的標記</summary>'+para(q.previousPrompt,id)+'</details>':''
  return para(q.prompt,id+'v2')+legacy
}
function lesson(){let base=t+'/'+n,pro=l.exercise,quiz=l.quiz||d.plain[n].quiz
let html='<div class="reading"><a href="#">首頁</a> ／ <a href="#'+t+'">'+titles[t]+'</a> ／ 第 '+(n+1)+' 課<div style="margin:20px 0">'+modes()+'</div><h1>'+l.title+'</h1>'
if(!stage){html+=para(l.summary,'summary')+(l.sections||l.concepts).map((a,i)=>box(para(a.title||a.heading,'conceptTitle'+i,'h2')+para(a.rule||a.meaning,'r'+i)+para(a.interpretation||a.detail,'d'+i)+(a.evidence?'<b>實務檢查</b>'+para(a.evidence,'e'+i):'')+'<small>'+link(a.articleUrl||a.url||law(t),a.articles||a.law)+(a.reference?' · '+link(a.reference.url,a.reference.title):'')+'</small>')).join('')+go('看案例',base+'/case')}
else if(stage==='case'){html+=box(para(l.caseHeading||l.question||l.title,'caseTitle','h2')+para(pro?.facts||l.scenario,'facts')+para(l.caseTask||'你會怎麼處理這個情況？請說明理由。','task')+'<label>你的判斷<textarea placeholder="先寫你的決定，再說明理由…" oninput="db.draft[key]=this.value;save()">'+esc(db.draft[key])+'</textarea></label>'+btn('查看參考意見',"location.hash+='/show'",'on')+'<div id="review"></div>')+go('回到觀念',base)}
else if(stage==='extra'){let x=d.extra[n];html+=box('<h2>'+x.title+'</h2>'+x.teaching.map((v,i)=>para(v,'x'+i)).join('')+link(x.url,x.law))+go('回到本課',base)}
else{html+='<h2>課後測驗</h2>'+quiz.map((q,i)=>box('<b>第 '+(i+1)+' 題</b>'+quizPrompt(q,i)+q.options.map(o=>btn(o.id+'．'+o.text,"choose("+i+",'"+o.id+"')",'answer '+(answers[i]?(o.id===q.answer?'correct':o.id===answers[i]?'wrong':'') :''))).join('')+(answers[i]?'<b>'+(answers[i]===q.answer?'答對了！':'再想想，正解是 '+q.answer)+'</b>'+q.options.map(o=>para(o.id+'．'+o.why,'why'+i+o.id)).join(''):''))).join('')+'<div class="flex">'+go('複習觀念',base)+(Object.keys(answers).length===quiz.length?btn('完成本課','finish()','on')+btn('重新測驗','answers={};render()'):'請完成所有題目')+'</div>'}
return html+'<div class="flex read-actions"><span id="read-control">'+readControl()+'</span>'+go('回課程目錄',t)+'</div>'+(readingError?'<p role="alert">無法儲存閱讀進度</p>':'')+'<footer>'+link(law(t),titles[t]+'法全文')+'　教材供學習使用，現行條文以全國法規資料庫為準。</footer></div>'}
function choose(i,v){if(String(getSelection()))return;answers[i]=v;render(true)}
function finish(){db.done[t+'-'+n]=true;save();$('#read-control').innerHTML=readControl();popup('<h2>完成第 '+(n+1)+' 課</h2><div class="flex">'+go('回課程目錄',t)+(n+1<d.plain.length?go('下一課',t+'/'+(n+1)):'')+(!t?go('延伸閱讀',t+'/'+n+'/extra'):'')+'</div>')}
function render(keep=false){dlg.close();$('#bar').hidden=true;passages={};let parts=location.hash.slice(1).split('/');t=parseInt(parts[0]);n=parseInt(parts[1]);stage=parts[2];d=courses[t];m=db.mode[t];l=d?.[m]?.[n];if(l)recordVisit();let next=[t,n,m,stage].join('-');if(key!==next)answers={};key=next;main.style.setProperty('--tone',colors[t]);main.innerHTML=l?lesson():titles[t]?topic():home()
if(l&&stage==='case'&&parts[3]){let e=l.exercise;$('#review').previousElementSibling.hidden=true;$('#review').innerHTML='<h2>參考意見</h2>'+(e?para(e.analysis,'analysis')+para('換個條件想想','variationTitle','h3')+para(e.variation,'variation'):l.steps.map((a,i)=>para(a.heading,'stepTitle'+i,'h3')+para(a.text,'step'+i)).join('')+para(l.action,'action'))+'<div class="flex">'+go('開始測驗',t+'/'+n+'/quiz')+(!t?go('延伸閱讀',t+'/'+n+'/extra'):'')+'</div>';if(!keep)$('#review').scrollIntoView()}else if(!keep)scrollTo(0,0)}
function enterCourse(){
  const [topicId,lessonId]=location.hash.slice(1).split('/').map(Number)
  // 目錄手選的模式帶入該課，同課案例和測驗沿用；筆記跳轉直接由 jump 還原。
  if(courses[topicId] && location.hash.slice(1) &&
     (topicId!==t || lessonId===undefined || (Number.isInteger(n) && lessonId!==n))){
    db.mode[topicId]='plain'
  }
  render()
}
onhashchange=enterCourse;onscroll=()=>{$('#topper').hidden=scrollY<450};apply();enterCourse()
