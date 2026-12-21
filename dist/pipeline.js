function rulesEditor(index,focusStage){
  const company=firms[index]
  const applications=entries.filter(entry=>jobs[entry.job].firm===index)
  const templates=rules[index]||[]
  modal('Воронка · '+company.name,`
    <div class="between pipelineTools">
      <small>Перетащите этап за ручку слева. Новые отклики начинают с первого этапа.</small>
      ${btn('Добавить этап','','plus','newStage')}
    </div>
    <div class="pipeline"></div>
    <div class="migrations"></div>
    <div class="between outcome">
      <label>Этап трудоустройства<select name="hired"></select></label>
      <small>Для статистики заказчика</small>
    </div>`,savePipeline,'Сохранить воронку')

  const list=form.querySelector('.pipeline')
  const hired=form.elements.hired
  const migrations=form.querySelector('.migrations')
  const rows=()=>Array.from(list.children)
  let dragging=null
  function readStage(row){
    return {id:Number(row.dataset.id),name:row.querySelector('.stageName').value.trim()}
  }
  function updateTargets(){
    const stages=rows().map(readStage)
    const previous=hired.value
    const stageChoices=stages.map(stage=>`<option value="${stage.id}">${escapeHTML(stage.name||'Новый этап')}</option>`).join('')
    hired.innerHTML='<option value="">Не выбран</option>'+stageChoices
    if(stages.some(s=>String(s.id)===previous))hired.value=previous
    const removed=company.pipeline.filter(s=>!stages.some(item=>item.id===s.id))
    const transfers=new FormData(form)
    migrations.replaceChildren()
    for(const stage of removed){
      const affected=applications.filter(e=>e.stage===stage.id)
      if(!affected.length)continue
      const group=document.createElement('label')
      group.textContent='«'+stage.name+'» · перенести отклики ('+affected.length+') на этап'
      const select=document.createElement('select')
      select.name='transfer'+stage.id
      select.required=true
      select.innerHTML='<option value="">Выберите этап</option>'+stageChoices
      for(const option of select.options){
        if(!option.value)continue
        option.disabled=affected.some(e=>e.skip.includes(Number(option.value)))
        if(option.disabled)option.textContent+=' · исключён в отклике'
        if(!option.disabled&&option.value===transfers.get(select.name))option.selected=true
      }
      group.append(select)
      migrations.append(group)
    }
    if(migrations.children.length){
      migrations.insertAdjacentHTML('beforeend','<small>При переносе сработают правила нового этапа. Если все этапы исключены, добавьте новый этап.</small>')
    }
    for(const row of rows()){
      row.querySelector('.up').disabled=!row.previousElementSibling
      row.querySelector('.down').disabled=!row.nextElementSibling
      row.querySelector('.removeStage').disabled=list.children.length===1
    }
  }
  function place(row,target,after){
    if(!target||target===row)return
    if(after)target.after(row)
    else target.before(row)
    updateTargets()
  }
  function appendStage(stage){
    const row=document.createElement('div')
    row.className='pipelineStage'
    row.dataset.id=stage.id
    row.innerHTML=`<div class="stageLine">
      <button type="button" class="grip" draggable="true" aria-label="Перетащить этап">⠿</button>
      <input class="stageName" aria-label="Название этапа" required maxlength="70" placeholder="Название этапа" value="${escapeHTML(stage.name)}">
      <button type="button" class="up" aria-label="Выше">↑</button>
      <button type="button" class="down" aria-label="Ниже">↓</button>
      <button type="button" class="expand">Автозадачи <span class="count"></span></button>
      <button type="button" class="removeStage danger" aria-label="Удалить этап" title="Удалить этап">×</button>
    </div>
    <div class="ruleDetails" hidden>
      <div class="between"><small>0 дней — сразу. При задержке задача появится, если отклик ещё на этапе.</small>
      ${btn('Задача','','plus','newRule')}</div>
      <div class="rows"></div>
    </div>`
    list.append(row)
    const details=row.querySelector('.ruleDetails')
    const expand=row.querySelector('.expand')
    const container=row.querySelector('.rows')
    function setExpanded(open){
      details.hidden=!open
      expand.setAttribute('aria-expanded',String(open))
    }
    function updateCount(){
      row.querySelector('.count').textContent=container.children.length
    }
    function appendRule(rule){
      const ruleElement=ruleRow(rule)
      container.append(ruleElement)
      ruleElement.querySelector('.danger').onclick=()=>{
        ruleElement.remove()
        updateCount()
      }
      updateCount()
      return ruleElement
    }
    templates.filter(rule=>rule.stage===stage.id).forEach(appendRule)
    updateCount()
    setExpanded(stage.id===focusStage)
    expand.onclick=()=>setExpanded(details.hidden)
    row.querySelector('.newRule').onclick=()=>{
      appendRule({title:'',kind:0,days:0,time:'10:00'}).querySelector('input').focus()
    }
    row.addEventListener('invalid',event=>{
      if(details.contains(event.target))setExpanded(true)
    },true)
    row.querySelector('.stageName').onchange=updateTargets
    row.querySelector('.up').onclick=()=>place(row,row.previousElementSibling,false)
    row.querySelector('.down').onclick=()=>place(row,row.nextElementSibling,true)
    row.querySelector('.removeStage').onclick=()=>{
      if(list.children.length===1)return
      row.remove()
      updateTargets()
    }
    row.querySelector('.grip').ondragstart=event=>{
      dragging=row
      event.dataTransfer.setData('text/plain',String(stage.id))
      event.dataTransfer.effectAllowed='move'
      row.classList.add('moving')
    }
    row.ondragover=event=>{
      if(!dragging||dragging===row)return
      event.preventDefault()
      row.classList.add('dropTarget')
    }
    row.ondragleave=event=>{
      if(!row.contains(event.relatedTarget))row.classList.remove('dropTarget')
    }
    row.ondrop=event=>{
      event.preventDefault()
      if(dragging)place(dragging,row,rows().indexOf(dragging)<rows().indexOf(row))
      clearDrag()
    }
    row.ondragend=clearDrag
    return row
  }
  function clearDrag(){
    for(const row of rows())row.classList.remove('moving','dropTarget')
    dragging=null
  }
  company.pipeline.forEach(appendStage)
  updateTargets()
  hired.value=company.pipeline.find(s=>s.hired)?.id??''
  form.querySelector('.newStage').onclick=()=>{
    const row=appendStage({id:nextStage++,name:''})
    updateTargets()
    row.querySelector('.stageName').focus()
  }
  if(focusStage!==undefined)list.querySelector('.pipelineStage[data-id="'+focusStage+'"]').scrollIntoView({block:'nearest'})
  function savePipeline(data){
    const stages=rows().map(readStage)
    const unique=new Set()
    for(const stage of stages){
      const key=stage.name.toLowerCase()
      if(!key||unique.has(key)){
        alert('Введите разные непустые названия этапов.')
        return
      }
      unique.add(key)
      stage.hired=String(stage.id)===data.hired
    }
    const updatedRules=[]
    for(const row of rows()){
      for(const rule of row.querySelectorAll('.rule')){
        const value=name=>rule.querySelector('[name="'+name+'"]').value
        updatedRules.push({
          id:Number(rule.dataset.id),stage:Number(row.dataset.id),title:value('title').trim(),
          kind:Number(value('kind')),days:Number(value('days')),time:value('time')
        })
      }
    }
    const removed=company.pipeline.filter(stage=>!stages.some(s=>s.id===stage.id))
    const moves=[]
    for(const entry of applications){
      if(!removed.some(stage=>stage.id===entry.stage))continue
      const target=stages.find(stage=>String(stage.id)===data['transfer'+entry.stage])
      if(!target||entry.skip.includes(target.id))return alert('Выберите доступный этап назначения.')
      moves.push({entry,target})
    }
    if(removed.length){
      const names=removed.map(stage=>stage.name).join(', ')
      if(!confirm('Удалить этапы и их правила? '+names+'. Откликов к переносу — '+moves.length+'. История и созданные задачи сохранятся.'))return
    }
    company.pipeline=stages
    rules[index]=updatedRules
    for(const stage of removed){
      for(const entry of applications){
        entry.skip=entry.skip.filter(id=>id!==stage.id)
        if(entry.files[stage.id]){
          entry.archivedFiles.push({stage:stage.name,name:entry.files[stage.id]})
          delete entry.files[stage.id]
        }
      }
    }
    for(const {entry,target} of moves)transition(entry,target)
    done()
    notifyUser('Воронка сохранена · '+company.name)
  }
}
