// 將目前瀏覽器的學習紀錄匯出/匯入；不會傳輸資料到網路。
function backupPanel() {
  popup('<h2>學習資料備份</h2><p>本網站的AI 問答筆記、閱讀與測驗進度、案例草稿、閱讀設定及標記只存在此瀏覽器。匯出後請私下保存，勿上傳公開 GitHub。</p><div class="flex">'+btn('匯出 JSON','exportLearning()','on')+'</div><label>選擇舊備份 JSON<input id="backup-file" type="file" accept=".json,application/json"></label><small>匯入會取代目前資料。舊 Sites 網域的資料請先依 DATA_MIGRATION.md 匯出。</small><div class="flex">'+btn('匯入備份','importLearning()','on')+btn('返回我的標記','notes()')+'</div>');
}
function exportLearning() {
  const blob = new Blob([JSON.stringify({...db,reading,reader:typeof prefs==="undefined"?undefined:prefs,aiNotes:aiEntries()},null,2)],{type:'application/json'});
  const a = document.createElement('a');a.href=URL.createObjectURL(blob);
  a.download='zhicai-learning-backup-'+new Date().toISOString().slice(0,10)+'.json';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function validateLearning(raw) {
  if(!raw || typeof raw!=='object' || !Array.isArray(raw.mode) || !raw.done || typeof raw.done!=='object' ||
    !Array.isArray(raw.marks) || !raw.draft || typeof raw.draft!=='object') throw Error('不是有效的智財小老師備份');
  const out={mode: (raw.mode.length>4?[0,1,2,3,4]:[0,1]).map(i=>raw.mode[i]==='pro'?'pro':'plain'),done:{},marks:[],draft:{},font:[-1,0,1].includes(raw.font)?raw.font:0};
  for(const [k,v] of Object.entries(raw.done)) {
    if(/^[014]-[0-7]$/.test(k) && courses[+k[0]]?.plain[+k[2]] && v===true) out.done[k]=true;
  }
  for(const [k,v] of Object.entries(raw.draft)) {
    if(/^[014]-[0-7]-(plain|pro)-case$/.test(k) && typeof v==='string') out.draft[k]=v.slice(0,50000);
  }
  const used = new Set();
  for(const a of raw.marks) {
    if(!a||!Number.isSafeInteger(a.uid)||a.uid<0||used.has(a.uid)||!Number.isInteger(a.t)||!Number.isInteger(a.n)||!['plain','pro'].includes(a.m)||
      typeof a.id!=='string'||!/^[a-zA-Z0-9]+$/.test(a.id)||typeof a.original!=='string'||typeof a.text!=='string'||
      !Number.isInteger(a.start)||!Number.isInteger(a.end)||a.start<0||a.end<=a.start||a.end>a.original.length||a.original.slice(a.start,a.end)!==a.text) throw Error('備份內有無效的標記');
    const lesson=courses[a.t]?.[a.m]?.[a.n];
    if(!lesson || typeof a.path!=='string' || !(typeof chapterParts==='function'&&a.path.startsWith('#'+a.t+'/'+a.n+'?lesson=')&&chapterParts(a.t+'-'+a.n).some(id=>'#'+subPath(id)===a.path))&&!/^#[014]\/[0-7](\/(case(\/show)?|extra|quiz))?$/.test(a.path)) throw Error('備份內有無效的課程路徑');
    const [,pt,pn,stage]=a.path.match(/^#(\d)\/(\d)(?:\/([^/]+))?/);
    if(+pt!==a.t||+pn!==a.n|| (stage==='extra'&&!courses[a.t].extra[a.n]) ||a.key!==[a.t,a.n,a.m,stage].join('-')) throw Error('備份內課程位置不一致');
    const ans={};for(const [k,v] of Object.entries(a.answers||{})) if(/^\d{1,2}$/.test(k)&&typeof v==='string'&&/^[A-Za-z0-9]{1,5}$/.test(v)) ans[k]=v;
    out.marks.push({uid:a.uid,id:a.id,start:a.start,end:a.end,original:a.original,text:a.text,key:a.key,path:a.path,t:a.t,n:a.n,m:a.m,title:a.path.includes("?lesson=")?unitData[chapterParts(a.t+"-"+a.n)[Number(a.path.at(-1))-1]].title:lesson.title,note:typeof a.note==='string'?a.note.slice(0,50000):'',answers:ans});
    used.add(a.uid);
  }
  return out;
}
async function importLearning(){
  const file=$('#backup-file')?.files?.[0];
  if(!file){alert('請先選擇 JSON 備份。');return;}
  if(file.size>5*1024*1024){alert('備份過大（上限 5 MB）。');return;}
  try {
    const raw=JSON.parse(await file.text()); const data=validateLearning(raw); const restored=cleanReading(raw.reading);
    const incoming=raw.aiNotes===undefined?null:validateAIEntries(raw.aiNotes)
    if(!confirm(incoming?'匯入會取代現有學習紀錄，包含 AI 筆記。確定匯入？':'此備份不含 AI 筆記，現有 AI 筆記會保留。確定取代其他學習紀錄？'))return;
    // 先寫入成功，才更新目前記憶體狀態。
    const changes=[[readingKey,restored],['zhicai1',data]]
    if(incoming)changes.push([aiStorage,incoming])
    const restoredReader=raw.reader&&typeof cleanReaderV==="function"?cleanReaderV(raw.reader):null
    if(restoredReader)changes.push([readerKey,restoredReader])
    const prior=[]
    try{
      for(const [k,v] of changes){
        const old=localStorage.getItem(k)
        localStorage.setItem(k,JSON.stringify(v))
        prior.push([k,old])
      }
    }catch(error){
      for(const [k,v] of prior.reverse())v===null?localStorage.removeItem(k):localStorage.setItem(k,v)
      throw error
    }
    if(restoredReader){prefs=restoredReader;appearance()}
    reading=restored;db=data;apply();render();notes();
    alert('匯入完成。');
  } catch(e){alert('匯入失敗：'+e.message);}
}
