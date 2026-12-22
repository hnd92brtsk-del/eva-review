const currency=new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:0})
const money=value=>currency.format(value)
const sum=values=>values.reduce((total,value)=>total+value,0)
const archiveReasons=['Номер сменился','Нет связи','Больше не работает','Другая причина']
let candidateMode='active',candidateOffset=0,candidateCity='',candidateRole=''
let statsFrom='',statsTo=''
jobs.forEach((vacancy,i)=>{
  vacancy.fee=[15000,12000,10000,16000][i]
  vacancy.slots=[6,4,3,7][i]
  vacancy.contractor=i%2?'Команда Восток':'Команда Центр'
})
function makeBilling(entry){
  const job=jobs[entry.job]
  return {fee:job.fee,contractor:job.contractor,hiredOn:entry.start,paidOn:''}
}
for(const entry of entries){
  if(!firms[jobs[entry.job].firm].pipeline.some(stage=>stage.id===entry.stage&&stage.hired))continue
  entry.start=localDay(-entry.days)
  entry.billing=makeBilling(entry)
}
function vacancyPricing(vacancy){
  return field('fee','Цена за выход, ₽',vacancy.fee??10000,'number','required min="0" max="100000000"')+
    field('slots','План найма, мест',vacancy.slots??1,'number','required min="1" max="100000"')+
    field('contractor','Подрядчик',vacancy.contractor||'','text','required maxlength="100"')
}
function saveHireDate(entry,date,stage,end){
  const hired=firms[jobs[entry.job].firm].pipeline.some(item=>item.hired&&item.id===stage)
  if(date!==entry.start&&entry.billing?.paidOn)return alert('Снимите отметку оплаты перед изменением даты выхода.')
  if(!date&&entry.billing)return alert('Подтверждённый выход должен иметь дату.')
  if(date&&!entry.billing&&!hired)return alert('Выберите этап трудоустройства, чтобы подтвердить выход.')
  if(date&&(date>localDay()||(end&&end<date)))return alert('Проверьте дату выхода и дату увольнения.')
  entry.start=date
  if(date){
    entry.billing||=makeBilling(entry)
    entry.billing.hiredOn=date
  }
  return true
}
function paymentInfo(entry,id){
  const bill=entry.billing
  if(!bill)return ''
  return `<div class="paymentBox between"><div><b>${money(bill.fee)}</b><small>${escapeHTML(bill.contractor)} · Выход ${bill.hiredOn}</small></div>
    ${paymentToggle(entry,id,'detail')}${bill.paidOn?`<small>Оплата ${bill.paidOn}</small>`:''}</div>`
}
function paymentToggle(entry,id,view){
  return `<label class="paidCheck"><input type="checkbox" ${entry.billing.paidOn?'checked':''} onchange="togglePayment(${id},this.checked,'${view}')">Оплачено</label>`
}
function togglePayment(id,checked,view){
  const entry=entries[id]
  if(!inScope(entry)||!entry.billing)return
  entry.billing.paidOn=checked?localDay():''
  notifyUser(checked?'Оплата подтверждена':'Оплата снята')
  if(view==='detail')detail(id)
  else showMetrics()
}
function archiveAction(id){
  return btn(people[id]?.archive?'Восстановить':'В архив','changeArchive('+id+')')
}
function changeArchive(id){
  const candidate=people[id]
  if(candidate?.scope!==firm)return
  if(candidate.archive){
    delete candidate.archive
    done()
    return
  }
  modal('Архив кандидата',`<p>${escapeHTML(candidate.name)}</p><div class="fields">
    ${select('reason','Причина',archiveReasons,0)}
    <label>Примечание<textarea name="note" maxlength="400"></textarea></label></div>`,data=>{
    candidate.archive={reason:archiveReasons[Number(data.reason)],note:data.note,date:localDay()}
    pending=pending.filter(task=>task.entry.person!==id)
    candidateOffset=0
    done()
  },'Перенести в архив')
}
function candidateFilters(){
  const current=people.filter(p=>p?.scope===firm)
  const filter=(key,label,value)=>`<select aria-label="${label}" onchange="${key}=this.value;candidateOffset=0;candidateResults()">
    <option value="">${label}</option>${[...new Set(current.map(p=>p[key==='candidateCity'?'city':'role']).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru')).map(item=>
      `<option value="${escapeHTML(item)}" ${item===value?'selected':''}>${escapeHTML(item)}</option>`).join('')}</select>`
  return filter('candidateCity','Все города',candidateCity)+filter('candidateRole','Все должности',candidateRole)+
    `<div class="tabs">${btn('В работе',"candidateMode='active';candidateOffset=0;render()",'',candidateMode==='active'?'active':'')}${btn('Архив',"candidateMode='archive';candidateOffset=0;render()",'',candidateMode==='archive'?'active':'')}</div>`
}
function candidateResults(){
  const byPerson=new Map()
  entries.forEach((entry,id)=>{
    if(!inScope(entry)||(job!==''&&entry.job!=job))return
    if(!byPerson.has(entry.person))byPerson.set(entry.person,id)
  })
  const filtered=people.flatMap((person,id)=>{
    if(person?.scope!==firm||Boolean(person.archive)!==(candidateMode==='archive'))return []
    const entryId=byPerson.get(id)
    if(job!==''&&entryId===undefined)return []
    if(candidateCity&&candidateCity!==person.city||candidateRole&&candidateRole!==person.role)return []
    return matchesQuery(person)?[{person,id,entryId}]:[]
  }).sort((a,b)=>a.person.name.localeCompare(b.person.name,'ru'))
  const size=25
  const last=Math.max(0,Math.ceil(filtered.length/size)-1)
  candidateOffset=Math.min(candidateOffset,last)
  const rows=filtered.slice(candidateOffset*size,(candidateOffset+1)*size).map(({person:p,id,entryId})=>{
    const command=entryId===undefined?'editPerson('+id+')':'detail('+entryId+')'
    const entry=entries[entryId]
    const sub=p.archive?[p.archive.reason,p.archive.note].filter(Boolean).join(' · '):entry?firms[firm].pipeline.find(stage=>stage.id===entry.stage)?.name:'Кадровый резерв'
    return `<tr><td>${btn(escapeHTML(p.name),command,'','textAction')}</td><td>${escapeHTML(p.role)}</td><td>${escapeHTML(p.city||'—')}</td><td>${p.years} г.</td><td>${escapeHTML(sub)}</td><td>${archiveAction(id)}</td></tr>`
  }).join('')
  const status=filtered.length?`${candidateOffset*size+1}–${Math.min(filtered.length,(candidateOffset+1)*size)} из ${filtered.length}`:'Нет кандидатов по фильтрам'
  $('#results').innerHTML=`<div class="panel records"><div class="tableScroll"><table><thead><tr><th>Кандидат</th><th>Должность</th><th>Город</th><th>Опыт</th><th>Статус</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="between pagination"><small>${status}</small><div class="row">${candidateOffset>0?btn('Назад','candidateOffset--;candidateResults()'):''}${candidateOffset<last?btn('Далее','candidateOffset++;candidateResults()'):''}</div></div></div>`
}
function statsTile(label,value,caption){
  return `<div class="panel statsTile"><small>${label}</small><strong>${value}</strong><small>${caption||''}</small></div>`
}
function showMetrics(){
  const allBills=entries.filter(entry=>entry.billing)
  const inPeriod=date=>date&&(!statsFrom||date>=statsFrom)&&(!statsTo||date<=statsTo)
  const scopeBills=allBills.filter(inScope)
  const paid=scopeBills.filter(entry=>inPeriod(entry.billing.paidOn))
  const due=scopeBills.filter(entry=>!entry.billing.paidOn)
  const profiles=people.filter(p=>p?.scope===firm)
  const archived=profiles.filter(p=>p.archive)
  const counts=scopeJobs().map(job=>{
    const filled=scopeBills.filter(entry=>jobs[entry.job]===job).length
    return {job,filled,open:Math.max(0,job.slots-filled),planned:job.slots*job.fee}
  })
  const requested=sum(counts.map(row=>row.job.slots))
  const open=sum(counts.map(row=>row.open))
  const closed=requested-open
  const planned=sum(counts.map(row=>row.planned))
  const active=profiles.length-archived.length
  const stages=firms[firm]?.pipeline||[]
  const pipelines=stages.map(stage=>[stage.name,entries.filter(entry=>inScope(entry)&&entry.stage===stage.id&&!people[entry.person].archive).length])
  const max=Math.max(1,...pipelines.map(([,n])=>n))
  const contractors=[...new Set([...jobs.map(job=>job.contractor),...allBills.map(entry=>entry.billing.contractor)].filter(Boolean))]
  const contractorRows=contractors.map(name=>{
    const bills=allBills.filter(entry=>entry.billing.contractor===name)
    const received=bills.filter(entry=>inPeriod(entry.billing.paidOn))
    const hired=bills.filter(entry=>inPeriod(entry.billing.hiredOn))
    return `<tr><td>${escapeHTML(name)}</td><td>${hired.length}</td><td>${money(sum(hired.map(entry=>entry.billing.fee)))}</td><td>${money(sum(received.map(entry=>entry.billing.fee)))}</td></tr>`
  }).join('')
  const payRows=scopeBills.map(entry=>`<tr><td>${btn(escapeHTML(people[entry.person].name),'detail('+entries.indexOf(entry)+')','','textAction')}</td>
    <td>${escapeHTML(jobs[entry.job].name)}</td><td>${entry.billing.hiredOn}</td><td>${money(entry.billing.fee)}</td>
    <td>${paymentToggle(entry,entries.indexOf(entry),'metrics')}${entry.billing.paidOn?`<small>${entry.billing.paidOn}</small>`:''}</td></tr>`).join('')
  $('section').innerHTML=`<div><h1>Дашборды</h1><p class="dashboardScope">${escapeHTML(scopeName())}</p></div>`
  $('#content').innerHTML=`<div class="metrics">
    <div class="row period"><label>Период с<input type="date" value="${statsFrom}" max="${statsTo}" onchange="statsFrom=this.value;showMetrics()"></label><label>По<input type="date" value="${statsTo}" min="${statsFrom}" onchange="statsTo=this.value;showMetrics()"></label><small>Период применяется к поступлениям и начислениям подрядчиков</small></div>
    ${firm!==reserve?`<div class="statGrid">
      ${statsTile('Места по заявкам',closed+' / '+requested,'Осталось закрыть · '+open)}
      ${statsTile('Сумма по заявкам',money(planned),'План мест × цена выхода')}
      ${statsTile('Ожидает оплаты',money(sum(due.map(e=>e.billing.fee))),'Неоплаченных выходов · '+due.length)}
      ${statsTile('Получено за период',money(sum(paid.map(e=>e.billing.fee))),'Подтверждённых оплат · '+paid.length)}
    </div>
    <div class="panel tableScroll"><h2>План найма</h2><table><thead><tr><th>Вакансия</th><th>План</th><th>Вышли</th><th>Осталось</th><th>Цена</th><th>Плановая сумма</th></tr></thead>
      <tbody>${counts.map(({job,filled,open,planned})=>`<tr><td>${escapeHTML(job.name)}</td><td>${job.slots}</td><td>${filled}</td><td>${open}</td><td>${money(job.fee)}</td><td>${money(planned)}</td></tr>`).join('')}</tbody></table></div>
    <div class="panel tableScroll"><h2>Выходы и оплата</h2>${payRows?`<table><thead><tr><th>Кандидат</th><th>Вакансия</th><th>Дата выхода</th><th>Вознаграждение</th><th>Оплата</th></tr></thead><tbody>${payRows}</tbody></table>`:'<p>Пока нет подтверждённых выходов. Укажите дату выхода на этапе трудоустройства.</p>'}</div>`:''}
    <div class="dashboardGrid">
      <div class="panel candidateStats"><h2>Соискатели</h2><div class="row">${btn('В работе · '+active,"candidateMode='active';candidateOffset=0;render(1)")}${btn('Архив · '+archived.length,"candidateMode='archive';candidateOffset=0;render(1)")}</div>
      ${pipelines.map(([name,n])=>`<div class="barRow"><span>${escapeHTML(name)}</span><meter min="0" max="${max}" value="${n}"></meter><b>${n}</b></div>`).join('')}</div>
      <div class="panel tableScroll"><h2>Подрядчики за период</h2><p>Суммы по всем заказчикам</p><table><thead><tr><th>Подрядчик</th><th>Выходы</th><th>Начислено</th><th>Получено</th></tr></thead><tbody>${contractorRows}</tbody></table></div>
    </div></div>`
}
