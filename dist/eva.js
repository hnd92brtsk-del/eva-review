const rules=[
  [
    {stage:1,title:'Провести первичный созвон',days:0,time:'11:00',kind:0},
    {stage:3,title:'Уточнить статус проверки СБ',days:2,time:'10:00',kind:2},
    {stage:4,title:'Отправить оффер',days:0,time:'14:00',kind:1}
  ],
  [{stage:1,title:'Уточнить график смен',days:1,time:'12:00',kind:0}],
  [{stage:6,title:'Подтвердить дату выезда',days:1,time:'09:00',kind:0}]
]
let nextRule=1
for(const rule of rules.flat())rule.id=nextRule++
let pending=[]
let toastTimer
function notifyUser(message){
  $('#toast').textContent=message
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('#toast').textContent='',4500)
}
function ruleRow(rule){
  const row=document.createElement('div')
  row.className='rule'
  row.dataset.id=rule.id??nextRule++
  row.innerHTML=`<label class="wide">Задача<input name="title" value="${escapeHTML(rule.title)}" required pattern=".*\\S.*" maxlength="160"></label>
    ${select('kind','Тип',kinds,rule.kind)}
    ${field('days','Задержка, дней',rule.days,'number','min="0" max="365" required')}
    ${field('time','Время задачи',rule.time,'time','required')}
    ${btn('Удалить','this.parentElement.remove()','','danger')}`
  return row
}
function applyRules(entry){
  pending=pending.filter(t=>t.entry!==entry)
  if(people[entry.person]?.archive)return
  const templates=rules[jobs[entry.job].firm]||[]
  let created=0,scheduled=0
  for(const rule of templates){
    if(rule.stage!==entry.stage)continue
    if(tasks.some(t=>t.entry===entry&&!t.finished&&t.rule?.id===rule.id))continue
    const task={scope:jobs[entry.job].firm,entry,rule,title:rule.title,kind:rule.kind,time:rule.time,date:localDay(rule.days),finished:''}
    if(rule.days){
      pending.push(task)
      scheduled++
    }else{
      tasks.push(task)
      created++
    }
  }
  if(created||scheduled)notifyUser('Задач создано · '+created+'   /   Отложено · '+scheduled)
}
function releaseTasks(){
  const today=localDay()
  const ready=pending.filter(t=>t.date<=today)
  tasks.push(...ready)
  pending=pending.filter(t=>t.date>today)
  return ready.filter(t=>t.scope===firm).length
}
let displayedDate=localDay()
function syncDay(){
  const today=localDay()
  if(today===displayedDate)return
  displayedDate=today
  const created=releaseTasks()
  if(page===dayPage&&!document.body.classList.contains('locked'))showDay()
  notifyUser(dateLabel(today)+' · Создано задач по правилам — '+created)
}
function advanceDay(){
  demoOffset++
  syncDay()
}
setInterval(syncDay,30000)
document.addEventListener('visibilitychange',syncDay)
function scheduledFor(entry){
  return pending.filter(t=>t.entry===entry).map(t=>`<p>Создание ${dateLabel(t.date)} · ${escapeHTML(t.title)}</p>`).join('')
}
function pendingPanel(){
  const visible=pending.filter(t=>t.scope===firm)
  if(!visible.length)return ''
  return `<div class="panel"><h2>Ожидают создания</h2>${visible.sort((a,b)=>a.date.localeCompare(b.date)).map(t=>`<button class="upcoming" onclick="detail(${entries.indexOf(t.entry)})"><time>${dateLabel(t.date)}</time><span>${escapeHTML(t.title)}<small>${escapeHTML(people[t.entry.person].name)}</small></span></button>`).join('')}</div>`
}
const menuBox=$('#menu')
const targets='[data-person],[data-entry],[data-task],[data-base],[data-stage]'
function more(){
  return '<button type="button" class="more" aria-label="Действия" onclick="event.stopPropagation();openMenu(this)">⋯</button>'
}
function openMenu(target,event){
  const item=target.closest(targets)
  const {entry,task,base,stage}=item.dataset
  const actions=[]
  function action(label,run){
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=()=>{
      menuBox.hidden=true
      run()
    }
    actions.push(button)
  }
  if(item.dataset.person!==undefined){
    const id=Number(item.dataset.person)
    action('Изменить кандидата',()=>editPerson(id))
    action('Создать копию',()=>editPerson(-1,undefined,people[id]))
    action('Удалить кандидата',()=>removePerson(id))
  }else if(entry!==undefined){
    const id=Number(entry),person=entries[id].person
    action('Открыть отклик',()=>detail(id))
    action('Путь кандидата',()=>journey(id))
    action('Изменить кандидата',()=>editPerson(person))
    action('Добавить задачу',()=>editTask(-1,false,id))
    action('Сменить этап',()=>changeStage(id))
    action('Создать копию',()=>editPerson(-1,undefined,people[person]))
    action('Удалить кандидата',()=>removePerson(person))
  }else if(task!==undefined){
    const id=Number(task),t=tasks[id]
    action(t.finished?'Вернуть в работу':'Выполнить',()=>toggleTask(id))
    action('Изменить',()=>editTask(id))
    if(!t.finished)action('Перенести',()=>editTask(id,true))
    if(t.entry)action('Открыть отклик',()=>detail(entries.indexOf(t.entry)))
    action('Удалить задачу',()=>{
      if(confirm('Удалить задачу?')){
        tasks.splice(id,1)
        showDay()
      }
    })
  }else if(base!==undefined){
    const id=Number(base)
    action('Изменить',()=>editBase(id))
    action('Открыть воронку',()=>openGroup(id))
    if(page===2)action('Подобрать кандидатов',()=>match(id))
    action('Этапы и автозадачи',()=>rulesEditor(page===2?jobs[id].firm:id))
  }else{
    action('Добавить кандидата',()=>editPerson(-1,Number(stage)))
    action('Настроить воронку',()=>rulesEditor(firm,Number(stage)))
  }
  menuBox.replaceChildren(...actions)
  menuBox.hidden=false
  const rect=target.getBoundingClientRect()
  menuBox.style.left=Math.max(0,Math.min(event?.clientX??rect.left,innerWidth-menuBox.offsetWidth-8))+'px'
  menuBox.style.top=Math.max(0,Math.min(event?.clientY??rect.bottom,innerHeight-menuBox.offsetHeight-8))+'px'
  actions[0].focus({preventScroll:true})
}
function changeStage(id){
  const entry=entries[id]
  if(!inScope(entry))return
  modal('Сменить этап · '+people[entry.person].name,`<label>Этап<select name="stage">${stageOptions(entry.stage,entry.skip)}</select></label>`,data=>{
    move(id,Number(data.stage))
    done()
  })
}
document.addEventListener('contextmenu',event=>{
  if(!event.target.closest(targets)){
    menuBox.hidden=true
    return
  }
  event.preventDefault()
  openMenu(event.target,event)
})
document.addEventListener('pointerdown',event=>{
  if(!menuBox.contains(event.target))menuBox.hidden=true
})
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')menuBox.hidden=true
})
document.addEventListener('scroll',()=>menuBox.hidden=true,true)
$('#signin').onsubmit=event=>{
  event.preventDefault()
  const data=new FormData(event.target)
  if(data.get('username')!=='demo'||data.get('pass')!=='demo'){
    $('#hint').textContent='Для входа в демо используйте demo / demo'
    return
  }
  document.body.classList.remove('locked')
  dayFilter='plan'
  syncDay()
  render(dayPage)
}
function logout(){
  closeFinder()
  document.body.classList.add('locked')
  document.title='EvaProject · Вход'
  $('#signin').reset()
  $('#content').replaceChildren()
  $('#toast').textContent=''
}
