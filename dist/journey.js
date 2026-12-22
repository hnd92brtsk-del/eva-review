function journey(id,selectedId){
  const entry=entries[id]
  if(!inScope(entry))return
  const person=people[entry.person]
  if(person.archive){detail(id);return}
  const stages=firms[firm].pipeline
  const current=stages.find(stage=>stage.id===entry.stage)
  const selected=stages.find(stage=>stage.id===selectedId)||current
  const active=stages.filter(stage=>!entry.skip.includes(stage.id))
  const position=active.indexOf(current)
  const next=active[position+1]
  const linked=entries.filter(item=>item.person===entry.person&&inScope(item))
  const isCurrent=selected===current
  const excluded=entry.skip.includes(selected.id)
  const offers=rules[firm]?.filter(rule=>rule.stage===selected.id)||[]
  const nextButton=next&&!current.hired?btn('Следующий этап','', '', 'advance primary'):''
  const hiring=current.hired&&isCurrent
  const history=entry.history.map(name=>escapeHTML(name)).join('  ·  ')
  const jobPicker=linked.length===1?escapeHTML(jobLabel(jobs[entry.job])):
    `<select aria-label="Отклик" onchange="journey(Number(this.value))">${linked.map(item=>`<option value="${entries.indexOf(item)}" ${entry===item?'selected':''}>${escapeHTML(jobLabel(jobs[item.job]))}</option>`).join('')}</select>`
  function stageNode(stage,index){
    const skipped=entry.skip.includes(stage.id)
    const visited=entry.visited.includes(stage.id)
    let status='future',symbol=index+1,label=''
    if(stage===current){
      status='current'
      label=hiring&&entry.start?'Выход подтверждён':'Сейчас'
    }else if(skipped){
      status='excluded'
      symbol='–'
      label='Исключён'
    }else if(visited){
      status='visited'
      symbol=icon('check')
      label='Пройден'
    }else if(stage===next&&!current.hired)label='Далее'
    return `<button type="button" class="stageNode ${status}" aria-pressed="${selected===stage}" onclick="journey(${id},${stage.id})">
      <span class="marker">${symbol}</span><span>${escapeHTML(stage.name)}</span><small>${label}</small></button>`
  }
  modal('Путь кандидата',`<div class="journey">
    <div class="pathIdentity"><div><h2>${escapeHTML(person.name)}</h2><p>${jobPicker}</p></div>
      ${btn('Карточка','detail('+id+')','people')}</div>
    <div class="pathColumns">
      <div class="pathTrack">
        <small>Источник · ${escapeHTML(person.source)}</small>
        ${stages.map(stageNode).join('')}
      </div>
      <div class="pathFocus">
        <small>${isCurrent?'Текущий этап · '+(position+1)+' из '+active.length:excluded?'Исключён из маршрута':'Выбранный этап'}</small>
        <h2>${escapeHTML(selected.name)}</h2>
        ${hiring?`<label>Дата выхода<input type="date" name="hired" required value="${entry.start||localDay()}"></label>
          ${btn(entry.start?'Изменить дату выхода':'Подтвердить выход','','','primary hire')}`:''}
        <div class="row actions">
          ${isCurrent?nextButton:excluded?'':btn('Перевести на этап','','','primary jump')}
          ${!isCurrent?btn(excluded?'Вернуть в путь':'Исключить этап','','','exclude'):''}
        </div>
        ${offers.length?`<div class="rulePreview"><small>Правила при входе на этап</small>${offers.map(rule=>`<p>${escapeHTML(rule.title)} · ${rule.days?'через '+rule.days+' дн.':'сразу'} · ${rule.time}</p>`).join('')}</div>`:''}
        ${!excluded?`<label class="pathFile">Документ этапа · сохраняется только имя
          <input type="file" name="document"><span>${escapeHTML(entry.files[selected.id])}</span></label>`:''}
        ${entryTasks(entry)}
        <details><summary>История переходов</summary><p>${history}</p></details>
      </div>
    </div></div>`)
  function go(stage){
    move(id,stage.id)
    if(page===dayPage)showDay()
    journey(id)
  }
  if(form.querySelector('.advance'))form.querySelector('.advance').onclick=()=>go(next)
  if(form.querySelector('.jump'))form.querySelector('.jump').onclick=()=>go(selected)
  if(!isCurrent)form.querySelector('.exclude').onclick=()=>{
    if(excluded)entry.skip=entry.skip.filter(item=>item!==selected.id)
    else entry.skip.push(selected.id)
    journey(id,selected.id)
  }
  const file=form.elements.namedItem('document')
  if(file)file.onchange=()=>{
    if(!file.files.length)return
    entry.files[selected.id]=file.files[0].name
    file.nextElementSibling.textContent=file.files[0].name
  }
  if(hiring)form.querySelector('.hire').onclick=()=>{
    const start=form.elements.hired
    if(!start.reportValidity())return
    if(entry.end&&start.value>entry.end)return alert('Выход должен быть не позднее увольнения.')
    if(!saveHireDate(entry,start.value,entry.stage,entry.end))return
    journey(id)
  }
}
