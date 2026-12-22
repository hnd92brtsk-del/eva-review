const speechEngine=window.SpeechRecognition||window.webkitSpeechRecognition
const dictationTarget='textarea,input:not([type]),input[type=text],input[type=search],input[type=tel],input[type=email],input[type=url]'
let recording
let browserSpeechApproved=false
const microphoneIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6"/></svg>'
const speechStatus=document.createElement('div')
speechStatus.className='speechStatus'
speechStatus.hidden=true
speechStatus.setAttribute('role','status')
let speechTimer
function placeSpeechStatus(message,input){
  clearTimeout(speechTimer)
  const dialog=input.closest('dialog')
  ;(dialog||document.body).append(speechStatus)
  speechStatus.textContent=message
  speechStatus.hidden=false
  speechTimer=setTimeout(()=>speechStatus.hidden=true,4500)
}
function enableDictation(){
  for(const input of document.querySelectorAll(dictationTarget)){
    if(input.closest('#login,.dictation')||input.disabled||input.readOnly)continue
    const wrap=document.createElement('span')
    wrap.className='dictation'
    input.before(wrap)
    wrap.append(input)
    const button=document.createElement('button')
    button.type='button'
    button.className='mic'
    button.title='Диктовать'
    button.setAttribute('aria-label','Диктовать')
    button.setAttribute('aria-pressed','false')
    button.innerHTML=microphoneIcon
    button.onclick=()=>startDictation(input,button)
    wrap.append(button)
  }
  if(recording&&!speechFieldActive(recording.input))recording.engine.abort()
}
function speechFieldActive(input){
  return input.isConnected&&!document.body.classList.contains('locked')&&(!input.closest('dialog')||input.closest('dialog').open)
}
async function startDictation(input,button){
  if(recording?.button===button){
    recording.engine.stop()
    return
  }
  if(recording)recording.engine.abort()
  if(!speechEngine){
    placeSpeechStatus('Диктовка недоступна в этом браузере.',input)
    return
  }
  const engine=new speechEngine()
  const session={engine,button,input}
  recording=session
  engine.lang='ru-RU'
  const selection=[input.selectionStart,input.selectionEnd]
  const localSupported=typeof speechEngine.available==='function'&&'processLocally' in engine
  if(localSupported){
    try{engine.processLocally=await speechEngine.available({langs:['ru-RU'],processLocally:true})==='available'}
    catch{engine.processLocally=false}
  }
  if(recording!==session||!speechFieldActive(input)){
    if(recording===session)recording=null
    return
  }
  if(!engine.processLocally&&!browserSpeechApproved){
    browserSpeechApproved=confirm('Для диктовки браузер может отправить аудио в свой сервис. Продолжить с вымышленными данными?')
    if(!browserSpeechApproved){recording=null;return}
  }
  let error=false
  engine.onstart=()=>{
    button.setAttribute('aria-pressed','true')
    button.title='Остановить диктовку'
    placeSpeechStatus('Слушаю…',input)
  }
  engine.onresult=event=>{
    if(recording!==session||!speechFieldActive(input))return
    const result=event.results[event.resultIndex][0].transcript.trim()
    if(!result)return
    const [start,end]=selection
    if(start===null)input.value=[input.value,result].filter(Boolean).join(' ')
    else{
      const before=input.value.slice(0,start)
      const after=input.value.slice(end)
      const insertion=(before&&!/\s$/.test(before)?' ':'')+result+(after&&!/^\s/.test(after)?' ':'')
      input.setRangeText(insertion,start,end,'end')
    }
    input.dispatchEvent(new Event('input',{bubbles:true}))
  }
  engine.onerror=event=>{
    if(recording!==session)return
    error=true
    const messages={'not-allowed':'Разрешите браузеру доступ к микрофону.', 'no-speech':'Речь не распознана. Попробуйте ещё раз.', network:'Сервис диктовки недоступен.'}
    placeSpeechStatus(messages[event.error]||'Диктовка прервана.',input)
  }
  engine.onend=()=>{
    button.setAttribute('aria-pressed','false')
    button.title='Диктовать'
    if(recording!==session)return
    recording=null
    if(!error&&speechFieldActive(input))placeSpeechStatus('Диктовка завершена.',input)
  }
  try{engine.start()}
  catch{recording=null;placeSpeechStatus('Не удалось запустить диктовку.',input)}
}
new MutationObserver(enableDictation).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','class']})
enableDictation()
