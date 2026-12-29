const seenV=new Set()
// 讀者狀態與教材草稿分開，舊標記仍使用 app.js 的段落定位。
const readerKey='ip-reader-v2', modesText=['快速了解','完整學習','深入研讀']
const sectionsV2=[
 ['一分鐘認識',0],['生活情境',0],['如何判斷',1],['正反比較',0],['常見迷思',1],['實務操作',1],
 ['自我檢查',1],['隨堂練習',1],['本篇重點',0],['進階學習',2],['法律依據與延伸閱讀',2]]
const startPrefs=()=>({mode:1,dark:false,focus:false,leading:1.85,records:{}})
function readerLoad(){try{return cleanReaderV(JSON.parse(localStorage.getItem(readerKey)))}catch{return startPrefs()}}
let prefs=readerLoad(),unit,rec,visible=[],currentPart=0,readerPath='',readingTimer,editing=false,draft,preview=false
function rememberReader(){try{localStorage.setItem(readerKey,JSON.stringify(prefs))}catch{if(!document.querySelector('#storage-warning'))alert('瀏覽器無法保存進度，請先匯出學習資料。')}}
function appearance(){
 const root=document.documentElement
 if(!root)return
 root.classList.toggle('night',!!prefs.dark)
 root.classList.toggle('quiet',!!prefs.focus)
 root.style.setProperty('--leading',prefs.leading)
}
function changePref(k,v){
 if(k==='reset'){prefs={...startPrefs(),records:prefs.records};db.font=0}
 else if(k==='font')db.font=v
 else prefs[k]=v
 save();apply();appearance();rememberReader();readerPrefs()
}
function readerPrefs(){
 const opt=(s,k,v,active)=>btn(s,"changePref('"+k+"',"+v+")",active?'on':'')
 popup('<h2>閱讀設定</h2><h3>閱讀字級</h3><div class="flex">'+['小','標準','大'].map((s,i)=>opt(s,'font',i-1,db.font===i-1)).join('')+'</div><h3>行距</h3><div class="flex">'+[1.75,1.85,2.1].map((v,i)=>opt(['緊湊','舒適','寬鬆'][i],'leading',v,prefs.leading===v)).join('')+'</div><h3>外觀</h3><div class="flex">'+opt('亮色','dark',false,!prefs.dark)+opt('深色','dark',true,prefs.dark)+opt('專注閱讀','focus',!prefs.focus,prefs.focus)+'</div><p>專注閱讀會隱藏兩側導覽，可用浮動目錄跳轉。</p><div class="flex">'+opt('還原預設','reset',0,false)+btn('完成','dlg.close()','on')+'</div>')
}
const textLine=(v,id)=>para(String(v), 'u'+(subV()?activeId():'')+id)
const listV=(arr,number=false)=>{const tag=number?'ol':'ul';return '<'+tag+'>'+arr.map(x=>'<li>'+rich(String(x))+'</li>').join('')+'</'+tag+'>'}
const fold=(title,html)=>'<details><summary>'+esc(title)+'</summary>'+html+'</details>'
const actionV=(label,fn,on=false)=>'<button type="button" onclick="'+fn+'" aria-pressed="'+on+'" class="'+(on?'on':'')+'">'+esc(label)+'</button>'
const isQuote=()=>activeId()==='C04'
function lawTitle(k){const a=Object.hasOwn(statutes,k)?statutes[k]:null;return a?a.name+'第 '+String(a.num).split('-')[0]+' 條'+(String(a.num).includes('-')?'之'+String(a.num).split('-')[1]:''):k}
function legalContent(){
 return unit.refs.map(([k,name,why])=>{
 const a=Object.hasOwn(statutes,k)?statutes[k]:null
 return fold(lawTitle(k)+' · '+name,'<p>'+rich(why)+'</p>'+(a?'<small>臺灣法規原文 · 修正於 '+esc(a.revised)+' · 條文資料擷取 2026-12-28</small><p class="sourceText">'+esc(a.text)+'</p>'+link(a.url,'全國法規資料庫 ↗'):'待查核'))
 }).join('')+officialLinks(activeId())+(!t?go('延伸閱讀',t+'/'+n+'/extra'):'')+'<p class="muted">法規可能修正，使用前請再核對生效狀態。除特別標明的裁判外，教學情境均為虛構。</p>'
}
function parts(root){return Object.keys(unitData).filter(k=>k===root||k.slice(0,-1)===root).sort()}
function chapterParts(key){
 const [i,j]=key.split('-')
 return parts(courses[i].plain[j].id)
}
function activeId(){return parts(l.id)[Number(location.hash.split('?lesson=')[1]||1)-1]||l.id}
function subPath(id){
 const i=id.startsWith('NDA')?4:+id.startsWith('TS'),j=Number(id.match(/\d+/)[0])-1
 const index=parts(courses[i].plain[j].id).indexOf(id)
 return i+'/'+j+(index>0?'?lesson='+(index+1):'')
}
const subV=()=>activeId()!==l.id
function partLabel(id){return (partRead(id)?'✓ 已讀':'未讀')+' · '+(prefs.records[id]?.finished?'已測驗':'待測驗')}
function seriesNav(){
 const ids=parts(l.id)
 return '<nav class="series" aria-label="本課篇目"><strong>第 '+(n+1)+' 課 · 已讀 '+ids.filter(partRead).length+' / '+ids.length+' 篇</strong>'+ids.map((id,i)=>'<a href="#'+subPath(id)+'" '+(id===activeId()?'aria-current="page"':'')+'>'+(n+1)+'-'+(i+1)+'　'+esc(unitData[id].title)+'<br><small>'+partLabel(id)+'</small></a>').join('')+'</nav>'
}
function adjacentV(delta){
 const list=d.plain.flatMap(x=>parts(x.id)),id=list[list.indexOf(activeId())+delta]
 if(!id)return ''
 const path=subPath(id),num=Number(path[2])+1
 return go((delta>0?'下一篇 ':'← 上一篇 ')+num+'-'+(path.split('=')[1]||1)+'　'+esc(unitData[id].title),path)
}
function startQuizV(){if(prefs.mode===0)modeV(1);goPart(7,true);$('#part7')?.focus({preventScroll:true})}
function subRead(){rec.done=!rec.done;rememberReader();render(true)}
function compareV(){
 const chosen=rec.choice
 const cards=unit.compare.map(([,name,act],i)=>'<article><h3>'+('AB'[i])+' · '+esc(name)+'</h3>'+(isQuote()?seaSlide(i):'')+'<p>'+esc(act)+'</p></article>').join('')
 return '<div class="duo explore">'+cards+'</div><fieldset class="guess"><legend>'+esc(unit.ask||'你會選擇哪一種做法？')+'</legend>'+unit.compare.map((x,i)=>actionV('AB'[i]+' · '+esc(x[1]),'pickV('+i+')',chosen===i)).join('')+'</fieldset><div id="resultV" tabindex="-1" aria-live="polite">'+(chosen!=null?explainV():'')+'</div>'
}
function explainV(){
 const i=rec.choice
 return '<p class="verdict">'+(isQuote()?(i===1?'你選了 B。':'你選了 A。兩頁雖然都有署名，')+'B 頁更有理由主張引用。學生可以用畫面核對小林的觀察。':'你選了 '+('AB'[i])+'。'+esc(unit.compare[i][3]))+'</p>'+
 (isQuote()?'<button id="sea-toggle" aria-pressed="false" onclick="togglePhoto(this)">試著拿掉照片</button><p id="sea-note" role="status"></p>':'')+
 '<h3>'+esc(unit.why||'為什麼這兩種情況不同？')+'</h3>'+textLine(unit.change,'contrast')+
 unit.compare.map((x,j)=>textLine('AB'[j]+'　'+(!isQuote()&&i===j?'':x[3])+x[4],'compare'+j)).join('')
}
function pickV(i){
 rec.choice=i;rememberReader()
 $('#body3').classList.remove('noSea')
 $('#resultV').innerHTML=explainV()
 $('#body3').querySelectorAll('.guess button').forEach((el,k)=>el.setAttribute('aria-pressed',String(i===k)))
 $('#resultV').focus({preventScroll:true})
 $('#resultV').scrollIntoView({block:'nearest'})
}
function lessonLinksV(){
 const series=parts(l.id)
 const map={C04:[1,2],C04b:[0,3],C04c:[0,4],C04d:[1,4],C04e:[2,3]}
 const items=map[activeId()]
 if(!items)return ''
 return '<p class="readNext">延伸問題　'+items.map(i=>'<a href="#'+subPath(series[i])+'">'+esc(unitData[series[i]].title)+'</a>').join('　')+'</p>'
}
function decisionV(){
 return unit.criteria.map(([q,why],i)=>'<div class="criterion">'+(q?'<h3>'+esc(q)+'</h3>':'')+textLine(why,'judgement'+i)+'</div>').join('')+diagramV()+lessonLinksV()
}
function practicalV(){
 return unit.actions.map((v,i)=>textLine(v,'step'+i)).join('')+
 '<small>以下是虛構範例，請依實際情況修改。</small>'+
 unit.templates.map(([name,s],i)=>'<div class="template"><b>'+esc(name)+'</b><p>'+esc(s)+'</p>'+btn('複製範例','copyV('+i+',this)')+'</div>').join('')
}
function conceptV(){
 return textLine(unit.definition,'definition')+'<div class="keyV">'+textLine(unit.core,'core')+'</div>'+
 (unit.examples.length?'<h3>'+esc(unit.exampleTitle||'換一個情境想想')+'</h3>'+unit.examples.map((s,i)=>textLine(s,'example'+i)).join(''):'')
}
function ccTable(){
 return '<dl class="license">'+[['BY','可以分享與改作，也可用於商業活動。'],['BY-SA','可以商用，分享改作版時要採相同或相容的授權。'],['BY-ND','可以商用，但不能依此授權分享改作版。'],['BY-NC','限非商業用途，可以分享改作版。'],['BY-NC-SA','限非商業用途，分享改作版時要採相同或相容的授權。'],['BY-NC-ND','限非商業用途，不能依此授權分享改作版。']].map(([code,note])=>'<dt>'+link('https://creativecommons.org/licenses/'+code.toLowerCase()+'/4.0/',code)+'</dt><dd>'+note+'</dd>').join('')+'</dl><p>表列六種 4.0 授權都要依規定署名。點選代碼可讀完整條件。</p>'
}
async function copyV(i,b){
 const text=unit.templates[i][1]
 try{await navigator.clipboard.writeText(text);b.textContent='已複製'}catch{popup('<h2>請手動複製</h2><textarea readonly aria-label="範例">'+esc(text)+'</textarea>'+btn('關閉','dlg.close()'));$('dialog textarea').select()}
}
function checkV(){
 const done=unit.check.filter((_,i)=>rec.check.includes(i)).length,total=unit.check.length
 return '<p>完成一項就勾選一項。清單可以幫你找出遺漏的步驟，但無法代替個案判斷。</p>'+unit.check.map((s,i)=>'<label class="tick"><input type="checkbox" onchange="tickV('+i+',this.checked)" '+(rec.check.includes(i)?'checked':'')+'>'+esc(s)+'</label>').join('')+
 '<progress aria-label="自我檢查" max="'+total+'" value="'+done+'"></progress><p role="status">'+done+' / '+total+'　'+Math.round(done/total*100)+'%　'+(done===total?'已完成初步檢查':'尚待確認：'+esc(unit.check.find((_,i)=>!rec.check.includes(i))))+'</p>'+btn('重新檢查','tickV(-1)')
}
function tickV(i,on){rec.check=i<0?[]:rec.check.filter(x=>x!==i);if(on)rec.check.push(i);rememberReader();$('#body6').innerHTML=checkV();$('#body6').querySelectorAll('input')[Math.max(0,i)].focus({preventScroll:true})}
function quizV(){
 const i=rec.index||0,q=unit.quiz[i],a=rec.responses[i]
 return (rec.legacyQuiz?.finished||Object.keys(rec.legacyQuiz?.responses||{}).length?fold('第一版練習紀錄','<p>原有作答已保留。這次的練習使用新情境。</p>'+listV(Object.entries(rec.legacyQuiz.responses||{}).map(([k,v])=>'第 '+(Number(k)+1)+' 題 · '+String(v)))+esc(rec.legacyQuiz.finished||'')):'')+'<p>第 '+(i+1)+' / '+unit.quiz.length+' 題</p><strong>'+esc(q.prompt)+'</strong>'+q.options.map((o,j)=>'<button class="answer '+(!a?'':o.id===q.answer?'correct':o.id===a?'wrong':'')+'" onclick="respondV('+j+')" '+(a?'disabled':'')+'>'+esc(o.id+'．'+o.text)+'</button>').join('')+
 (a?'<div role="status" tabindex="-1" id="feedback"><b>'+(a===q.answer?'答對了':'再想想')+' · 正確答案 '+esc(q.answer)+'</b>'+listV(q.options.map(o=>o.id+'　'+o.why))+'</div><div class="flex">'+btn('回看判斷原則','goPart(2)')+btn('再試一次','respondV(-1)')+btn(i+1<unit.quiz.length?'下一題':'完成本篇測驗','respondV(-2)','on')+'</div>':'')+(rec.finished?'<p>已完成本篇測驗 · '+esc(rec.finished)+'</p>':'')
}
function respondV(j){
 const i=rec.index||0
 if(j===-1)delete rec.responses[i]
 else if(j===-2){
 if(i+1===unit.quiz.length){rec.finished=new Date().toLocaleDateString('zh-TW');rec.index=0;rememberReader();$('#body7').innerHTML=quizV();if(!preview){$('#body8').innerHTML=navV();const b=document.querySelector('.training button');if(b)b.textContent='回顧本篇測驗'}if(!preview)document.querySelectorAll('.series').forEach(el=>el.outerHTML=seriesNav());goPart(8);return}
 rec.index=i+1
 }else rec.responses[i]=unit.quiz[i].options[j].id
 rememberReader();$('#body7').innerHTML=quizV();($('#feedback')||$('#body7 .answer')).focus()
}
function navV(){
 const id=activeId()
 if(preview)return listV(unit.recap)
 return listV(unit.recap)+btn(rec.finished?'已完成本篇測驗 · 回顧':'前往本篇測驗','startQuizV()')+
 '<div class="flex">'+actionV(rec.favorite?'已收藏':'收藏主題','starV(this)',!!rec.favorite)+'<span id="read-control">'+(subV()?btn(rec.done?'已讀 · 改為未讀':'標為已讀','subRead()'):readControl())+'</span>'+btn('重新學習','restartV()')+'</div>'+
 '<div class="flex">'+adjacentV(-1)+go('回課程目錄',t)+adjacentV(1)+'</div>'+seriesNav()
}
function starV(b){rec.favorite=!rec.favorite;rememberReader();b.textContent=rec.favorite?'已收藏':'收藏主題';b.setAttribute('aria-pressed',rec.favorite);updateSide()}
function restartV(){if(!confirm("清除本篇的測驗作答與自我檢查？筆記與已讀狀態會保留。"))return;delete rec.choice;delete rec.finished;rec.index=0;rec.responses={};rec.check=[];rec.pos=1;rememberReader();render()}
function advancedV(){
 if(t===4)return unit.advanced.map(([q,r],i)=>fold(q,textLine(r,'extra'+i))).join('')+go('整課複習',t+'/'+n+'/quiz')
 return unit.advanced.map(([q,r],i)=>fold(q,textLine(r,'extra'+i))).join('')+
 (subV()?'':'<div class="flex">'+btn('進階案例',"practice('pro','case')")+(d.pro[n].quiz?btn('進階測驗',"practice('pro','quiz')"):'')+'</div>'+
 fold('整課補充資料與法條對照',integratedLesson()))
}
const blocksV=[
 conceptV,()=>textLine(unit.scene,'scene')+(unit.context?textLine(unit.context,'context')+'<div class="keyV">'+textLine(unit.clause,'clause')+'</div>':''),decisionV,compareV,
 ()=>unit.myths.map(([q,v,r,ref],i)=>fold(q,'<strong>'+esc(v)+'</strong>'+textLine(r,'myth'+i)+'<small>'+esc(lawTitle(ref))+'</small>')).join(''),
 practicalV,checkV,quizV,navV,advancedV,legalContent]
