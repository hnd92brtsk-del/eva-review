const candidateColumns=[
  ['name','ФИО или имя',['фио','имя','имя и фамилия','фамилия имя отчество','кандидат','full name','name','first name']],
  ['surname','Фамилия',['фамилия','last name','surname']],
  ['patronymic','Отчество',['отчество','middle name']],
  ['role','Должность',['должность','профессия','позиция','специальность','role','position']],
  ['years','Опыт, лет',['опыт','опыт лет','опыт полных лет','опыт работы','стаж','стаж лет','years','experience']],
  ['phone','Телефон',['телефон','тел','номер телефона','мобильный телефон','phone','mobile']],
  ['city','Город',['город','город проживания','city']],
  ['age','Возраст',['возраст','возраст лет','age']],
  ['source','Источник',['источник','source']],
  ['url','Резюме',['ссылка','резюме','ссылка на резюме','url']],
  ['note','Заметки',['опыт и заметки','заметки','комментарий','note','notes']],
  ['vacancy','Вакансия',['вакансия','vacancy','job']],
  ['stage','Этап',['этап','этап подбора','stage']]
]
function phoneKey(number){
  const digits=String(number||'').replace(/\D/g,'')
  if(digits.length===10)return '7'+digits
  return digits.replace(/^8(?=\d{10}$)/,'7')
}
function profileKey(person){
  return normalizeSearch([person.name,person.city,person.role].join('|')).replace(/\s+/g,' ')
}
async function csvRows(file){
  const bytes=await file.arrayBuffer()
  let text
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
  catch{text=new TextDecoder('windows-1251').decode(bytes)}
  const parsed=Papa.parse(text,{skipEmptyLines:false,delimitersToGuess:[';',',','\t']})
  if(parsed.errors.length)throw Error('Проверьте разделители и кавычки в CSV. Подойдут точка с запятой, запятая или табуляция.')
  return parsed.data
}
function bulkImport(){
  const owner=firm
  const proposedJob=form.elements.job?.value
  const proposedStage=Number(form.elements.stage?.value)
  const isReserve=owner===reserve
  const fields=candidateColumns.filter(([key])=>!isReserve||!['vacancy','stage'].includes(key))
  const destination=isReserve?'':`<div class="fields">
    <label>Вакансия по умолчанию<select name="job">${jobOptions(proposedJob)}</select></label>
    <label>Этап по умолчанию<select name="stage">${stageOptions(proposedStage)}</select></label></div>`
  modal('Массовый импорт',`<div class="bulk">
    <div class="between"><b>${escapeHTML(scopeName())}</b><button type="button" class="template">Скачать шаблон CSV</button></div>
    <p>Выберите XLSX или CSV с заголовками в первой строке. Файл читается в браузере. Для демо используйте вымышленные данные.</p>
    <label>Файл до 5 МБ · до 2 000 строк<input type="file" name="tableFile" accept=".xlsx,.csv"></label>
    <label class="sheets" hidden>Лист Excel<select name="sheet"></select></label>
    ${destination}
    <div role="status" class="importStatus"></div>
    <div class="review" hidden>
      <details class="mapping"><summary>Сопоставить столбцы</summary><div class="mapFields"></div></details>
      <p>Нужны имя, должность и опыт в полных годах. Пустую должность заменит название вакансии.</p>
      <div class="previewTable"></div>
    </div></div>`,commit,'Импортировать')
  const container=form.querySelector('.bulk')
  const input=form.elements.tableFile
  const sheet=form.elements.sheet
  const review=container.querySelector('.review')
  const status=container.querySelector('.importStatus')
  const mapping=container.querySelector('.mapFields')
  const submit=form.querySelector(':scope > .primary')
  submit.disabled=true
  let version=0,rows=[],valid=[]
  container.querySelector('.template').onclick=()=>{
    const columns=fields.filter(([key])=>!['surname','patronymic'].includes(key))
    const headers=columns.map(([key,label])=>key==='name'?'ФИО':label)
    const href=URL.createObjectURL(new Blob(['\uFEFF'+headers.join(';')+'\r\n'],{type:'text/csv;charset=utf-8'}))
    const download=document.createElement('a')
    download.href=href
    download.download='EvaProject.csv'
    download.click()
    setTimeout(()=>URL.revokeObjectURL(href),1000)
  }
  input.onchange=()=>loadRows(true)
  sheet.onchange=()=>loadRows(false)
  container.addEventListener('change',event=>{
    if(event.target.matches('select')&&event.target!==sheet&&rows.length)preview()
  })
  async function loadRows(newFile){
    const token=++version
    const file=input.files[0]
    const stale=()=>token!==version||!container.isConnected||!dialog.open||firm!==owner
    valid=[]
    rows=[]
    review.hidden=true
    submit.disabled=true
    submit.textContent='Импортировать'
    status.textContent=''
    if(newFile)sheet.parentElement.hidden=true
    if(!file)return
    if(file.size>5*1024*1024||!file.size||!(/\.(xlsx|csv)$/i.test(file.name))){
      status.textContent='Выберите непустой XLSX или CSV до 5 МБ.'
      return
    }
    status.textContent='Чтение файла…'
    const excel=/\.xlsx$/i.test(file.name)
    try{
      if(excel&&newFile){
        const sheets=await readXlsxFile(file,{getSheets:true})
        if(stale())return
        sheet.innerHTML=options(sheets.map(s=>s.name),0)
        sheet.parentElement.hidden=sheets.length<2
      }
      const raw=excel?await readXlsxFile(file,{sheet:Number(sheet.value)+1}):await csvRows(file)
      if(stale())return
      const data=raw.map((cells,index)=>({number:index+1,cells:cells.map(value=>String(value??'').trim())})).filter(row=>row.cells.some(Boolean))
      if(data.length<2)throw Error('Нужны заголовки и хотя бы одна строка кандидата.')
      if(data.length>2001||data[0].cells.length>100)throw Error('Разделите таблицу на части до 2 000 строк и 100 столбцов.')
      const headers=data.shift().cells
      rows=data
      mapping.innerHTML=fields.map(([key,label,aliases])=>{
        const found=headers.findIndex(name=>aliases.includes(normalizeSearch(name).replace(/[.,_()]/g,' ').replace(/\s+/g,' ').trim()))
        return `<label>${label}<select data-column="${key}"><option value="-1">Не брать</option>${options(headers.map((h,i)=>h||'Столбец '+(i+1)),found)}</select></label>`
      }).join('')
      review.hidden=false
      preview()
      container.querySelector('.mapping').open=!valid.length
    }catch(error){
      if(stale())return
      status.textContent=error.message.startsWith('Проверьте')||error.message.startsWith('Нужны')||error.message.startsWith('Разделите')?error.message:'Не удалось прочитать таблицу. Проверьте формат и отсутствие пароля.'
    }
  }
  function preview(){
    valid=[]
    submit.disabled=true
    const map=Array.from(mapping.querySelectorAll('select'),select=>[select.dataset.column,Number(select.value)])
    const indexes=map.map(([,index])=>index).filter(index=>index>=0)
    const table=container.querySelector('.previewTable')
    if(new Set(indexes).size!==indexes.length){
      table.replaceChildren()
      status.textContent='Каждый столбец можно назначить только одному полю.'
      submit.textContent='Импортировать'
      return
    }
    const profiles=people.filter(p=>p?.scope===owner)
    const phones=new Set(profiles.map(p=>phoneKey(p.phone)).filter(Boolean))
    const identities=new Set(profiles.map(profileKey))
    const withoutPhone=new Set(profiles.filter(p=>!phoneKey(p.phone)).map(profileKey))
    const vacancies=scopeJobs()
    const stages=firms[owner]?.pipeline||[]
    const body=rows.map(({number,cells})=>{
      const values=Object.fromEntries(map.map(([key,index])=>[key,cells[index]||'']))
      const {surname,patronymic,vacancy,stage,...person}=values
      person.name=[surname,person.name,patronymic].filter(Boolean).join(' ')
      person.source||='Импорт'
      person.scope=owner
      const errors=[]
      let position,target
      if(!isReserve){
        const found=vacancy?vacancies.filter(j=>normalizeSearch(j.name)===normalizeSearch(vacancy)):[jobs[form.elements.job.value]]
        if(found.length!==1)errors.push(found.length?'Уточните вакансию':'Нет вакансии в базе')
        else position=found[0]
        target=stages.find(s=>stage?normalizeSearch(s.name)===normalizeSearch(stage):s.id===Number(form.elements.stage.value))
        if(!target)errors.push('Нет такого этапа')
        person.role||=position?.name||''
      }
      if(!person.name)errors.push('Нет имени')
      if(!person.role)errors.push('Нет должности')
      if(!/^\d+$/.test(person.years)||Number(person.years)>90)errors.push('Опыт от 0 до 90 лет')
      if(person.age&&(!/^\d+$/.test(person.age)||Number(person.age)>120))errors.push('Проверьте возраст')
      const phone=phoneKey(person.phone)
      const identity=profileKey(person)
      if(person.phone&&(phone.length<7||phone.length>15))errors.push('Проверьте телефон')
      if(phone?phones.has(phone)||withoutPhone.has(identity):identities.has(identity))errors.push('Возможный дубль')
      if(!errors.length){
        if(phone)phones.add(phone)
        else withoutPhone.add(identity)
        identities.add(identity)
        valid.push({person,jobId:jobs.indexOf(position),stageId:target?.id})
      }
      const fields=[number,person.name||'—',person.phone,person.role,person.years]
      if(!isReserve)fields.push(position?.name||vacancy,target?.name||stage)
      return `<tr>${fields.map(value=>`<td>${escapeHTML(value)}</td>`).join('')}<td class="${errors.length?'danger':'ready'}">${errors.join(' · ')||'Готово'}</td></tr>`
    }).join('')
    table.innerHTML=`<table><thead><tr><th>№</th><th>Кандидат</th><th>Телефон</th><th>Должность</th><th>Лет опыта</th>${isReserve?'':'<th>Вакансия</th><th>Этап</th>'}<th>Проверка</th></tr></thead><tbody>${body}</tbody></table>`
    status.textContent='Всего строк — '+rows.length+' · Готово — '+valid.length+' · Будет пропущено — '+(rows.length-valid.length)
    submit.textContent='Импортировать · '+valid.length
    submit.disabled=!valid.length
  }
  function commit(){
    if(!valid.length||firm!==owner||!dialog.open||!container.isConnected)return
    submit.disabled=true
    for(const {person,jobId,stageId} of valid){
      people.push(person)
      if(!isReserve)assign(people.length-1,jobId,stageId)
    }
    const added=valid.length
    valid=[]
    dialog.close()
    query=job=''
    render(1)
    notifyUser('Добавлено кандидатов — '+added+' · Пропущено — '+(rows.length-added))
  }
}
