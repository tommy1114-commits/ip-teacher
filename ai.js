// GitHub Pages 選用 AI 小老師：只傳送使用者問題與目前公開教材，不傳筆記或進度。
function openAITeacher() {
  const endpoint = String(window.IP_TEACHER_CONFIG?.aiEndpoint || '').trim();
  const article=l&&!stage&&typeof activeId==="function"?unitData[activeId()]:null;
  const lessonContext = l ? {
    topic: titles[t], title: article?.title||l.title, mode: m, lessonId: article?activeId():l.id,
    material: JSON.stringify(article||l).slice(0, 12000)
  } : {topic: titles[t] || '智慧財產權'};
  const label = lessonContext.title ? lessonContext.topic + ' · ' + lessonContext.title : lessonContext.topic;
  popup('<h2>智財 AI 小老師</h2><p class="ai-context">'+esc(label)+'</p>'+
    '<p><small>僅供台灣智財法學習。請勿輸入院內未公開專利、合約、營業秘密、個資或機密資訊。</small></p>'+
    (endpoint ? '<div id="ai-login"><label>AI 專用存取碼<input id="ai-code" type="password" autocomplete="off" maxlength="256" placeholder="由管理者提供"></label><label><input id="ai-remember" type="checkbox" style="width:auto;margin-right:6px">在這台裝置記住我</label><p><small>僅限私人裝置。共用此瀏覽器的人也能使用 AI。90 天未使用會失效。</small></p></div><div id="ai-device" hidden>已記住這台裝置　<button type="button" id="ai-forget">忘記此裝置</button></div>'+
    '<label>你的問題<textarea id="ai-question" maxlength="1500" placeholder="例如：請用實務案例說明本課觀念"></textarea></label>'+
    '<div class="ai-suggestions"><button type="button" data-question="用白話解釋目前主題的核心觀念">白話解釋</button><button type="button" data-question="給我一個假想的實務案例與分析">實務案例</button><button type="button" data-question="整理本課相關法條並指出哪些需要查證">相關法條</button></div>'+
    '<div id="ai-result" class="ai-result" role="status" aria-live="polite"></div><button type="button" id="ai-save" hidden>存成筆記</button><p id="ai-saved" role="status"></p><div class="flex"><button type="button" id="ai-send" class="on">詢問 AI</button>'+btn('關閉','dlg.close()')+'</div>'
    : '<div class="ai-result"><b>尚未啟用 AI 服務</b><p>既有教材、名詞庫與測驗不受影響。管理者完成 Worker 設定，並在 ai-config.js 填入端點後，即可使用 AI 問答。</p></div><div class="flex">'+btn('關閉','dlg.close()')+'</div>'));
  if (!endpoint) return;
  const question = $('#ai-question'), code = $('#ai-code'), send = $('#ai-send'), output = $('#ai-result');
  dlg.querySelectorAll('[data-question]').forEach(b => b.addEventListener('click', () => {question.value = b.dataset.question;question.focus()}));
  const storeButton=$('#ai-save'), notice=$('#ai-saved')
  const storageKey='ip-teacher-device:'+endpoint
  const remember=$('#ai-remember'),login=$('#ai-login'),device=$('#ai-device')
  function currentPass(){
    try{return localStorage.getItem(storageKey)||''}catch{return ''}
  }
  function showDevice(active){
    login.hidden=active
    device.hidden=!active
    code.value=''
    remember.checked=false
  }
  function forget(){
    try{localStorage.removeItem(storageKey)}catch{alert('無法清除通行證，請檢查瀏覽器設定。');return}
    showDevice(false)
    code.focus()
  }
  $('#ai-forget').onclick=forget
  showDevice(!!currentPass())
  send.onclick = async () => {
    storeButton.hidden=true
    storeButton.onclick=null
    notice.textContent=''
    const pass=device.hidden?'':currentPass()
    if(!device.hidden&&!pass)showDevice(false)
    const q=question.value.trim(), access=pass||code.value.trim()
    const persist=!!pass||remember.checked
    if (!q || !access) { output.textContent = '請輸入問題與 AI 專用存取碼。';return; }
    let url;
    try { url = new URL(endpoint); if(url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/ask') throw Error(); }
    catch {output.textContent = '管理者尚未設定有效的 HTTPS /ask 端點。';return;}
    // 不儲存存取碼。只有明確按下詢問才會傳送。
    send.disabled = true;output.textContent = '正在查詢…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const res = await fetch(url.href,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+access},body:JSON.stringify({question:q,context:lessonContext,remember:persist}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
      const data = await res.json().catch(() => ({}));
      if(res.status===401&&pass){
        if(currentPass()===pass)forget()
        else showDevice(!!currentPass())
        throw Error('裝置通行證已失效，請重新輸入存取碼。')
      }
      if(!res.ok) throw Error(data.error || 'AI 服務暫時無法使用（'+res.status+'）');
      if(typeof data.answer!=='string'||!data.answer.trim()){
        output.textContent='AI 未回傳文字，請稍後再試。'
        return
      }
      if(persist&&dlg.open&&send.isConnected&&((pass&&currentPass()===pass)||(!pass&&remember.checked))){
        if(typeof data.devicePass==='string'&&data.devicePass.startsWith('ip1.')){
          try{localStorage.setItem(storageKey,data.devicePass);showDevice(true)}
          catch{notice.textContent='此瀏覽器無法記住裝置，回答仍可閱讀。'}
        }else notice.textContent='尚未記住裝置，請確認 Worker 已更新。'
      }
      output.textContent=data.answer
      storeButton.hidden=false
      storeButton.disabled=false
      storeButton.textContent='存成筆記'
      storeButton.onclick=()=>{
        try{
          const id=saveAIEntry(label,q,data.answer)
          storeButton.disabled=true
          storeButton.textContent='已儲存 ✓'
          notice.innerHTML='已存到「我的標記」中的 AI 筆記。 '+btn('查看筆記','viewAIEntry('+id+')')
        }catch{notice.textContent='無法儲存，請先複製回答並檢查瀏覽器儲存空間。'}
      }
    } catch(e) {
      output.textContent = e.name==='AbortError' ? '請求逾時，請稍後重試。' : '無法取得回答：'+e.message;
    } finally {clearTimeout(timer);send.disabled=false;}
  };
}
