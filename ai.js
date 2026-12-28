// GitHub Pages 選用 AI 小老師：只傳送使用者問題與目前公開教材，不傳筆記或進度。
function openAITeacher() {
  const endpoint = String(window.IP_TEACHER_CONFIG?.aiEndpoint || '').trim();
  const lessonContext = l ? {
    topic: titles[t], title: l.title, mode: m, lessonId: l.id,
    material: JSON.stringify(l).slice(0, 12000)
  } : {topic: titles[t] || '智慧財產權'};
  const label = lessonContext.title ? lessonContext.topic + ' · ' + lessonContext.title : lessonContext.topic;
  popup('<h2>智財 AI 小老師</h2><p class="ai-context">'+esc(label)+'</p>'+
    '<p><small>僅供台灣智財法學習。請勿輸入院內未公開專利、合約、營業秘密、個資或機密資訊。</small></p>'+
    (endpoint ? '<label>AI 專用存取碼<input id="ai-code" type="password" autocomplete="off" maxlength="256" placeholder="由管理者提供"></label>'+
    '<label>你的問題<textarea id="ai-question" maxlength="1500" placeholder="例如：請用實務案例說明本課觀念"></textarea></label>'+
    '<div class="ai-suggestions"><button type="button" data-question="用白話解釋目前主題的核心觀念">白話解釋</button><button type="button" data-question="給我一個假想的實務案例與分析">實務案例</button><button type="button" data-question="整理本課相關法條並指出哪些需要查證">相關法條</button></div>'+
    '<div id="ai-result" class="ai-result" role="status" aria-live="polite"></div><div class="flex"><button type="button" id="ai-send" class="on">詢問 AI</button>'+btn('關閉','dlg.close()')+'</div>'
    : '<div class="ai-result"><b>尚未啟用 AI 服務</b><p>既有教材、名詞庫與測驗不受影響。管理者完成 Worker 設定，並在 ai-config.js 填入端點後，即可使用 AI 問答。</p></div><div class="flex">'+btn('關閉','dlg.close()')+'</div>'));
  if (!endpoint) return;
  const question = $('#ai-question'), code = $('#ai-code'), send = $('#ai-send'), output = $('#ai-result');
  dlg.querySelectorAll('[data-question]').forEach(b => b.addEventListener('click', () => {question.value = b.dataset.question;question.focus()}));
  send.onclick = async () => {
    const q = question.value.trim(), access = code.value.trim();
    if (!q || !access) { output.textContent = '請輸入問題與 AI 專用存取碼。';return; }
    let url;
    try { url = new URL(endpoint); if(url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/ask') throw Error(); }
    catch {output.textContent = '管理者尚未設定有效的 HTTPS /ask 端點。';return;}
    // 不儲存存取碼。只有明確按下詢問才會傳送。
    send.disabled = true;output.textContent = '正在查詢…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);
    try {
      const res = await fetch(url.href,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+access},body:JSON.stringify({question:q,context:lessonContext}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
      const data = await res.json().catch(() => ({}));
      if(!res.ok) throw Error(data.error || 'AI 服務暫時無法使用（'+res.status+'）');
      output.textContent = typeof data.answer==='string' ? data.answer : 'AI 未回傳文字，請稍後再試。';
    } catch(e) {
      output.textContent = e.name==='AbortError' ? '請求逾時，請稍後重試。' : '無法取得回答：'+e.message;
    } finally {clearTimeout(timer);send.disabled=false;}
  };
}