function baseUnit(){
 const value=JSON.parse(JSON.stringify(unitData[activeId()]))
 value.custom=[];value.hidden=[]
 return value
}
function partName(i){if(i===7&&unit.headings[7]!=='本篇測驗')return '本篇測驗 · '+unit.headings[7];return unit.headings?.[i]||sectionsV2[i]?.[0]||unit.custom[i-11].title}
function partLevel(i){return sectionsV2[i]?.[1]??unit.custom[i-11].level}
function sectionBlock(i){
 return '<section data-part="'+i+'" id="part'+i+'" tabindex="-1"><h2>'+esc(partName(i))+'</h2><div id="body'+i+'">'+(blocksV[i]?blocksV[i]():textLine(unit.custom[i-11].text,'custom'+i))+'</div></section>'
}
function bookNav(){
 return seriesNav()+'<b>'+titles[t]+'</b>'+d.plain.map((a,i)=>i===n?'':'<a '+(i===n?'aria-current="page"':'')+' href="#'+t+'/'+i+'"><small>'+String(i+1).padStart(2,'0')+'</small> '+esc(unitData[a.id]?.title||a.title)+'</a>').join('')+
 '<b>我的收藏</b>'+(Object.keys(unitData).filter(id=>/[a-z]$/.test(id)).filter(id=>prefs.records[id]?.favorite).map(id=>'<a href="#'+subPath(id)+'">'+esc(unitData[id].title)+'</a>').join('')+courses.flatMap((d,j)=>d.plain.map((a,i)=>prefs.records[a.id]?.favorite?'<a href="#'+j+'/'+i+'">'+esc(unitData[a.id]?.title||a.title)+'</a>':'')).join('')||'<small>在本篇重點可收藏課程</small>')
}
function updateSide(){if($('#chapters'))$('#chapters').innerHTML=bookNav()}
function tocV(){
 return visible.map((i,k)=>'<button data-jump="'+i+'" onclick="goPart('+i+')">'+esc(partName(i))+'</button>').join('')
}

