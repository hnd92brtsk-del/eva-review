Object.assign(paths,{
  calendar:'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18 M7 14h2 M12 14h2 M7 17h2',
  call:'M4 3h4l2 5-3 3q2 4 6 6l3-3 5 2v4Q5 23 3 4z',
  paper:'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h4',
  check:'M5 12l5 5L20 6',
  delay:'M21 12a9 9 0 1 1-3-7l3 3 M21 3v5h-5 M12 7v5l3 2'
})
const kinds=['Звонок','Документы','Согласование','Встреча','Другое']
const marks=['call','paper','people','calendar','job']
let demoOffset=0
function localDay(offset=0){
  const date=new Date()
  date.setDate(date.getDate()+offset+demoOffset)
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}
function dateLabel(date){
  return new Date(date+'T12:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'})
}
let tasks=[
  [0,0,'10:00',0,'Обсудить вакансию'],
  [3,0,'14:00',1,'Запросить резюме'],
  [12,1,'10:30',2,'Уточнить статус проверки СБ'],
  [11,-1,'16:30',2,'Уточнить статус проверки СБ'],
  [4,0,'09:00',0,'Обсудить график смен',true],
  [9,0,'09:30',2,'Согласовать интервью',true],
  [5,0,'10:00',0,'Провести первичный созвон'],
  [6,0,'11:30',1,'Запросить обновлённое резюме'],
  [8,0,'13:00',3,'Собеседование с руководителем'],
  [14,0,'15:00',0,'Обсудить условия оффера'],
  [17,0,'16:30',4,'Подтвердить дату выезда'],
  [18,1,'09:00',0,'Проверить выход на работу'],
  [10,1,'11:00',2,'Получить обратную связь'],
  [15,1,'14:00',1,'Подготовить оффер'],
  [1,2,'10:00',0,'Обсудить вакансию']
].map(([index,offset,time,kind,title,complete])=>({
  scope:jobs[entries[index].job].firm,entry:entries[index],date:localDay(offset),time,kind,title,finished:complete?localDay():''
}))
let dayFilter='plan'
function orderedTasks(){
  return tasks.filter(t=>t.scope===firm&&(t.finished||!people[t.entry?.person]?.archive)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
}
function toggleTask(id){
  const task=tasks[id]
  if(task?.scope!==firm)return
  task.finished=task.finished?'':localDay()
  showDay()
}
function taskRow(task,compact=false){
  const id=tasks.indexOf(task)
  const entry=task.entry
  const name=entry?escapeHTML(people[entry.person].name):''
  const title=escapeHTML(task.title)
  const late=task.date<localDay()&&!task.finished
  if(compact)return `<button class="upcoming" data-task="${id}" onclick="editTask(${id})"><time>${task.time}</time><span>${title}<small>${name}</small></span></button>`
  return `<div data-task="${id}" class="task ${late?'late':''}">
    <button class="finish" aria-label="${task.finished?'Вернуть в работу':'Выполнить'} · ${title}" aria-pressed="${!!task.finished}" onclick="toggleTask(${id})">${task.finished?icon('check'):''}</button>
    <time>${task.time}${task.date===localDay()?'':'<small>'+dateLabel(task.date)+'</small>'}</time>
    <span class="kind k${task.kind}" title="${kinds[task.kind]}">${icon(marks[task.kind])}</span>
    <div><button class="taskTitle" onclick="editTask(${id})">${title}</button>
    ${entry?`<div class="context"><button onclick="detail(${entries.indexOf(entry)})">${name}</button><small> · ${escapeHTML(jobLabel(jobs[entry.job]))}</small></div>`:'<small>'+kinds[task.kind]+'</small>'}</div>
    <div class="row taskActions">${task.finished?'':btn('Перенести','editTask('+id+',true)','delay','delay')}${more()}</div></div>`
}
function showDay(){
  const today=localDay()
  const date=new Date(today+'T12:00').toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'})
  const all=orderedTasks()
  const open=all.filter(t=>!t.finished)
  const late=open.filter(t=>t.date<today)
  const due=open.filter(t=>t.date===today)
  const later=open.filter(t=>t.date>today)
  const tomorrow=later.filter(t=>t.date===localDay(1))
  const finished=all.filter(t=>t.finished)
  const completed=finished.filter(t=>t.finished===today).length
  const total=completed+due.length+late.length
  const percent=total?Math.round(completed*100/total):0
  $('section').innerHTML=`<div class="row dayHeading"><h1>Мой день</h1><span>${date}</span></div>${btn('Добавить задачу','editTask()','plus','primary')}`
  const tab=(key,label,n)=>btn(label+' '+count(n),`dayFilter='${key}';showDay()`,'',dayFilter===key?'active':'')
  function group(title,items,cls=''){
    if(!items.length)return ''
    return `<div class="taskGroup ${cls}"><h3 class="row">${title} ${count(items.length)}</h3>${items.map(t=>taskRow(t)).join('')}</div>`
  }
  const groups={
    plan:group('Просрочено',late,'overdue')+group('Сегодня',due),
    later:group('Завтра',tomorrow)+group('Позже',later.filter(t=>t.date>localDay(1))),
    done:group('Выполнено',finished)
  }
  $('#content').innerHTML=`<div class="dayLayout"><div class="panel agenda">
    <div class="dayTabs">${tab('plan','План на день',late.length+due.length)}${tab('later','Предстоящие',later.length)}${tab('done','Выполненные',finished.length)}</div>
    ${groups[dayFilter]||'<p class="empty">'+(dayFilter==='plan'?'На сегодня всё выполнено':'Здесь пока нет задач')+'</p>'}
    </div><div class="sidebar">${pendingPanel()}
    <div class="panel"><h2>Прогресс дня</h2><div class="progress"><div class="ring" style="--progress:${percent}%"><b>${percent}%</b></div>
    <div><h2>${completed} из ${total}</h2><small>Задач выполнено</small></div></div>
    <div class="between"><span>Осталось сегодня</span><b>${due.length}</b></div><div class="between danger"><span>Просрочено</span><b>${late.length}</b></div></div>
    <div class="panel"><div class="between"><h2>Завтра</h2><small>${dateLabel(localDay(1))}</small></div>
    ${tomorrow.map(t=>taskRow(t,true)).join('')||'<p>Свободный день</p>'}
    ${btn('Все предстоящие', "dayFilter='later';showDay()", 'right','allLater')}</div></div></div>`
}
function entryTasks(entry){
  const items=orderedTasks().filter(t=>t.entry===entry&&!t.finished)
  return `<div class="entryTasks"><div class="between"><h3>Задачи по отклику ${count(items.length)}</h3>${btn('Задача','editTask(-1,false,'+entries.indexOf(entry)+')','plus')}</div>
  ${scheduledFor(entry)}${items.map(t=>btn(dateLabel(t.date)+' · '+t.time+' · '+escapeHTML(t.title),'editTask('+tasks.indexOf(t)+')','clock')).join('')}</div>`
}
function editTask(id=-1,reschedule=false,entryId=-1){
  const task=tasks[id]
  if(id>=0&&task?.scope!==firm)return
  if(entryId>=0&&!inScope(entries[entryId]))return
  const originalEntry=task?.entry||entries[entryId]
  const selected=task?entries.indexOf(task.entry):entryId
  const popup=document.createElement('dialog')
  document.body.append(popup)
  const choices=entries.filter(e=>inScope(e)&&(!people[e.person].archive||e===originalEntry)).map(e=>{
    const index=entries.indexOf(e)
    return `<option value="${index}" ${index===selected?'selected':''}>${escapeHTML(people[e.person].name+' · '+jobLabel(jobs[e.job]))}</option>`
  }).join('')
  popup.innerHTML=`<form><div class="between"><h2>${reschedule?'Перенести задачу':task?'Изменить задачу':'Новая задача'}</h2><button type="button" class="close">✕</button></div>
    <div class="fields"><label class="wide">Задача<input name="title" value="${escapeHTML(task?.title)}" required pattern=".*\\S.*" maxlength="160" placeholder="Например, уточнить дату выхода"></label>
    <label class="wide">Кандидат и вакансия<select name="entry"><option value="-1">Без привязки</option>${choices}</select></label>
    ${select('kind','Тип задачи',kinds,task?.kind??0)}
    <div class="row">${btn('Сегодня',"this.form.elements.date.value=localDay()")}${btn('Завтра',"this.form.elements.date.value=localDay(1)")}</div>
    ${field('date','Дата',task?.date||localDay(),'date','required')}${field('time','Время',task?.time||'10:00','time','required')}
    <label class="wide">Комментарий<textarea name="note">${escapeHTML(task?.note)}</textarea></label></div>
    <div class="between"><button class="primary">${reschedule?'Перенести':'Сохранить'}</button>${task?'<button type="button" class="danger">Удалить задачу</button>':''}</div></form>`
  popup.onclose=()=>popup.remove()
  popup.querySelector('.close').onclick=()=>popup.close()
  function refresh(){
    popup.close()
    if(dialog.open&&originalEntry)form.querySelector('.entryTasks').outerHTML=entryTasks(originalEntry)
    if(page===dayPage)showDay()
  }
  if(task)popup.querySelector('.danger').onclick=()=>{
    if(!confirm('Удалить задачу?'))return
    tasks.splice(id,1)
    refresh()
  }
  popup.querySelector('form').onsubmit=event=>{
    event.preventDefault()
    const data=Object.fromEntries(new FormData(event.target))
    data.scope=firm
    if(data.entry!=='-1'&&!inScope(entries[data.entry]))return
    data.entry=entries[data.entry]
    data.kind=Number(data.kind)
    if(task)Object.assign(task,data)
    else tasks.push({...data,finished:''})
    dayFilter=task?.finished?'done':data.date>localDay()?'later':'plan'
    refresh()
  }
  popup.showModal()
}
