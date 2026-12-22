const $ = selector => document.querySelector(selector)
const escapeHTML = value => String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths = {
  board:'M3 4h18v16H3z M9 4v16 M15 4v16',
  people:'M15 21v-2a6 5 0 0 0-12 0v2 M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M17 4q6 4 0 7 M18 15q4 1 3 6',
  job:'M2 7h20v14H2z M8 7V3h8v4 M2 12q10 5 20 0 M12 13v3',
  firm:'M4 21V3h11v18 M15 9h5v12 M2 21h20 M8 7h3 M8 11h3 M8 15h3',
  spark:'M10 4q1 8 9 9-8 1-9 9-1-8-9-9 8-1 9-9 M19 2v6 M16 5h6',
  plus:'M12 4v16 M4 12h16', list:'M4 6h16 M4 12h16 M4 18h16',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M16 16l6 6',
  pin:'M12 22S4 14 4 9a8 8 0 1 1 16 0q0 5-8 13 M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
  left:'M15 6l-6 6 6 6',right:'M9 6l6 6-6 6'
}
const icon = key => key ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>` : ''
const btn = (label,action,key='',cls='') => `<button type="button" class="${cls}" onclick="${action}">${icon(key)}${label}</button>`
const pages = ['Подбор','Кандидаты','Вакансии','Заказчики','Автоматизация','Мой день','Помощь','Дашборды']
const metricsPage=pages.indexOf('Дашборды')
const helpPage=pages.indexOf('Помощь')
const dayPage = pages.indexOf('Мой день')
const pageIcons = ['board','people','job','firm','spark','calendar']
const defaultStages = ['Не начат','Созвон / мессенджер','Согласование с руководителем','Согласование с СБ','Оффер','Медосмотр','Билеты','Трудоустройство']
function defaultPipeline(){
  return defaultStages.map((name,id)=>({id,name,hired:name==='Трудоустройство'}))
}
let nextStage=defaultStages.length
const firms = ['СеверСтрой','Вектор','УралПром'].map((name,i)=>({name,date:'2026-03-1'+i,note:'',pipeline:defaultPipeline()}))
const jobs = ['Инженер ПТО','Электромонтажник','Машинист крана','Инженер ПТО'].map((name,i)=>({name,firm:[0,1,2,2][i],min:[3,2,5,4][i]}))
const reserve=-1
const people = []
const entries = []
function assign(person,job,stage,days=0,seed=false){
  const owner=jobs[job]?.firm
  if(owner===undefined||people[person]?.scope!==owner||(!seed&&owner!==firm))return
  if(entries.some(e=>e.person===person&&e.job===job))return
  const pipeline=firms[owner].pipeline
  const current=stage===undefined?pipeline[0]:pipeline.find(s=>s.id===stage)
  if(!current)return
  const entry={person,job,stage:current.id,days,skip:[],files:{},archivedFiles:[],history:[current.name],visited:[current.id],start:'',end:''}
  entries.push(entry)
  if(!seed)applyRules(entry)
}
const names = ['Алексей Смирнов','Мария Орлова','Денис Козлов','Анна Белова','Илья Волков','Михаил Соколов','Елена Морозова','Артём Лебедев','Виктор Попов','Ольга Фомина','Андрей Петров','Ирина Васильева','Максим Новиков','Сергей Егоров','Павел Крылов','Кирилл Зайцев','Олег Миронов','Дарья Котова','Игорь Белов','Роман Никитин']
names.forEach((name,i)=>{
  const job = [0,3,1,0,2,1,3,2,1,0,2,3][i%12]
  people.push({name,scope:jobs[job].firm,role:jobs[job].name,city:['Казань','Москва','Уфа','Самара','Пермь','Тюмень','Омск'][i%7],years:[5,2,7,4,8,3,6][i%7],source:['hh.ru','Авито','Вручную','hh.ru','Авито'][i%5]})
  assign(i,job,[0,0,0,0,1,1,1,1,2,2,2,3,3,3,4,4,5,6,7,7][i],i%5,true)
})
let page=dayPage, list=false, query='', firm=0, job='', dragId
people.push({scope:reserve,name:'Софья Ларина',role:'Инженер ПТО',city:'Томск',years:5,source:'Вручную'})
const dialog=$('dialog'), form=$('form')
const jobLabel = j => j.name+' · '+firms[j.firm].name
const options = (items,selected) => items.map((item,i)=>`<option value="${i}" ${String(i)===String(selected)?'selected':''}>${escapeHTML(item)}</option>`).join('')
const count = n=>`<span class="count">${n}</span>`
const scopeName=()=>firm===reserve?'Кадровый резерв':firms[firm].name
const inScope=entry=>entry && people[entry.person]?.scope===firm && jobs[entry.job]?.firm===firm
const scopeJobs=()=>jobs.filter(j=>j.firm===firm)
function jobOptions(selected){
  return scopeJobs().map(j=>{
    const id=jobs.indexOf(j)
    return `<option value="${id}" ${String(id)===String(selected)?'selected':''}>${escapeHTML(j.name)}</option>`
  }).join('')
}
function stageOptions(selected,excluded=[]){
  return firms[firm].pipeline.filter(s=>!excluded.includes(s.id)).map(s=>
    `<option value="${s.id}" ${s.id===selected?'selected':''}>${escapeHTML(s.name)}</option>`
  ).join('')
}
function switchScope(index,next=page,selectedJob=''){
  if(index!==reserve&&!firms[index])return
  firm=index
  candidateMode='active'
  candidateOffset=0
  candidateCity=candidateRole=''
  dragId=null
  query=job=''
  dayFilter='plan'
  menuBox.hidden=true
  menuBox.replaceChildren()
  form.replaceChildren()
  $('#toast').textContent=''
  if(firm===reserve&&[0,2,3].includes(next))next=1
  if(page===3&&next===3)next=0
  render(next)
  if(selectedJob!==''){
    job=String(selectedJob)
    render()
  }
}
function render(next=page){
  closeFinder()
  if(page!==next)query=job=''
  if(job!==''&&jobs[job]?.firm!==firm)job=''
  page=next
  document.title='EvaProject · '+pages[page]
  $('#scope').innerHTML=options(firms.map(f=>f.name),firm)+`<option value="-1" ${firm===reserve?'selected':''}>Кадровый резерв</option>`
  $('nav').innerHTML=[dayPage,0,1,2,3,4,metricsPage,helpPage].map(i=>btn(pages[i],`render(${i})`,pageIcons[i],i===page?'active':'')).join('')
  if(page===metricsPage)return showMetrics()
  if(page===helpPage)return showGuide()
  if(page===dayPage)return showDay()
  const restricted=firm===reserve&&(page===0||page===2)
  let actions=''
  if(page<2&&firm!==reserve){
    if(page===0)actions+=btn('Настроить воронку','rulesEditor(firm)')
    if(scopeJobs().length)actions+=btn('Автоподбор','match()','spark')
  }
  if(page<2&&!restricted&&(firm===reserve||scopeJobs().length))actions+=btn('Добавить кандидата','editPerson()','plus','primary')
  if((page===2&&!restricted)||page===3)actions+=btn(page===2?'Добавить вакансию':'Добавить заказчика','editBase()','plus','primary')
  $('section').innerHTML=`<h1>${page===1&&firm===reserve?'Кадровый резерв':pages[page]}</h1><div class="row actions">${actions}</div>`
  if(restricted){
    $('#content').innerHTML='<div class="panel"><p>Для работы с вакансиями и воронкой выберите базу заказчика.</p>'+btn('К списку заказчиков','render(3)')+'</div>'
  }else if(page<2){
    $('#content').innerHTML=`<div class="row toolbar"><div class="search">${icon('search')}<input type="search" aria-label="Поиск" placeholder="Поиск кандидатов…" value="${escapeHTML(query)}" oninput="query=this.value;candidateOffset=0;results()"></div>
    ${firm===reserve?'':`<select aria-label="Вакансия" onchange="job=this.value;candidateOffset=0;results()"><option value="">Все вакансии</option>${jobOptions(job)}</select>`}
    ${page?'':`<div class="tabs">${btn('Доска','list=false;render()','board',list?'':'active')}${btn('Список','list=true;render()','list',list?'active':'')}</div>`}</div><div id="results"></div>`
    if(page===1)$('#content .toolbar').insertAdjacentHTML('beforeend',candidateFilters())
    results()
  }else if(page===4){
    $('#content').innerHTML=`<div class="grid"><div class="panel"><h2>Импорт резюме</h2><p>Демо · hh.ru, Авито, SuperJob</p>${btn('Вставить ссылку','demo(false)','job')}</div><div class="panel"><h2>Чат-бот</h2><p>Демо · фото или PDF резюме</p>${btn('Открыть чат','demo(true)','spark')}</div></div>`
    $('#content .grid').insertAdjacentHTML('beforeend',`<div class="panel"><h2>Разбор документов</h2><p>Пакетная загрузка, проверка и привязка к отклику</p>${btn('Открыть разбор','documentInbox()','paper')}</div>`)
  }else{
    $('#content').innerHTML='<div class="grid">'+(page===2?jobs:firms).map((item,i)=>{
      if(page===2&&item.firm!==firm)return ''
      const pipeline=firms[page===2?item.firm:i].pipeline
      const group=entries.filter(e=>page===2?e.job===i:jobs[e.job].firm===i)
      return `<div class="panel entity" data-base="${i}">${more()}<h2>${escapeHTML(item.name)}</h2><p>${page===2?escapeHTML(firms[item.firm].name)+' · Опыт от '+item.min+' г.':'Договор '+(item.date||'—')+'<br>'+jobs.filter(j=>j.firm===i).map(j=>escapeHTML(j.name)).join(', ')+'<br>'+escapeHTML(item.note)}</p><p>Откликов · ${group.length} &nbsp; Трудоустроено · ${group.filter(e=>pipeline.some(s=>s.id===e.stage&&s.hired)).length}</p><div class="row actions">${btn('Воронка','openGroup('+i+')')}${page===2?btn('Подбор','match('+i+')'):btn('Этапы и автозадачи','rulesEditor('+i+')')}${btn('Изменить','editBase('+i+')')}</div></div>`
    }).join('')+'</div>'
    if(page===2&&!scopeJobs().length)$('#content').innerHTML='<p>Добавьте первую вакансию для этой базы.</p>'
  }
}
function openGroup(i){
  switchScope(page===2?jobs[i].firm:i,0,page===2?i:'')
}
function card(e){
  const p=people[e.person],id=entries.indexOf(e)
  const palette=['#d9e8ff;color:#3262ae','#f5dfee;color:#a5477d','#d5f1ea;color:#177668','#e9e1ff;color:#7752b5','#ffe6d2;color:#ab6026']
  const initials=p.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('')
  return `<article data-entry="${id}" class="card" tabindex="0" onkeydown="if(event.target===this&&event.key==='Enter')detail(${id})" draggable="true" ondragstart="dragId=${id}" ondragend="dragId=null" onclick="detail(${id})">
  ${more()}<div class="row"><b class="avatar" style="background:${palette[e.person%5]}">${escapeHTML(initials)}</b><div><h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(jobs[e.job].name)}</p></div></div>
  <div class="meta">${icon('pin')}<span>${escapeHTML(p.city||'—')}</span>${icon('job')}<span>Опыт ${p.years} г.</span></div>
  ${list||page?'<p>'+escapeHTML(firms[jobs[e.job].firm].name)+' · '+escapeHTML(firms[firm].pipeline.find(s=>s.id===e.stage).name)+'</p>':'<small class="client">'+escapeHTML(firms[jobs[e.job].firm].name)+'</small>'}
  <div class="between foot"><span class="source ${p.source==='hh.ru'?'hh':p.source==='Авито'?'avito':''}">${escapeHTML(p.source)}</span><span class="row">${icon('clock')}${e.days?e.days+' дн.':'Сегодня'}</span>
  <button type="button" class="pathLink" onclick="event.stopPropagation();journey(${id})">Путь</button></div></article>`
}
function matchesQuery(p,role=''){
  return [p.name,p.role,p.age,p.phone,p.city,role].join(' ').toLowerCase().includes(query.trim().toLowerCase())
}
function results(){
  if(page===1)return candidateResults()
  if(firm===reserve){
    const cards=people.filter(p=>p?.scope===reserve&&matchesQuery(p)).map(p=>{
      const id=people.indexOf(p)
      const summary=[p.role,p.city,'Опыт '+p.years+' г.'].filter(Boolean).join(' · ')
      return `<article class="card entity" data-person="${id}" onclick="editPerson(${id})">${more()}<h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(summary)}</p></article>`
    })
    $('#results').innerHTML='<div class="grid">'+(cards.join('')||'Ничего не найдено')+'</div>'
    return
  }
  if(!scopeJobs().length){
    $('#results').innerHTML='<div class="panel"><p>Для добавления откликов нужна вакансия этого заказчика.</p>'+btn('Создать вакансию','render(2);editBase()','plus')+'</div>'
    return
  }
  const seen=new Set()
  const filtered=entries.filter(e=>{
    const p=people[e.person],j=jobs[e.job]
    if(!inScope(e)||p.archive||(job!==''&&job!=e.job)||!matchesQuery(p,j.name))return false
    if(page&&seen.has(e.person))return false
    seen.add(e.person)
    return true
  })
  $('#results').innerHTML=list||page?'<div class="list">'+(filtered.map(card).join('')||'Ничего не найдено')+'</div>':
    `<div class="board">${firms[firm].pipeline.map(({id:i,name})=>{
      const items=filtered.filter(e=>e.stage===i)
      return `<div class="lane" ondragover="event.preventDefault()" ondrop="event.preventDefault();move(dragId,${i})"><div class="between" data-stage="${i}"><div class="row"><span class="dot"></span><h3>${escapeHTML(name)}</h3>${count(items.length)}</div>${btn('+','editPerson(-1,'+i+')','','plus')}</div>${items.map(card).join('')}</div>`
    }).join('')}</div>`
}
function move(id,stage){
  const e=entries[id]
  if(!inScope(e)||people[e.person].archive||stage===e.stage)return
  const target=firms[firm].pipeline.find(s=>s.id===stage)
  if(!target)return
  if(e.skip.includes(stage))return alert('Этап исключён. Верните его в карточке.')
  transition(e,target)
  if($('#results'))results()
}
function transition(e,target){
  e.stage=target.id
  e.days=0
  e.history.push(target.name)
  e.visited.push(target.id)
  applyRules(e)
}

function modal(title,body,save,label='Сохранить'){
  form.innerHTML=`<div class="between"><h2>${escapeHTML(title)}</h2>${btn('✕','dialog.close()')}</div>`+body+(save?`<button class="primary">${label}</button>`:'')
  form.onsubmit=event=>{
    event.preventDefault()
    if(save)save(Object.fromEntries(new FormData(form)))
  }
  dialog.showModal()
  dialog.scrollTop=0
}
function field(key,title,value='',type='text',extra=''){
  return `<label>${title}<input name="${key}" type="${type}" value="${escapeHTML(value)}" ${extra}></label>`
}
function select(key,title,items,value){
  return `<label>${title}<select name="${key}">${options(items,value)}</select></label>`
}
function done(){
  dialog.close()
  render()
}
function editBase(i=-1){
  const vacancy=page===2,table=vacancy?jobs:firms,item=table[i]||{}
  modal(vacancy?'Вакансия':'Заказчик','<div class="fields">'+field('name','Название',item.name,'text','required pattern=".*\\S.*"')+
    (vacancy?field('owner','Заказчик',scopeName(),'text','disabled')+field('min','Минимальный опыт, лет',item.min??0,'number','required min="0"')+vacancyPricing(item):
    field('date','Дата договора',item.date,'date')+field('note','Заметки',item.note))+'</div>',data=>{
      if(vacancy){
        data.firm=firm
        data.min=Number(data.min)
        data.slots=Number(data.slots)
        data.fee=Number(data.fee)
        data.contractor=data.contractor.trim()
      }
      if(!vacancy){
        data.pipeline=item.pipeline||defaultPipeline()
        if(data.name.trim().toLowerCase()==='кадровый резерв')return alert('Это название занято отдельной базой резерва.')
        if(firms.some((f,index)=>index!==i&&f.name.trim().toLowerCase()===data.name.trim().toLowerCase()))return alert('Заказчик с таким названием уже существует')
      }
      table[i<0?table.length:i]=data
      done()
    })
}
function editPerson(id=-1,stage,draft={}){
  if(id>=0&&people[id]?.scope!==firm)return
  if(draft.scope!==undefined&&draft.scope!==firm)return
  if(firm!==reserve&&!scopeJobs().length){
    dialog.close()
    render(2)
    editBase()
    return
  }
  const p=people[id]||draft
  const initial=job!==''?job:jobs.indexOf(scopeJobs()[0])
  const link=id<0&&firm!==reserve?`<label>Вакансия<select name="job" required>${jobOptions(initial)}</select></label>
    <label>Этап<select name="stage" required>${stageOptions(stage)}</select></label>`:''
  const importAction=id<0&&!draft.name?btn('Импорт XLSX / CSV','bulkImport()','paper'):''
  modal(id<0?'Новый кандидат':'Редактирование',`<div class="between"><span>База · ${escapeHTML(scopeName())}</span>${importAction}</div><p>Используйте вымышленные данные. При обновлении страницы изменения сбросятся.</p><div class="fields">
    ${field('name','Имя и фамилия',p.name,'text','required pattern=".*\\S.*"')}
    ${field('role','Должность',p.role,'text','required')}
    ${field('city','Город',p.city)}${field('phone','Телефон',p.phone)}
    ${field('years','Опыт, полных лет',p.years,'number','min="0" max="90" required')}
    ${field('age','Возраст',p.age,'number','min="0" max="120"')}
    ${field('source','Источник',p.source||'Вручную','text','required')}${field('url','Ссылка на резюме',p.url)}
    ${link}
    <label class="wide">Опыт и заметки<textarea name="note">${escapeHTML(p.note)}</textarea></label></div>`,data=>{
    if(id<0){
      const vacancy=Number(data.job),current=Number(data.stage)
      if(firm!==reserve&&(jobs[vacancy]?.firm!==firm||!firms[firm].pipeline.some(s=>s.id===current)))return
      data.scope=firm
      delete data.job
      delete data.stage
      people.push(data)
      if(firm!==reserve)assign(people.length-1,vacancy,current)
      query=job=''
      render(firm===reserve?1:0)
    }else Object.assign(p,data)
    done()
  })
}
function detail(id){
  if(!inScope(entries[id]))return
  const pipeline=firms[firm].pipeline
  const e=entries[id],p=people[e.person]
  const linked=entries.filter(a=>inScope(a)&&a.person===e.person)
  let openPath=false
  const available=scopeJobs().filter(j=>!linked.some(a=>jobs[a.job]===j))
  modal(p.name,`<p>${escapeHTML([p.role,p.city,p.phone,p.age&&p.age+' г.',p.note,p.url].filter(Boolean).join(' · '))}</p>
  <div class="row actions">${btn('Путь кандидата','','','openPath')}${btn('Изменить','editPerson('+e.person+')')}${btn('Создать копию','editPerson(-1,undefined,people['+e.person+'])')}${archiveAction(e.person)}${btn('Удалить','removePerson('+e.person+')','','danger')}</div>
  ${p.archive?`<p>В архиве · ${escapeHTML(p.archive.reason)} · ${p.archive.date}</p>`:''}
  ${paymentInfo(e,id)}
  <div class="fields"><label>Отклик<select onchange="detail(Number(this.value))">${linked.map(a=>`<option value="${entries.indexOf(a)}" ${e===a?'selected':''}>${escapeHTML(jobLabel(jobs[a.job]))}</option>`).join('')}</select></label>
  <label>Текущий этап<select name="current">${stageOptions(e.stage)}</select></label>
  ${field('start','Трудоустройство',e.start,'date')}${field('end','Увольнение',e.end,'date')}</div>
  ${entryTasks(e)}
  ${documentSummary(e,id)}
  <p>История · ${escapeHTML(e.history.join(' → '))}</p>
  <h3>Этапы и документы</h3><p>Снимите отметку, чтобы пропустить этап. В демо сохраняется только имя файла.</p>
  ${pipeline.map(({id:i,name})=>`<div class="between step"><label><input name="step${i}" type="checkbox" ${e.skip.includes(i)?'':'checked'}>${escapeHTML(name)}</label><input type="file" name="file${i}"><small>${escapeHTML(e.files[i])}</small></div>`).join('')}
  ${e.archivedFiles.map(file=>`<p>Архив · ${escapeHTML(file.stage)} · ${escapeHTML(file.name)}</p>`).join('')}
  <div class="fields">${available.length?'<label class="wide">Дополнительно привязать к вакансии<select name="another"><option value="">Не выбрано</option>'+options(available.map(jobLabel),'')+'</select></label>':''}</div>`,data=>{
    const current=Number(data.current)
    if(!data['step'+current])return alert('Выберите активный этап')
    if(data.end&&(!data.start||data.end<data.start))return alert('Проверьте даты трудоустройства и увольнения')
    if(p.archive||!saveHireDate(e,data.start,Number(data.current),data.end))return
    e.end=data.end
    e.skip=pipeline.map(s=>s.id).filter(i=>!data['step'+i])
    pipeline.forEach(({id:i})=>{if(data['file'+i].name)e.files[i]=data['file'+i].name})
    move(id,current)
    if(data.another)assign(e.person,jobs.indexOf(available[data.another]))
    done()
    if(openPath)journey(id)
  })
  form.querySelector('.openPath').onclick=()=>{
    openPath=true
    form.requestSubmit()
    openPath=false
  }
}
function removePerson(id){
  if(people[id]?.scope!==firm)return
  if(entries.some(entry=>entry.person===id&&entry.billing))return alert('У кандидата есть подтверждённый выход. Перенесите карточку в архив, чтобы сохранить учёт.')
  if(!confirm('Удалить кандидата, его отклики и связанные задачи?'))return
  tasks=tasks.filter(task=>task.entry?.person!==id)
  pending=pending.filter(task=>task.entry.person!==id)
  people[id]=null
  for(let i=entries.length-1;i>=0;i--)if(entries[i].person===id)entries.splice(i,1)
  done()
}
function match(index=job===''?jobs.findIndex(j=>j.firm===firm):Number(job)){
  if(jobs[index]?.firm!==firm)return
  const j=jobs[index]
  const rows=[]
  people.forEach((p,i)=>{
    if(p?.scope!==firm||p.archive)return
    const reasons=[]
    if(p.role.trim().toLowerCase()!==j.name.trim().toLowerCase())reasons.push('Другая должность')
    if(p.years<j.min)reasons.push('Опыт '+p.years+' г. из '+j.min)
    const existing=entries.findIndex(a=>a.person===i&&a.job===index)
    rows.push({reason:reasons.join(', '),html:`<div class="panel"><h3>${escapeHTML(p.name)}</h3><p>${escapeHTML(p.role)} · ${p.years} г.<br>${reasons.join(', ')}</p>${existing>=0?btn('В воронке','detail('+existing+')'):btn('Привязать',`assign(${i},${index});render();match(${index})`)}</div>`})
  })
  rows.sort((a,b)=>a.reason.localeCompare(b.reason,'ru'))
  modal('Автоподбор',`<select style="width:100%" onchange="match(Number(this.value))">${jobOptions(index)}</select><p>Совпадение должности и опыт от ${j.min} г. · База ${escapeHTML(scopeName())}</p><div class="fields">${['Подходят','Есть расхождения'].map((s,i)=>{
    const group=rows.filter(r=>Number(Boolean(r.reason))===i)
    return '<div><h3>'+s+' '+count(group.length)+'</h3>'+group.map(r=>r.html).join('')+'</div>'
  }).join('')}</div>`)
}
function demo(chat){
  modal(chat?'Чат-бот · демо':'Импорт · демо','<p>Для проверки формы используем вымышленное резюме. Содержимое файла и ссылки не читается.</p><div class="fields">'+
    (chat?'<label class="wide">Прикрепите фото или PDF<input type="file" accept="image/*,.pdf"></label>':select('source','Площадка',['hh.ru','Авито','SuperJob'],0)+field('link','Ссылка','https://example.org/cv'))+'</div>',data=>{
    const draft={name:'Никита Романов',role:'Инженер ПТО',city:'Томск',years:4,source:chat?'Чат-бот':['hh.ru','Авито','SuperJob'][data.source],url:data.link}
    modal(chat?'Чат-бот · ответ':'Предпросмотр','<p>Пример распознавания · Никита Романов, Томск, инженер ПТО, 4 года опыта. Проверьте поля перед сохранением.</p>',()=>editPerson(-1,undefined,draft),'Проверить поля')
  },chat?'Показать ответ бота':'Показать пример')
}
