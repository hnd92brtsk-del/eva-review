const lookup=$('#lookup')
const hits=$('#hits')
const root=document.documentElement
function applyTheme(dark){
  root.classList.toggle('dark',dark)
  document.querySelectorAll('.themeSwitch').forEach(button=>{
    button.textContent=dark?'Светлая тема':'Тёмная тема'
  })
}
function toggleTheme(){
  applyTheme(!root.classList.contains('dark'))
  try{localStorage.setItem('eva.theme',root.classList.contains('dark')?'dark':'light')}catch{}
}
let savedTheme
try{savedTheme=localStorage.getItem('eva.theme')}catch{}
applyTheme(savedTheme==='dark')
$('.finder').insertAdjacentHTML('afterbegin',icon('search'))
function closeFinder(){
  lookup.value=''
  hits.hidden=true
  hits.replaceChildren()
  lookup.setAttribute('aria-expanded','false')
  lookup.removeAttribute('aria-activedescendant')
}
function highlightHit(index){
  const buttons=hits.querySelectorAll('button')
  if(!buttons.length)return
  const active=buttons[(index+buttons.length)%buttons.length]
  for(const button of buttons)button.setAttribute('aria-selected',String(button===active))
  lookup.setAttribute('aria-activedescendant',active.id)
  active.scrollIntoView({block:'nearest'})
}
const normalizeSearch=value=>value.toLowerCase().replaceAll('ё','е').trim()
function findRecords(){
  const text=normalizeSearch(lookup.value)
  if(!text)return closeFinder()
  const tokens=text.split(/\s+/)
  const digits=text.replace(/\D/g,'')
  const matches=value=>tokens.every(token=>normalizeSearch(value).includes(token))
  const results=[]
  for(const item of scopeJobs()){
    if(matches(item.name))results.push({label:item.name,caption:'Вакансия · от '+item.min+' г.',open:()=>switchScope(firm,0,jobs.indexOf(item))})
  }
  people.forEach((person,id)=>{
    if(person?.scope!==firm||person.archive)return
    const byPhone=digits&&/^[+\d\s()\-]+$/.test(text)&&person.phone?.replace(/\D/g,'').includes(digits)
    if(!byPhone&&!matches([person.name,person.city,person.role].join(' ')))return
    const caption=['Кандидат',person.role,person.city].filter(Boolean).join(' · ')
    results.push({label:person.name,caption,open:()=>{
      if(firm===reserve)return editPerson(id)
      const entry=entries.findIndex(e=>inScope(e)&&e.person===id)
      if(entry>=0)detail(entry)
    }})
  })
  hits.innerHTML=`<small>${escapeHTML(scopeName())} · ${results.length?'Найдено '+results.length:'Совпадений нет'}</small>`
  results.forEach((item,index)=>{
    const button=document.createElement('button')
    button.id='hit-'+index
    button.setAttribute('role','option')
    button.tabIndex=-1
    button.innerHTML=`<b>${escapeHTML(item.label)}</b><small>${escapeHTML(item.caption)}</small>`
    button.onclick=()=>{
      closeFinder()
      item.open()
    }
    hits.append(button)
  })
  hits.hidden=false
  lookup.setAttribute('aria-expanded','true')
  lookup.removeAttribute('aria-activedescendant')
  highlightHit(0)
}
lookup.oninput=findRecords
lookup.onkeydown=event=>{
  if(event.key==='Escape')return closeFinder()
  const current=hits.querySelector('[aria-selected=true]')
  if(!current)return
  if(event.key==='Enter')return current.click()
  if(event.key==='ArrowDown'||event.key==='ArrowUp'){
    event.preventDefault()
    const index=Array.from(hits.querySelectorAll('button')).indexOf(current)
    highlightHit(index+(event.key==='ArrowDown'?1:-1))
  }
}
document.addEventListener('keydown',event=>{
  if((event.ctrlKey||event.metaKey)&&event.code==='KeyK'&&!document.body.classList.contains('locked')&&!$('dialog[open]')){
    event.preventDefault()
    lookup.focus()
    lookup.select()
  }
})
for(const type of ['pointerdown','focusin']){
  document.addEventListener(type,event=>{
    if(!event.target.closest('.finder')&&!hits.hidden)closeFinder()
  })
}
