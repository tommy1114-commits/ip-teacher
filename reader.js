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
const textLine=(v,id)=>para(String(v), 'u'+id)
const listV=(arr,number=false)=>{const tag=number?'ol':'ul';return '<'+tag+'>'+arr.map(x=>'<li>'+rich(String(x))+'</li>').join('')+'</'+tag+'>'}
const fold=(title,html)=>'<details><summary>'+esc(title)+'</summary>'+html+'</details>'
const actionV=(label,fn,on=false)=>'<button type="button" onclick="'+fn+'" aria-pressed="'+on+'" class="'+(on?'on':'')+'">'+esc(label)+'</button>'
const isQuote=()=>l.id==='C04'
function lawTitle(k){const a=Object.hasOwn(statutes,k)?statutes[k]:null;return a?a.name+'第 '+String(a.num).split('-')[0]+' 條'+(String(a.num).includes('-')?'之'+String(a.num).split('-')[1]:''):k}
function legalContent(){
 return unit.refs.map(([k,name,why])=>{
 const a=Object.hasOwn(statutes,k)?statutes[k]:null
 return fold(lawTitle(k)+' · '+name,'<p>'+rich(why)+'</p>'+(a?'<small>臺灣法規原文 · 修正於 '+esc(a.revised)+' · 條文資料擷取 2026-12-28</small><p class="sourceText">'+esc(a.text)+'</p>'+link(a.url,'全國法規資料庫 ↗'):'待查核'))
 }).join('')+officialLinks(l.id)+(!t?go('延伸閱讀',t+'/'+n+'/extra'):'')+'<p class="muted">法規可能修正，使用前請再核對生效狀態。除特別標明的裁判外，教學情境均為虛構。</p>'
}
function scenesV(){
 return '<div class="sceneV">'+textLine(unit.scene,'scene')+fold('先想一想，再看判斷',textLine(unit.answer,'reason'))+'</div>'
}
function compareV(){
 const labels={綠:'較可能符合規定',橘:'需要進一步確認',紅:'具有較高侵權風險',灰:'資訊不足，無法判斷'}
 return '<div class="duo">'+unit.compare.map(([level,name,act,reason,next],i)=>'<article data-tone="'+esc(['綠','橘','灰','紅'].includes(level)?level:'灰')+'"><h3>'+('AB'[i])+'　'+esc(name)+'</h3>'+(isQuote()?seaSlide(i):'')+'<p>'+esc(act)+'</p><strong>'+esc(labels[level]||labels.灰)+'</strong>'+textLine(reason,'compare'+i)+'<p>建議做法　'+esc(next)+'</p></article>').join('')+'</div>'+
 (isQuote()?'<button id="sea-toggle" aria-pressed="false" onclick="togglePhoto(this)">試著拿掉照片</button><p id="sea-note" role="status"></p>':'')+'<h3>兩種情況的關鍵差異</h3>'+textLine(unit.change,'contrast')
}
function decisionV(){
 return unit.criteria.map(([q,why,yes,no],i)=>(isQuote()&&[0,4,6].includes(i)?'<h3>'+({0:'引用的目的和必要性',4:'合理範圍與內容區隔',6:'另外要履行的出處義務'})[i]+'</h3>':'')+
 '<div class="criterion"><strong><span>'+String(i+1).padStart(2,'0')+'</span> '+esc(q)+'</strong>'+textLine(why,'judgement'+i)+'<div class="pair"><span>可支持　'+esc(yes)+'</span><span>留意　'+esc(no)+'</span></div></div>').join('')+diagramV()
}
function practicalV(){
 return listV(unit.actions,true)+(isQuote()?'<p>不完整的標示　「圖片來源：網路」</p><p>建議寫法　「攝影：林晴，《潮緣》，原始作品連結。」</p><p>依第 52 條引用須明示出處，作者原則上要合理標明。以下欄位是實務格式建議，學校或期刊可能另有要求。</p>':'')+
 '<h3>實作範本</h3><small>虛構格式示意，請換成實際資料。內部留存方式依單位規定調整。</small>'+
 unit.templates.map(([name,s],i)=>'<div class="template"><b>'+esc(name)+'</b><p>'+esc(s)+'</p>'+btn('複製範例','copyV('+i+',this)')+'</div>').join('')+(isQuote()?imageFlow():'')
}
async function copyV(i,b){
 const text=unit.templates[i][1]
 try{await navigator.clipboard.writeText(text);b.textContent='已複製'}catch{popup('<h2>請手動複製</h2><textarea readonly aria-label="範例">'+esc(text)+'</textarea>'+btn('關閉','dlg.close()'));$('dialog textarea').select()}
}
function checkV(){
 const done=unit.check.filter((_,i)=>rec.check.includes(i)).length,total=unit.check.length
 return '<p>依你正在處理的情境逐一確認。這份清單只輔助學習，無法取代個案判斷。</p>'+unit.check.map((s,i)=>'<label class="tick"><input type="checkbox" onchange="tickV('+i+',this.checked)" '+(rec.check.includes(i)?'checked':'')+'>'+esc(s)+'</label>').join('')+
 '<progress aria-label="自我檢查" max="'+total+'" value="'+done+'"></progress><p role="status">'+done+' / '+total+'　'+Math.round(done/total*100)+'%　'+(done===total?'已完成初步檢查':'尚待確認：'+esc(unit.check.find((_,i)=>!rec.check.includes(i))))+'</p>'+btn('重新檢查','tickV(-1)')
}
function tickV(i,on){rec.check=i<0?[]:rec.check.filter(x=>x!==i);if(on)rec.check.push(i);rememberReader();$('#body6').innerHTML=checkV();$('#body6').querySelectorAll('input')[Math.max(0,i)].focus({preventScroll:true})}
function quizV(){
 const i=rec.index||0,q=unit.quiz[i],a=rec.responses[i]
 return '<p>第 '+(i+1)+' / '+unit.quiz.length+' 題</p><strong>'+esc(q.prompt)+'</strong>'+q.options.map((o,j)=>'<button class="answer '+(!a?'':o.id===q.answer?'correct':o.id===a?'wrong':'')+'" onclick="respondV('+j+')" '+(a?'disabled':'')+'>'+esc(o.id+'．'+o.text)+'</button>').join('')+
 (a?'<div role="status" tabindex="-1" id="feedback"><b>'+(a===q.answer?'答對了':'再想想')+' · 正確答案 '+esc(q.answer)+'</b>'+listV(q.options.map(o=>o.id+'　'+o.why))+'</div><div class="flex">'+btn('回看判斷原則','goPart(2)')+btn('再試一次','respondV(-1)')+btn(i+1<unit.quiz.length?'下一題':'完成練習','respondV(-2)','on')+'</div>':'')+(rec.finished?'<p>已完成練習 · '+rec.finished+'</p>':'')
}
function respondV(j){
 const i=rec.index||0
 if(j===-1)delete rec.responses[i]
 else if(j===-2){
 if(i+1===unit.quiz.length){rec.finished=new Date().toLocaleDateString('zh-TW');rec.index=0;rememberReader();$('#body7').innerHTML=quizV();goPart(8);return}
 rec.index=i+1
 }else rec.responses[i]=unit.quiz[i].options[j].id
 rememberReader();$('#body7').innerHTML=quizV();($('#feedback')||$('#body7 .answer')).focus()
}
function navV(){
 const id=l.id
 if(preview)return listV(unit.recap)
 const target=unit.related||[t,[[1,0,4,4,2,0,4],[1,0,3,2,5,4,2,5]][t][n]]
 return '<h3>學完這一篇，記住這些事</h3>'+listV(unit.recap)+
 '<div class="flex">'+actionV(rec.favorite?'已收藏':'收藏主題','starV(this)',!!rec.favorite)+'<span id="read-control">'+readControl()+'</span>'+btn('重新學習','restartV()')+'</div>'+
 '<p>相關主題　'+go(esc(courses[target[0]].plain[target[1]].title),target.join('/'))+'</p><div class="flex">'+(n?go('← 前一篇',t+'/'+(n-1)):'')+go('回課程目錄',t)+(n+1<d.plain.length?go('下一篇 →',t+'/'+(n+1)):'')+'</div>'
}
function starV(b){rec.favorite=!rec.favorite;rememberReader();b.textContent=rec.favorite?'已收藏':'收藏主題';b.setAttribute('aria-pressed',rec.favorite);updateSide()}
function restartV(){if(!confirm("清除本課的隨堂作答與自我檢查？筆記與已讀狀態會保留。"))return;delete rec.finished;rec.index=0;rec.responses={};rec.check=[];rec.pos=0;rememberReader();render()}
function advancedV(){
 return unit.advanced.map(([q,r],i)=>fold(q,textLine(r,'extra'+i))).join('')+
 '<div class="flex">'+btn('進階案例',"practice('pro','case')")+(d.pro[n].quiz?btn('進階測驗',"practice('pro','quiz')"):'')+'</div>'+
 fold('原課文、專業補充與舊筆記',integratedLesson())
}
const blocksV=[
 ()=>'<p class="goal">學習目標　'+esc(unit.goal)+'</p>'+textLine(unit.definition,'definition')+listV(unit.examples)+'<div class="keyV">'+textLine(unit.core,'core')+'</div>',
 scenesV,decisionV,compareV,
 ()=>unit.myths.map(([q,v,r,ref],i)=>fold(q,'<strong>'+esc(v)+'</strong>'+textLine(r,'myth'+i)+'<small>'+esc(lawTitle(ref))+'</small>')).join(''),
 practicalV,checkV,quizV,navV,advancedV,legalContent]