function sheetV(){readerScroll();popup('<h2>本篇目錄</h2><p>目前閱讀 · '+esc(partName(currentPart))+'</p>'+'<div class="tocV">'+tocV()+'</div>'+fold('所有課程與收藏',bookNav())+btn('關閉','dlg.close()'));dlg.classList.add('sheet');dlg.addEventListener('close',()=>dlg.classList.remove('sheet'),{once:true})}
function goPart(i,immediate=false){
 if(dlg.open)dlg.close()
 const el=$('#part'+i)
 if(!el)return
 el.focus({preventScroll:true})
 el.scrollIntoView({behavior:immediate||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function modeV(next){
 readerScroll();const keep=currentPart
 const was=visible.slice();const expanded=was.map(i=>Array.from($("#part"+i).querySelectorAll("details"),el=>el.open))
 if(preview)previewMode=next;else{prefs.mode=next;rememberReader()}
 const top=scrollY<180
 render(true)
 for(const i of visible)if(was.includes(i))$("#part"+i).querySelectorAll("details").forEach((el,k)=>el.open=expanded[was.indexOf(i)][k])
 let pos=unit.order.indexOf(keep)
 while(pos>0&&!visible.includes(unit.order[pos]))pos--
 if(!top)goPart(visible.includes(unit.order[pos])?unit.order[pos]:visible[0],true)
 else $('#mode'+next)?.focus({preventScroll:true})
}
function readerScroll(){
 const book=$('#reader')
 if(!book||!book.getBoundingClientRect)return
 let active=visible[0]
 for(const i of visible)if($('#part'+i).getBoundingClientRect().top<innerHeight*.28)active=i
 const pct=Math.min(100,Math.round(100*scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)))
 if(pct===100)active=visible.at(-1)
 currentPart=active
 $('#read-meter').value=pct
 $('#position').textContent=partName(active)+' · '+pct+'%'
 for(const b of book.querySelectorAll('[data-jump]'))b.setAttribute('aria-current',String(+b.dataset.jump===active))
 if(scrollY>100&&!preview){
 if(rec.pos!==active){rec.pos=active;rememberReader()}
 }
}
function oldMarksV(){
 const old=db.marks.filter(a=>a.path===location.hash&&a.id.startsWith('u')&&a.original!==passages[a.id])
 return old.length?fold('先前版本與其他模式的標記（'+old.length+'）',old.map(a=>'<p>'+esc(a.original.slice(0,a.start))+'<mark id="m'+a.uid+'" onclick="edit('+a.uid+')">'+esc(a.text)+'</mark>'+esc(a.original.slice(a.end))+'</p>').join('')):''
}
function readerView(){
 const changed=readerPath!==activeId()
 if(changed){editing=preview=false;draft=null;readerPath=activeId()}
 rec=prefs.records[activeId()]??={check:[]}
 if(!rec.edition){
 rec.legacyQuiz={responses:rec.responses,index:rec.index,finished:rec.finished,check:rec.check}
 rec.responses={};rec.index=0;delete rec.finished;rec.edition=2
 rememberReader()
 }
 if(preview)rec=JSON.parse(JSON.stringify(rec))
 unit=preview?draft:baseUnit()
 if(!unit.quiz[rec.index])rec.index=0
 const displayMode=preview?previewMode:prefs.mode
 visible=unit.order.filter(i=>!unit.hidden.includes(i)&&partLevel(i)<=displayMode)
 seenV.clear();const body=visible.map(sectionBlock).join('')+oldMarksV()
 const chars=body.replace(/<details[\s\S]*?<\/details>/g,'').replace(/<[^>]*>/g,'').length
 const mins=displayMode===0?Math.max(1,Math.round(chars/540)):Math.max(3,Math.ceil(chars/420)+(displayMode===2?3:0))
 const point=rec.pos==null?null:unit.order.slice(0,unit.order.indexOf(rec.pos)+1).filter(i=>visible.includes(i)).at(-1)??visible[0]
 const resume=point!=null?btn('接續上次 · '+esc(partName(point)),'goPart('+point+')'):''
 return '<div id="reader"><progress id="read-meter" aria-label="頁面閱讀位置" max="100" value="0"></progress><aside id="chapters">'+bookNav()+'</aside><div class="pageV">'+
 (preview?'<div class="keyV">本機預覽 · 未發布 '+btn('返回編輯','editV()')+btn('結束預覽','preview=false;render()')+'</div>':'')+
 '<div class="crumb"><a href="#">首頁</a> ／ <a href="#'+t+'">'+titles[t]+'</a> ／ 第 '+((n+1)+'-'+(parts(l.id).indexOf(activeId())+1))+' 課</div><h1>'+esc(unit.title)+'</h1><p class="muted">'+esc(unit.difficulty)+'　·　約 '+mins+' 分鐘　·　臺灣法規</p>'+
 '<div class="modesV">'+modesText.map((s,i)=>'<button id="mode'+i+'" aria-pressed="'+((preview?previewMode:prefs.mode)===i)+'" onclick="modeV('+i+')">'+s+'</button>').join('')+'</div>'+resume+body+
 '<div class="flex training">'+btn(rec.finished?'回顧本篇測驗':'本篇測驗','startQuizV()','on')+(activeId()===parts(l.id).at(-1)?go('整課案例',t+'/'+n+'/case')+go(db.done[t+'-'+n]?'整課複習 ✓':'整課複習',t+'/'+n+'/quiz'):'')+'</div>'+
 '<footer>教學情境均屬虛構，僅供學習。'+link(law(t),'查閱法規')+'　'+btn('進入編輯模式','editV()')+'</footer></div><aside>'+'<b>本篇目錄</b><p id="position"></p><div class="tocV">'+tocV()+'</div></aside><button id="sheetBtn" onclick="sheetV()">本篇目錄</button></div>'
}
function togglePhoto(b){
 const hidden=b.getAttribute('aria-pressed')!=='true'
 b.setAttribute('aria-pressed',String(hidden));b.textContent=hidden?'放回照片':'試著拿掉照片'
 $('#body3').classList.toggle('noSea',hidden)
 $('#sea-note').textContent=hidden?'封面還看得出課名。B 頁的分析還在，你能核對地平線在哪裡嗎？':'照片已恢復。比較兩頁中圖片的作用。'
}
function seaSlide(i){
 return '<div class="slideV slide'+i+'"><svg viewBox="0 0 360 200" role="img" aria-label="原創海景插畫，海平面在畫面下方三分之一"><defs><linearGradient id="sky'+i+'" x2="0" y2="1"><stop stop-color="#498cca"/><stop offset="1" stop-color="#ffe4b5"/></linearGradient></defs><path fill="url(#sky'+i+')" d="M0 0H360V133H0Z"/><circle cx="262" cy="108" r="22" fill="#fff7cf"/><path fill="#7092a7" d="M0 90L60 119 96 102 163 133H0"/><path fill="#20648a" d="M0 133H360V200H0Z"/><path stroke="#8fd1d4" stroke-width="2" d="M15 151h88m108-8h94m-68 9h53m-83 16h86m-180 12h89m-165-14h23"/><path fill="#133452" d="M360 115L300 160 282 155 176 200H360Z"/><path fill="white" d="M125 116v29h-15zM128 126v19h12z"/><path fill="#24354d" d="M106 147h37l-8 6h-24z"/></svg>'+(i?'<span>天空 ⅔</span><em>地平線 · 下方 ⅓</em><strong>海面 ⅓</strong>':'<b>攝影入門課程</b>')+'</div>'
}
function diagramV(){
 if(activeId()==='C04d')return imageFlow()
 if(activeId()==='C04e')return ccTable()
 const flows={TS07:['公司要保護哪項利益？','這份職務能接觸什麼秘密？','限制多久、多廣？','離職後如何補償？'],TS01:['訪客看到售價','業務員查看議價紀錄','主管核定底價'],TS04:['甲擁有配方','乙在約定範圍內生產','丙須取得涵蓋代工的同意'],TS06:['停用分享並保存紀錄','確認接觸範圍','評估法律救濟'],TS08:['案件繫屬法院','追蹤三十日內的聲請','確認裁定範圍和確定日'],C03:['著作權','人格權 · 公開發表、署名、禁止損害名譽的不當變更','財產權 · 重製、改作、散布、公開傳輸等'],C06:['2001 年拍攝','2005 年首次合法公開展出','2055 年底屆滿','2056 年起再查其他素材權利'],C05:['下載圖片 → 重製','另存副本 → 重製','網站供公眾點閱可能涉及公開傳輸']}
 return flows[activeId()]?'<div class="flowV">'+flows[activeId()].map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>'+(activeId()==='C06'?'<small>這個例子假設照片適用一般攝影著作的規則。年代較早或涉及其他國家的作品，還須確認適用法律。</small>':''):''
}
const imageSteps=[
 ['這張圖完全是自己創作且權利仍歸你嗎？','如果照片拍到別人的作品或可辨識的人物，請確認相關權利。受委託拍攝時也請核對契約。'],
 ['已確認著作財產權期滿嗎？','即使原作的財產權已經期滿，仍要尊重作者的人格利益。如果你使用的是新版圖錄，也請確認新增文字和編排的權利。'],
 ['權利人同意你用這張圖印海報並放上社群網站了嗎？','照約定用途、期間與署名方式使用。'],
 ['圖片有沒有標示允許這次用途的開放授權，例如創用 CC？','保存版本與條款，檢查署名、修改和商業限制。'],
 ['如果沒有取得許可，這次使用是否符合合理使用或其他法定例外？','記下適用條件與衡量過程，檢查出處義務。']]
function flowStep(i){
 if(!imageSteps[i])return '先暫停使用，改找可用替代圖或詢問有權授權的人。'
 return '<p>'+imageSteps[i][0]+'</p>'+btn('是','flowNext('+i+',true)')+btn('否或不確定','flowNext('+i+',false)')
}
function flowNext(i,yes){$('#flowStep').innerHTML=(yes?imageSteps[i][1]:flowStep(i+1));$('#flowStep').focus()}
function imageFlow(){
 return '<div id="flowStep" tabindex="-1" role="status">'+flowStep(0)+'</div>'+btn('重新判斷',"flowNext(-1,false)")
}
const lettersV={
 C01:[['1130802',17184,'創意與原創性'],['1131028b',17253,'方法與表達']],
 C02:[['1150807',94317,'政府出版品'],['1140311',33500,'新聞與紀錄片'],['1150116c',76110,'市售試題'],['1010419',14161,'線上資料庫']],
 C04:[['1020520',14437,'簡報裡的網路圖片能否幫助說明自己的觀點？'],['1090225',16096,'拍書封寫心得後上網，還要考慮公開傳輸。']]
}
function officialLinks(id){
 if(id.startsWith('NDA'))return link('https://www.tipo.gov.tw/tw/tradesecrets/242.html','智慧財產局 · 營業秘密常見問題 ↗')
 const court=fold('法院判決延伸閱讀 · 把照片放上公司粉專','<p>公司把裝置藝術的照片放上粉專並用來參展。法院分開看裝置與照片的權利，也考慮粉專是否在推廣服務。讀判決時，找出照片和貼文的關係，再和課堂分析構圖的用途比較。這裡只討論該審理由，未查後續審級。</p>'+link('https://judgment.judicial.gov.tw/FJUD/printData.aspx?id=IPCV%2C112%2C%E6%B0%91%E8%91%97%E8%A8%B4%2C56%2C20240905%2C1','智慧財產及商業法院 112 年度民著訴字第 56 號 · 2024/09/05'))
 if(id==='C04e')return link('https://creativecommons.org/share-your-work/cclicenses/','Creative Commons 官方授權指南')
 const letters=lettersV[id.startsWith('C04')?'C04':id]
 if(letters)return (id==='C04'?court:'')+fold('智慧財產局函釋 · 個案答覆',letters.map(([no,key,topic])=>'<p>'+link('https://www.tipo.gov.tw/tw/copyright/692-'+key+'.html',topic+' · 電子郵件'+no)+'</p>').join(''))
 if(['C03','C05'].includes(id))return court
 if(t===1)return fold('法院判決延伸閱讀 · 配方如何保密？','<p>這件脫脂劑配方爭議中，雙方提出不同配方版本。讀第 11 頁時，找出法院如何區分「想保密」和「實際有管制」。法院駁回原告請求。試著列出能證明當時配方版本及存取範圍的紀錄。這是個案，不能直接套用結論。</p>'+link('https://judgment.judicial.gov.tw/FILES/CTDV/110%2C%E6%99%BA%2C1%2C20220330%2C1.pdf#page=11','臺灣橋頭地方法院 110 年度智字第 1 號民事判決 · 2022/03/30（司法院 PDF）'))
 return ''
}
const draftKey=()=>readerKey+'-v2-draft-'+activeId()
const editFields=[['title','headings','definition','core','examples'],['scene','ask'],['criteria'],['compare','change'],['myths'],['actions','templates'],['check'],['quiz'],['recap'],['advanced'],['refs']]
function editV(){
 editSetters=[]
 draft??=JSON.parse(localStorage.getItem(draftKey())||'null')||baseUnit()
 const rows=draft.order.map((id,k)=>{
 const name=id<11?(draft.headings?.[id]||sectionsV2[id][0]):draft.custom[id-11].title
 return '<div class="editrow" draggable="true" ondragstart="event.dataTransfer.setData(\'text/plain\','+k+')" ondragover="event.preventDefault()" ondrop="event.preventDefault();moveV(Number(event.dataTransfer.getData(\'text/plain\')),'+k+')">'+
 '<div class="flex">'+btn('↑','moveV('+k+','+(k-1)+')')+btn('↓','moveV('+k+','+(k+1)+')')+
 ([0,1].includes(id)?'':btn(draft.hidden.includes(id)?'顯示':'隱藏','hideV('+id+')'))+(id>=11?btn('刪除','removeV('+id+')'):'')+'</div>'+
 fold(name,fieldsV(id<11?draft:draft.custom[id-11],id<11?editFields[id]:['title','text']))+'</div>'
 }).join('')
 const pos=dlg.open?dlg.scrollTop:0
 popup('<h2>編輯教材</h2><p>拖曳或用箭頭排序。草稿只留在此瀏覽器，預覽後可返回修改。</p>'+rows+'<div class="flex">'+btn('新增段落','addV()')+btn('匯出教材 JSON','downloadEditV()')+btn('儲存草稿','saveEditV()')+btn('預覽','previewV()')+btn('取消','preview=false;draft=null;dlg.close();render()')+btn('還原原稿','restoreV()')+'</div><p id="editMessage" role="status"></p>')
 dlg.scrollTop=pos
}
function fieldsV(obj,keys=Object.keys(obj)){
 const names={headings:'章節名稱',ask:'比較提問',title:'標題',goal:'目標',definition:'定義',core:'核心觀念',examples:'舉例',scene:'情境',answer:'答案',criteria:'判斷條件',compare:'比較',change:'差異',myths:'迷思',actions:'步驟',templates:'範例',check:'清單',quiz:'練習',recap:'重點',advanced:'進階',refs:'法源',prompt:'題目',options:'選項',text:'文字',why:'解析'}
 return keys.filter(k=>!['id','url','previousPrompt','law'].includes(k)).map(k=>{
 const label=obj===draft.headings?sectionsV2[k][0]:names[k]||String(Number(k)+1)
 if(obj[k]===undefined)return '';if(typeof obj[k]==='object')return '<fieldset><legend>'+label+'</legend>'+fieldsV(obj[k])+'</fieldset>'
 const i=editSetters.push(v=>obj[k]=v)-1
 return '<label>'+label+'<textarea rows="2" oninput="editSetters['+i+'](this.value)">'+esc(obj[k])+'</textarea></label>'
 }).join('')
}
let editSetters=[]
function moveV(i,j){if(!Number.isInteger(i)||!draft.order[i]&&draft.order[i]!==0||j<0||j>=draft.order.length)return;draft.order.splice(j,0,draft.order.splice(i,1)[0]);editV()}
function hideV(id){draft.hidden=draft.hidden.includes(id)?draft.hidden.filter(x=>x!==id):draft.hidden.concat(id);editV()}
function addV(){draft.order.push(11+draft.custom.push({title:'補充說明',text:'請輸入內容',level:1})-1);editV()}
function removeV(id){draft.order=draft.order.filter(x=>x!==id);draft.custom[id-11]=null;editV()}
function restoreV(){if(confirm('清除此課的本機草稿？')){localStorage.removeItem(draftKey());draft=null;editV()}}
function downloadEditV(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({id:activeId(),unit:draft},null,2)],{type:'application/json'}))
 a.download=activeId()+'-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function saveEditV(){try{localStorage.setItem(draftKey(),JSON.stringify(draft));$('#editMessage').textContent='已儲存草稿'}catch{$('#editMessage').textContent='無法儲存，請檢查瀏覽器空間'}}
