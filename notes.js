function library(q=''){popup('<h2>智財名詞庫</h2><input placeholder="搜尋 70 個名詞" oninput="findTerms(this.value)"><div id="list"></div><div class="flex">'+btn('關閉','dlg.close()')+'</div>');$('dialog input').value=q;findTerms(q)}
function findTerms(q){$('#list').innerHTML=terms.map((a,i)=>[a.term,...(a.aliases||[]),a.text].join(' ').includes(q)?btn(a.term,'word('+i+')','answer'):'').join('')||'找不到相關名詞，試試更短的關鍵字。'}
function word(i){let a=terms[i];popup('<small>'+titles[a.i]+'</small><h2>'+a.term+'</h2><p>'+esc(a.text)+'</p>'+(a.example?'<b>舉例</b><p>'+esc(a.example)+'</p>':'')+link(a.url||law(a.i),'查看法源')+'<div class="flex">'+btn('名詞庫','library()')+btn('關閉','dlg.close()')+'</div>')}
function make(id,start,end){let original=passages[id];return {uid:Date.now(),id,start,end,original,text:original.slice(start,end),key,path:location.hash,t,n,m,title:l.title,note:'',answers:{...answers}}}
let selectedParts=[]
function selectionParts(range){
  const parts=[]
  for(const p of main.querySelectorAll('[data-id]')){
    if(!range.intersectsNode(p))continue
    const id=p.dataset.id, text=passages[id]
    if(!text)continue
    function offset(node,pos,fallback){
      if(!p.contains(node))return fallback
      const prefix=document.createRange()
      prefix.selectNodeContents(p)
      prefix.setEnd(node,pos)
      return prefix.toString().length
    }
    const start=offset(range.startContainer,range.startOffset,0)
    const end=offset(range.endContainer,range.endOffset,text.length)
    if(text.slice(start,end).trim())parts.push(make(id,start,end))
  }
  return parts
}
document.addEventListener('selectionchange',()=>{
  const s=getSelection(),bar=$('#bar')
  if(dlg.open)return
  if(!s.rangeCount||s.isCollapsed){bar.hidden=true;return}
  selectedParts=selectionParts(s.getRangeAt(0))
  if(!selectedParts.length){bar.hidden=true;return}
  sel=selectedParts[0]
  bar.innerHTML=btn('螢光標示','highlightSelection()')+
    (selectedParts.length===1?btn('加筆記','editor(sel)')+btn('查名詞','library(sel.text)'):'')
  bar.hidden=false
})
$('#bar').onmousedown=e=>e.preventDefault()
function highlightSelection(){
  if(!selectedParts.length||selectedParts.some(a=>a.key!==key))return
  const used=new Set(db.marks.map(a=>a.uid))
  let uid=Date.now()
  for(const part of selectedParts){
    // 只填補還沒畫線的區間，保留既有筆記及定位。
    const existing=db.marks.filter(a=>a.key===part.key&&a.id===part.id&&a.original===part.original)
      .sort((a,b)=>a.start-b.start)
    let cursor=part.start
    function add(end){
      if(cursor>=end||!part.original.slice(cursor,end).trim())return
      while(used.has(uid))uid++
      used.add(uid)
      db.marks.push({...make(part.id,cursor,end),uid:uid++})
    }
    for(const mark of existing){
      if(mark.start>=part.end)break
      add(mark.start)
      cursor=Math.max(cursor,mark.end)
    }
    add(part.end)
  }
  save()
  selectedParts=[]
  getSelection().removeAllRanges()
  render(true)
}
function whole(id){editor(make(id,0,passages[id].length))}
function edit(uid){editor(db.marks.find(a=>a.uid===uid))}
function editor(a){let existing=db.marks.find(b=>b.key===a.key&&b.id===a.id&&b.start===a.start&&b.end===a.end);sel=existing||a;$('#bar').hidden=true;popup('<h2>我的筆記</h2><blockquote>'+esc(sel.text)+'</blockquote><textarea aria-label="筆記" placeholder="記下想法…">'+esc(sel.note)+'</textarea><div class="flex">'+btn('儲存','saveMark(true)','on')+btn('取消','cancelNote()')+(existing?btn('移除標記','removeMark()'):'')+'</div>');dlg.oncancel=e=>{e.preventDefault();cancelNote()}}
function cancelNote(){if($('dialog textarea').value===sel.note||confirm('放棄未儲存的變更？'))dlg.close()}
dlg.onclose=()=>dlg.oncancel=null
function removeMark(){if(confirm('移除這筆畫線與筆記？')){db.marks=db.marks.filter(b=>b.uid!==sel.uid);save();render(true)}}
function saveMark(note=false){let a=sel;if(!a)return;let clash=db.marks.find(b=>b.uid!==a.uid&&b.key===a.key&&b.id===a.id&&b.start<a.end&&b.end>a.start);if(clash){alert('這段已有畫線，請點選原畫線編輯，或另選範圍。');return}
if(note)a.note=$('dialog textarea').value;if(!db.marks.includes(a))db.marks.push(a);save();getSelection().removeAllRanges();render(true)}
function notes(){popup('<h2>我的標記</h2><small>進度與筆記只保存在這個瀏覽器。</small><input placeholder="搜尋課名、文字或筆記" oninput="filterNotes()"><label><input type="checkbox" style="width:auto" onchange="filterNotes()"> 只看有筆記的標記</label><div id="list"></div><div class="flex">'+btn('資料備份','backupPanel()')+btn('關閉','dlg.close()')+'</div>');filterNotes()}
function filterNotes(){let q=$('dialog input').value;$('#list').innerHTML=db.marks.filter(a=>(!$('dialog input[type=checkbox]').checked||a.note)&&[titles[a.t],a.title,a.text,a.note].join('').includes(q)).sort((a,b)=>a.t-b.t||a.n-b.n).map(a=>btn('<small>'+titles[a.t]+' · 第 '+(a.n+1)+' 課</small><br>'+esc(a.text)+'<br>'+esc(a.note),'jump('+a.uid+')','answer')).join('')||'<p>尚無標記。閱讀課程時，反白文字或點段落旁的筆記圖示即可新增。</p>'}
function jump(uid){let a=db.marks.find(b=>b.uid===uid);db.mode[a.t]=a.m;save();history.pushState(null,'',a.path);render();answers=a.answers||{};render(true);let el=$('#m'+uid);if(el){el.scrollIntoView({block:'center'});el.classList.add('flash');setTimeout(()=>el.classList.remove('flash'),1800)}else edit(uid)}