function baseUnit(){
 const value=JSON.parse(JSON.stringify(unitData[l.id]))
 value.quiz=[...l.quiz,...(t===1?d.pro[n].quiz.filter(q=>!l.quiz.some(x=>x.prompt===q.prompt||x.id===q.id)):[]),...value.supplement.map(([prompt,a,r,b,s,c,u],i)=>{
 const options=[[a,r],[b,s],[c,u]],pos=(n+i+1)%3
 options.splice(pos,0,options.shift())
 return {prompt,answer:'ABC'[pos],options:options.map(([text,why],j)=>({id:'ABC'[j],text,why}))}
 })].slice(0,5)
 value.order=sectionsV2.map((_,i)=>i);value.custom=[];value.hidden=[]
 return value
}
function partName(i){return sectionsV2[i]?.[0]||unit.custom[i-11].title}
function partLevel(i){return sectionsV2[i]?.[1]??unit.custom[i-11].level}
function sectionBlock(i){
 return '<section data-part="'+i+'" id="part'+i+'" tabindex="-1"><h2><span>'+String(visible.indexOf(i)+1).padStart(2,'0')+'</span>'+esc(partName(i))+'</h2><div id="body'+i+'">'+(blocksV[i]?blocksV[i]():textLine(unit.custom[i-11].text,'custom'+i))+'</div></section>'
}
function bookNav(){
 return '<b>'+titles[t]+'</b>'+d.plain.map((a,i)=>'<a '+(i===n?'aria-current="page"':'')+' href="#'+t+'/'+i+'"><small>'+String(i+1).padStart(2,'0')+'</small> '+esc(unitData[a.id]?.title||a.title)+'</a>').join('')+
 '<b>我的收藏</b>'+(courses.flatMap((d,j)=>d.plain.map((a,i)=>prefs.records[a.id]?.favorite?'<a href="#'+j+'/'+i+'">'+esc(unitData[a.id]?.title||a.title)+'</a>':'')).join('')||'<small>在本篇重點可收藏課程</small>')
}
function updateSide(){if($('#chapters'))$('#chapters').innerHTML=bookNav()}
function tocV(){
 return visible.map((i,k)=>'<button data-jump="'+i+'" onclick="goPart('+i+')">'+String(k+1).padStart(2,'0')+'　'+esc(partName(i))+'</button>').join('')
}
function modeMenu(){return '<label>閱讀模式 <select onchange="dlg.close();modeV(+this.value)">'+modesText.map((v,i)=>'<option value="'+i+'" '+((preview?previewMode:prefs.mode)===i?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'}
function sheetV(){readerScroll();popup('<h2>本篇目錄</h2><p>目前閱讀 · '+esc(partName(currentPart))+'</p>'+modeMenu()+'<div class="tocV">'+tocV()+'</div>'+fold('所有課程與收藏',bookNav())+btn('關閉','dlg.close()'));dlg.classList.add('sheet');dlg.addEventListener('close',()=>dlg.classList.remove('sheet'),{once:true})}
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
 if(!top)goPart(unit.order[pos],true)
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
function readerView(){
 const changed=readerPath!==l.id
 if(changed){editing=preview=false;draft=null;readerPath=l.id}
 rec=prefs.records[l.id]??={responses:{},check:[],index:0}
 if(preview)rec=JSON.parse(JSON.stringify(rec))
 unit=preview?draft:baseUnit()
 if(!unit.quiz[rec.index])rec.index=0
 const displayMode=preview?previewMode:prefs.mode
 visible=unit.order.filter(i=>!unit.hidden.includes(i)&&partLevel(i)<=displayMode)
 const body=visible.map(sectionBlock).join('')
 const chars=body.replace(/<details[\s\S]*?<\/details>/g,'').replace(/<[^>]*>/g,'').length
 const mins=displayMode===0?1:Math.max(3,Math.ceil(chars/420)+(displayMode===2?3:0))
 const point=rec.pos==null?null:visible.filter(i=>i<=rec.pos).at(-1)
 const resume=point!=null?btn('接續上次 · '+esc(partName(point)),'goPart('+point+')'):''
 return '<div id="reader"><progress id="read-meter" aria-label="頁面閱讀位置" max="100" value="0"></progress><aside id="chapters">'+bookNav()+'</aside><div class="pageV">'+
 (preview?'<div class="keyV">本機預覽 · 未發布 '+btn('返回編輯','editV()')+btn('結束預覽','preview=false;render()')+'</div>':'')+
 '<div class="crumb"><a href="#">首頁</a> ／ <a href="#'+t+'">'+titles[t]+'</a> ／ 第 '+(n+1)+' 課</div><h1>'+esc(unit.title)+'</h1><p class="muted">'+esc(unit.difficulty)+'　·　約 '+mins+' 分鐘　·　臺灣法規</p>'+
 '<div class="modesV">'+modesText.map((s,i)=>'<button id="mode'+i+'" aria-pressed="'+((preview?previewMode:prefs.mode)===i)+'" onclick="modeV('+i+')">'+s+'</button>').join('')+'</div>'+resume+body+
 '<div class="flex training">'+go('看案例',t+'/'+n+'/case')+go('課後測驗',t+'/'+n+'/quiz')+(db.done[t+'-'+n]?'<small>已完成課後測驗</small>':'')+'</div>'+
 '<footer>教學情境均屬虛構，僅供學習。'+link(law(t),'查閱法規')+'　'+btn('進入編輯模式','editV()')+'</footer></div><aside>'+modeMenu()+'<b>本篇目錄</b><p id="position"></p><div class="tocV">'+tocV()+'</div></aside><button id="sheetBtn" onclick="sheetV()">本篇目錄</button></div>'
}
function togglePhoto(b){
 const hidden=b.getAttribute('aria-pressed')!=='true'
 b.setAttribute('aria-pressed',String(hidden));b.textContent=hidden?'放回照片':'試著拿掉照片'
 $('#body3').classList.toggle('noSea',hidden)
 $('#sea-note').textContent=hidden?'封面還看得出課名。右圖的分析還在，你能核對地平線在哪裡嗎？':'照片已恢復。比較兩頁中圖片的作用。'
}
function seaSlide(i){
 return '<div class="slideV slide'+i+'"><svg viewBox="0 0 360 200" role="img" aria-label="原創海景插畫，海平面在畫面下方三分之一"><defs><linearGradient id="sky'+i+'" x2="0" y2="1"><stop stop-color="#498cca"/><stop offset="1" stop-color="#ffe4b5"/></linearGradient></defs><path fill="url(#sky'+i+')" d="M0 0H360V133H0Z"/><circle cx="262" cy="108" r="22" fill="#fff7cf"/><path fill="#7092a7" d="M0 90L60 119 96 102 163 133H0"/><path fill="#20648a" d="M0 133H360V200H0Z"/><path stroke="#8fd1d4" stroke-width="2" d="M15 151h88m108-8h94m-68 9h53m-83 16h86m-180 12h89m-165-14h23"/><path fill="#133452" d="M360 115L300 160 282 155 176 200H360Z"/><path fill="white" d="M125 116v29h-15zM128 126v19h12z"/><path fill="#24354d" d="M106 147h37l-8 6h-24z"/></svg>'+(i?'<span>天空 ⅔</span><em>地平線 · 下方 ⅓</em><strong>海面 ⅓</strong>':'<b>攝影入門課程</b>')+'</div>'
}
function diagramV(){
 if(isQuote())return '<h3>合理範圍怎麼衡量？</h3><div class="factors">'+['目的與性質|講評、宣傳或販售？是否收費？','作品性質|創意攝影還是事實記錄？','質量與比例|以原作為分母，有沒有用到核心？','市場影響|下載的圖會讓人不必再購買嗎？'].map(v=>'<div><b>'+v.split('|')[0]+'</b><br>'+v.split('|')[1]+'</div>').join('')+'</div><p>著作權法第 65 條第 2 項要求綜合全部情況。四項因素沒有固定分數。</p>'
 const flows={C03:['著作權','人格權 · 公開發表、署名、禁止損害名譽的不當變更','財產權 · 重製、改作、散布、公開傳輸等'],C06:['2001 年拍攝','2005 年首次合法公開展出','2055 年底屆滿','2056 年起再查其他素材權利'],C05:['下載圖片 → 重製','另存副本 → 重製','網站提供公眾點閱 → 另查公開傳輸']}
 return '<div class="flowV">'+(flows[l.id]||unit.check).map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>'+(l.id==='C06'?'<small>限一般攝影例，未公開、跨修法或涉外情形另查。</small>':'')
}
const imageSteps=[
 ['這張圖完全是自己創作且權利仍歸你嗎？','確認圖中第三人素材、委託契約與肖像等問題。'],
 ['已確認著作財產權期滿嗎？','另查作者人格利益及新版編排。'],
 ['已有涵蓋這次使用的授權嗎？','照約定用途、期間與署名方式使用。'],
 ['開放授權涵蓋這個用途嗎？','保存版本與條款，檢查署名、修改和商業限制。'],
 ['有具體的法定限制或合理使用理由嗎？','記下適用條件與衡量過程，檢查出處義務。']]
function flowStep(i){
 if(!imageSteps[i])return '先暫停使用，改找可用替代圖或詢問有權授權的人。'
 return '<p>'+imageSteps[i][0]+'</p>'+btn('是','flowNext('+i+',true)')+btn('否或不確定','flowNext('+i+',false)')
}
function flowNext(i,yes){$('#flowStep').innerHTML=(yes?imageSteps[i][1]:flowStep(i+1));$('#flowStep').focus()}
function imageFlow(){
 return '<h3>網路圖片可以怎麼用？</h3><div id="flowStep" tabindex="-1" role="status">'+flowStep(0)+'</div>'+btn('重新判斷',"flowNext(-1,false)")+
 fold('比較六種 Creative Commons 授權',listV(['BY · 標示姓名','BY-SA · 改作後分享須依相同或相容條款','BY-ND · 不得依這項授權分享改作版','BY-NC · 限非商業使用','BY-NC-SA · 非商業並相同方式分享','BY-NC-ND · 非商業且不得分享改作版'])+'<p>六種都要署名。查實際版本、標示修改及授權連結。格式示意：林晴，《潮緣》，〔作品頁〕，CC BY 4.0，〔授權網址〕，已裁切。</p>'+link('https://creativecommons.org/share-your-work/cclicenses/','Creative Commons 授權說明'))
}

const lettersV={
 C01:[['1130802',17184,'創意與原創性'],['1131028b',17253,'方法與表達']],
 C02:[['1150807',94317,'政府出版品'],['1140311',33500,'新聞與紀錄片'],['1150116c',76110,'市售試題'],['1010419',14161,'線上資料庫']],
 C04:[['1020520',14437,'簡報裡的網路圖片能否幫助說明自己的觀點？'],['1090225',16096,'拍書封寫心得後上網，還要考慮公開傳輸。']]
}
function officialLinks(id){
 const court=fold('法院判決延伸閱讀 · 把照片放上公司粉專','<p>公司把裝置藝術的照片放上粉專並用來參展。法院分開看裝置與照片的權利，也考慮粉專是否在推廣服務。讀判決時，找出照片和貼文的關係，再和課堂分析構圖的用途比較。這裡只討論該審理由，未查後續審級。</p>'+link('https://judgment.judicial.gov.tw/FJUD/printData.aspx?id=IPCV%2C112%2C%E6%B0%91%E8%91%97%E8%A8%B4%2C56%2C20240905%2C1','智慧財產及商業法院 112 年度民著訴字第 56 號 · 2024/09/05'))
 const letters=lettersV[id]
 if(letters)return (id==='C04'?court:'')+fold('智慧財產局函釋 · 個案答覆',letters.map(([no,key,topic])=>'<p>'+link('https://www.tipo.gov.tw/tw/copyright/692-'+key+'.html',topic+' · 電子郵件'+no)+'</p>').join(''))
 if(['C03','C05'].includes(id))return court
 if(t===1)return fold('法院判決延伸閱讀 · 配方如何保密？','<p>這件脫脂劑配方爭議中，雙方提出不同配方版本。讀第 11 頁時，找出法院如何區分「想保密」和「實際有管制」。法院駁回原告請求。試著列出能證明當時配方版本及存取範圍的紀錄。這是個案，不能直接套用結論。</p>'+link('https://judgment.judicial.gov.tw/FILES/CTDV/110%2C%E6%99%BA%2C1%2C20220330%2C1.pdf#page=11','臺灣橋頭地方法院 110 年度智字第 1 號民事判決 · 2022/03/30（司法院 PDF）'))
 return ''
}
const draftKey=()=>readerKey+'-draft-'+l.id
const editFields=[['title','goal','definition','core','examples'],['scene','answer'],['criteria'],['compare','change'],['myths'],['actions','templates'],['check'],['quiz'],['recap'],['advanced'],['refs']]
function editV(){
 editSetters=[]
 draft??=JSON.parse(localStorage.getItem(draftKey())||'null')||baseUnit()
 const rows=draft.order.map((id,k)=>{
 const name=sectionsV2[id]?.[0]||draft.custom[id-11].title
 return '<div class="editrow" draggable="true" ondragstart="event.dataTransfer.setData(\'text/plain\','+k+')" ondragover="event.preventDefault()" ondrop="event.preventDefault();moveV(Number(event.dataTransfer.getData(\'text/plain\')),'+k+')">'+
 '<div class="flex">'+btn('↑','moveV('+k+','+(k-1)+')')+btn('↓','moveV('+k+','+(k+1)+')')+
 (id===0?'':btn(draft.hidden.includes(id)?'顯示':'隱藏','hideV('+id+')'))+(id>=11?btn('刪除','removeV('+id+')'):'')+'</div>'+
 fold(name,fieldsV(id<11?draft:draft.custom[id-11],id<11?editFields[id]:['title','text']))+'</div>'
 }).join('')
 const pos=dlg.open?dlg.scrollTop:0
 popup('<h2>編輯教材</h2><p>拖曳或用箭頭排序。草稿只留在此瀏覽器，預覽後可返回修改。</p>'+rows+'<div class="flex">'+btn('新增段落','addV()')+btn('匯出教材 JSON','downloadEditV()')+btn('儲存草稿','saveEditV()')+btn('預覽','previewV()')+btn('取消','preview=false;draft=null;dlg.close();render()')+btn('還原原稿','restoreV()')+'</div><p id="editMessage" role="status"></p>')
 dlg.scrollTop=pos
}
function fieldsV(obj,keys=Object.keys(obj)){
 const names={title:'標題',goal:'目標',definition:'定義',core:'核心觀念',examples:'舉例',scene:'情境',answer:'答案',criteria:'判斷條件',compare:'比較',change:'差異',myths:'迷思',actions:'步驟',templates:'範例',check:'清單',quiz:'練習',recap:'重點',advanced:'進階',refs:'法源',prompt:'題目',options:'選項',text:'文字',why:'解析'}
 return keys.filter(k=>!['id','url','previousPrompt','law'].includes(k)).map(k=>{
 const label=names[k]||String(Number(k)+1)
 if(typeof obj[k]==='object')return '<fieldset><legend>'+label+'</legend>'+fieldsV(obj[k])+'</fieldset>'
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
 a.href=URL.createObjectURL(new Blob([JSON.stringify({id:l.id,unit:draft},null,2)],{type:'application/json'}))
 a.download=l.id+'-draft.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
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
 if(Number.isInteger(r.pos)&&r.pos>=0&&r.pos<11)record.pos=r.pos
 if(Number.isInteger(r.index)&&r.index>=0&&r.index<5)record.index=r.index
 if(typeof r.finished==='string'&&/^[0-9年月日./ -]{1,24}$/.test(r.finished))record.finished=r.finished
 for(const [k,v] of Object.entries(r.responses||{}))if(/^[0-4]$/.test(k)&&['A','B','C','D'].includes(v))record.responses[k]=v
 }
 return clean
}