function previewV(){previewMode=2;preview=true;dlg.close();render()}
let previewMode=2

function registerReader(){
 appearance()
 window.addEventListener('scroll',()=>{if(!readingTimer)readingTimer=requestAnimationFrame(()=>{readingTimer=0;readerScroll()})})
}
if(typeof window.addEventListener==='function')registerReader()

function cleanReaderV(data){
 const clean=startPrefs()
 if([0,1,2].includes(data?.mode))clean.mode=data.mode
 if([1.75,1.85,2.1].includes(data?.leading))clean.leading=data.leading
 for(const key of ['focus','dark'])clean[key]=data?.[key]===true
 for(const id of Object.keys(unitData)){
 const r=data?.records?.[id]
 if(!r)continue
 const record=clean.records[id]={favorite:r.favorite===true,check:Array.isArray(r.check)?r.check.filter(i=>Number.isInteger(i)&&i>=0&&i<unitData[id].check.length):[],responses:{},index:0}
 if(r.edition===2)record.edition=2
 if(r.legacyQuiz)record.legacyQuiz=r.legacyQuiz
 if([0,1].includes(r.choice))record.choice=r.choice
 record.done=r.done===true
 if(Number.isInteger(r.pos)&&r.pos>=0&&r.pos<11)record.pos=r.pos
 if(Number.isInteger(r.index)&&r.index>=0&&r.index<5)record.index=r.index
 if(typeof r.finished==='string'&&/^[0-9年月日./ -]{1,24}$/.test(r.finished))record.finished=r.finished
 for(const [k,v] of Object.entries(r.responses||{}))if(/^[0-4]$/.test(k)&&['A','B','C','D'].includes(v))record.responses[k]=v
 }
 return clean
}
