const documentTypes=[
  {name:'Паспорт РФ',pattern:/паспорт|passport/i,fields:['ФИО','Серия и номер','Дата выдачи']},
  {name:'СНИЛС',pattern:/снилс|snils/i,fields:['ФИО','СНИЛС']},
  {name:'ИНН',pattern:/инн|(?:^|[-_ ])inn/i,fields:['ФИО','ИНН']},
  {name:'Военный билет',pattern:/воен|military/i,fields:['ФИО','Серия и номер']},
  {name:'Водительские права',pattern:/права|водитель|driver/i,fields:['ФИО','Серия и номер','Категории']},
  {name:'Не определён',fields:['Описание']}
]
function documentSummary(entry,id){
  const files=entry.documents||[]
  return `<div class="documentSummary">
    <div class="between"><h3>Разобранные документы ${count(files.length)}</h3>
    ${btn('Добавить документы','documentInbox('+id+')','paper')}</div>
    ${files.map(doc=>`<details><summary>${escapeHTML(documentTypes[doc.type].name+' · '+doc.name)}</summary>
      <dl>${doc.values.map((value,i)=>value?`<dt>${documentTypes[doc.type].fields[i]}</dt><dd>${escapeHTML(value)}</dd>`:'').join('')}</dl>
    </details>`).join('')}</div>`
}
function documentInbox(selectedId){
  const scope=firm
  const draft=[]
  let active=0
  const context=entries.filter(entry=>inScope(entry)&&!people[entry.person].archive)
  const choices=context.map(entry=>{
    const id=entries.indexOf(entry)
    return `<option value="${id}" ${id===selectedId?'selected':''}>${escapeHTML(people[entry.person].name+' · '+jobLabel(jobs[entry.job]))}</option>`
  }).join('')
  modal('Разбор документов',`<div class="documentInbox">
    <p>Демо определяет тип по имени файла. Нажмите «Загрузить пример», чтобы увидеть заполненные поля. Используйте вымышленные данные. В карточку сохраняется сводка, включая имя файла.</p>
    <div class="documentDrop">
      <b>Перетащите изображения или PDF</b>
      <div class="row"><label>Выбрать файлы<input type="file" name="scans" accept=".jpg,.jpeg,.png,.webp,.pdf" multiple></label>
      <button type="button" class="sampleDocs">Загрузить пример</button></div>
    </div>
    <p class="documentStatus" role="status"></p>
    <div class="documentTabs"></div>
    <div class="documentPreview"></div>
    ${choices?`<label class="documentCandidate">Соискатель и вакансия<select name="documentCandidate" required><option value="">Выберите отклик</option>${choices}</select></label>`:'<p>Для добавления документов откройте базу с откликами.</p>'}
  </div>`,data=>{
    const id=Number(data.documentCandidate)
    const entry=entries[id]
    if(!draft.length||firm!==scope||!data.documentCandidate||!inScope(entry)||people[entry.person].archive)return
    entry.documents=[...(entry.documents||[]),...draft]
    notifyUser('Добавлено документов — '+draft.length)
    detail(id)
  },'Добавить соискателю')
  const box=form.querySelector('.documentInbox')
  const drop=box.querySelector('.documentDrop')
  const fileInput=form.elements.scans
  const status=box.querySelector('.documentStatus')
  const save=form.querySelector(':scope > .primary')
  box.querySelector('.sampleDocs').onclick=()=>{
    if(draft.length+4>24){status.textContent='В пакете может быть до 24 файлов.';return}
    draft.push(
      {name:'Демо-паспорт.pdf',type:0,values:['Иван Демонстрационный','ДЕМО 000000','15.01.2020']},
      {name:'Демо-страница-паспорта.jpg',type:0,values:['Иван Демонстрационный']},
      {name:'Демо-СНИЛС.png',type:1,values:['Иван Демонстрационный','ДЕМО 000-000']},
      {name:'Демо-ИНН.pdf',type:2,values:['Иван Демонстрационный','ДЕМО 0000']})
    status.textContent='Добавлено 4 образца.'
    update()
  }
  fileInput.onchange=()=>{
    addFiles(fileInput.files)
    fileInput.value=''
  }
  drop.ondragover=event=>{event.preventDefault();drop.classList.add('dragging')}
  drop.ondragleave=()=>drop.classList.remove('dragging')
  drop.ondrop=event=>{
    event.preventDefault()
    drop.classList.remove('dragging')
    addFiles(event.dataTransfer.files)
  }
  function addFiles(files){
    let rejected=0
    for(const file of files){
      if(draft.length>=24||!file.size||file.size>15*1024*1024||!(/\.(jpe?g|png|webp|pdf)$/i.test(file.name))){
        rejected++
        continue
      }
      const match=documentTypes.findIndex(type=>type.pattern?.test(file.name))
      draft.push({name:file.name,type:match<0?documentTypes.length-1:match,values:[]})
    }
    status.textContent=rejected?'Пропущено — '+rejected+'. До 24 файлов, каждый до 15 МБ.':'Файлы добавлены в разбор.'
    update()
  }
  function update(){
    const groups=[...new Set(draft.map(doc=>doc.type))].sort((a,b)=>a-b)
    if(!groups.includes(active))active=groups[0]
    const tabs=box.querySelector('.documentTabs')
    tabs.innerHTML=groups.map(type=>`<button type="button" data-type="${type}" aria-pressed="${type===active}">${documentTypes[type].name} ${count(draft.filter(doc=>doc.type===type).length)}</button>`).join('')
    for(const tab of tabs.children)tab.onclick=()=>{active=Number(tab.dataset.type);update()}
    const preview=box.querySelector('.documentPreview')
    preview.replaceChildren()
    for(const [index,doc] of draft.entries()){
      if(doc.type!==active)continue
      const item=document.createElement('div')
      item.className='documentItem'
      item.innerHTML=`<div class="between"><b>${escapeHTML(doc.name)}</b><button type="button" class="removeDocument danger">Убрать</button></div>
        <div class="fields">${select('docType','Тип документа',documentTypes.map(type=>type.name),doc.type)}
        ${documentTypes[doc.type].fields.map((name,i)=>field('parsed'+i,name,doc.values[i])).join('')}</div>`
      item.querySelector('select').onchange=event=>{
        doc.type=active=Number(event.target.value)
        doc.values=[]
        update()
      }
      item.querySelector('.removeDocument').onclick=()=>{draft.splice(index,1);update()}
      item.querySelectorAll('input').forEach((input,i)=>input.oninput=()=>doc.values[i]=input.value.trim())
      preview.append(item)
    }
    save.disabled=!draft.length||!choices
  }
  update()
}
