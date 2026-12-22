const field=document.querySelector('#device')
const notes=document.querySelector('#notes')
const save=document.querySelector('#save')
const status=document.querySelector('#status')
const guide=document.querySelector('#guide')
const guides={
  p1:[
    ['Gen 1 care chart','Egg → Babytchi → Marutchi. Teen branches: Tamatchi and Kuchitamatchi.'],
    ['Gen 1 adult roster','Mametchi, Ginjirotchi, Maskutchi, Kuchipatchi, Nyorotchi and Tarakotchi. Special adults vary by release. Bill appears in the original international release.'],
    ['Gen 1 discipline and care','When your pet calls, check hunger, happiness, and whether it needs sleep or medicine. Discipline is for a false care call or refusal while it needs care. Record missed calls and missed discipline separately.'],
    ['Gen 1 weight and games','The direction game raises happiness and reduces weight. Snacks can help happiness and increase weight. Turn out the lights at bedtime. Check weight on the device status screen.']
  ],
  p2:[
    ['Gen 2 care chart','Egg → Shirobabytchi → Tonmarutchi. Teen branches: Tongaritchi and Hashitamatchi.'],
    ['Gen 2 adult roster','Mimitchi, Pochitchi, Zukkitchi, Hashizoutchi, Takotchi and Kusatchi. The original international special adult is Zatchi. Japanese releases have different special characters.'],
    ['Gen 2 discipline and care','Watch for unmet care calls and false attention calls. Feed meals for hunger, play for happiness, and treat illness promptly. Record the stage and the type of missed call with each observation.'],
    ['Gen 2 weight and number game','Guess whether the next number is higher or lower. Play to improve happiness and reduce weight. Use the device status screen to read weight and avoid relying on a copied Gen 1 target.']
  ]
}
const chart={
  p1:{
    edition:'1996–97 classic P1',
    stages:'Babytchi always becomes Marutchi. 0–1 child care misses lead to Tamatchi. 2+ lead to Kuchitamatchi. Discipline ≥75% selects teen branch A and ≤50% branch B.',
    rows:[
      ['Mametchi','Tamatchi A','0–2','100%'],
      ['Ginjirotchi','Tamatchi A / B','0–2','75% / 100%'],
      ['Maskutchi','Tamatchi A / B','0–2','≤50% / ≤75%'],
      ['Kuchipatchi','Tamatchi A / Kuchitamatchi A','3+ / 0–2','100%'],
      ['Nyorotchi','Tamatchi A / B; Kuchitamatchi A / B','3+; 0–2','75% / 100%'],
      ['Tarakotchi','Tamatchi A / B; Kuchitamatchi A / B','3+; see branch reference','≤50% / ≤75%']
    ],
    secret:'Maskutchi can lead to Oyajitchi (Japanese) or Bill (English) on a classic no-discipline route.',
    weight:'Marutchi minimum 10. Kuchitamatchi minimum 20. Mametchi minimum 30.',
    source:'https://thaao.net/tama/p1/?p=chara'
  },
  p2:{
    edition:'Japanese P2 Series 1',
    stages:'Shirobabytchi always becomes Tonmarutchi. 0–1 child care misses lead to Tongaritchi. 2+ lead to Hashitamatchi. Record the discipline percentage to distinguish the teen branches.',
    rows:[
      ['Mimitchi','Tongaritchi A','0–2','100%'],
      ['Pochitchi','Tongaritchi A / B','0–2','75% / 100%'],
      ['Zuccitchi','Tongaritchi A / B','0–2','≤50% / ≤75%'],
      ['Hashizoutchi','Tongaritchi A / Hashitamatchi A','3+ / see branch reference','100%'],
      ['Takotchi','Tongaritchi A / B','3+*','≤50% / ≤75%'],
      ['Takotchi','Hashitamatchi A / B','Discipline branch','≤50% / ≤75%'],
      ['Kusatchi','Tongaritchi A / B','3+*','75% / 100%'],
      ['Kusatchi','Hashitamatchi A / B','Discipline branch','75% / 100%']
    ],
    secret:'Zuccitchi can lead to Sekitoritchi on the Series 1 no-discipline route. Series 2 uses Charitchi. English releases use Zatchi.',
    weight:'Tonmarutchi minimum 10. Mimitchi minimum 30. Hashizoutchi minimum 20. Kusatchi minimum 10. *The reference disagrees on whether these Tongaritchi branches begin at two or three misses. Three is listed in its stage chart, and the two-miss edge is unverified.',
    source:'https://thaao.net/tama/p2/?p=chara'
  }
}
function addChart(model){
  const data=chart[model]
  const block=document.createElement('details')
  const heading=document.createElement('summary')
  heading.textContent=data.edition+' evolution thresholds'
  block.append(heading)
  const describe=value=>{
    const message=document.createElement('p')
    message.textContent=value
    block.append(message)
  }
  describe(data.stages)
  const table=document.createElement('table')
  const header=table.createTHead().insertRow()
  for(const name of ['Adult','Teen route','Care misses','Discipline']){
    const cell=document.createElement('th')
    cell.scope='col'
    cell.textContent=name
    header.append(cell)
  }
  const body=table.createTBody()
  for(const values of data.rows){
    const row=body.insertRow()
    for(const value of values)row.insertCell().textContent=value
  }
  block.append(table)
  describe(data.secret)
  describe(data.weight)
  const source=document.createElement('a')
  source.href=data.source
  source.textContent='Thaao’s release-specific character reference'
  block.append(source)
  guide.append(block)
}
const locked=()=>{
  try{
    const raw=localStorage.getItem('tama-all:kids-lock:v1')
    return raw!==null&&JSON.parse(raw)?.active!==false
  }catch{return true}
}
const key=()=> 'tama-companion:archive:v1:'+(field.value==='p2'?'p2':'p1')
if(new URL(location.href).searchParams.get('device')==='p2')field.value='p2'
function load(){
  notes.disabled=field.disabled=save.disabled=locked()
  notes.value=locked()?'':localStorage.getItem(key())||''
  guide.replaceChildren()
  if(!locked())for(const [title,text] of guides[field.value]){
    const entry=document.createElement('details')
    const summary=document.createElement('summary')
    summary.textContent=title
    const paragraph=document.createElement('p')
    paragraph.textContent=text
    entry.append(summary,paragraph)
    guide.append(entry)
  }
  if(!locked()){
    addChart(field.value)
    const disclaimer=document.createElement('p')
    disclaimer.textContent='Read-Only Archive. Exact evolution thresholds depend on firmware and release. This guide does not read live care misses or predict an evolution.'
    guide.append(disclaimer)
  }
  if(locked())status.textContent='Archive unavailable in Kids Mode'
}
field.onchange=load
addEventListener('storage',load)
save.onclick=()=>{
  if(locked())return load()
  try{localStorage.setItem(key(),notes.value);status.textContent='Notes saved on this device'}
  catch{status.textContent='Unable to save notes'}
}
load()
if(!locked()&&'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(()=>{})
