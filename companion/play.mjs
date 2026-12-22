import {inspectMeets,inspectPack,inspectJpeg,inspectQr,packKinds} from './imports.mjs'
import qr from './qrcode-generator.mjs'
import {companionSave,addItem,gift} from './save.mjs'
import {editions,checkParadise} from './devices/paradise.mjs'
import {virtualGuest} from './adapters/paradise-uart.mjs'
import {createSession} from './runner.mjs'

const creators={
  paradise:['Craft Room','Item','Food','Lab item'],
  on:['WebMeets Studio','Wallpaper','PNG Item','Food','Accessory'],
  ps:['Pocket Designer','Meal','Snack','Outfit','Room','Deco Pierce'],
  id:['Atelier','Photo dress','Background','Play / movie'],
  idl:['Atelier','Room','Meal','Snack','Item','Accessory','Clothes','Goods'],
  fouru:['Pack Workshop','Pack','Touch Card','Friend profile'],
  fouruplus:['4U+ Pack Workshop','4U+ Pack','Touch Card','Friend profile'],
  smart:['TamaSma Card Drawer','Meal','Snack','Toy / item','Accessory','Wallpaper','Clock face','Mini-game','Character shift'],
  friends:['Dream Town','Gift','Message','Jewelry'],
  tamago:['Gotchi Figure Rack','Figure'],
  pluscolor:['Tamatama Market','Market item'],
  pix:['Tama Code Studio','Item','Food','Playdate','Profile'],
  pixparty:['Party Code Studio','Item','Party','Playdate','Profile']
}
const sections={
  paradise:['Lab Visit','Microscope lookup'],on:['App Park','Station','Star Trail'],
  fouru:['Touch Spot','Gachapon'],fouruplus:['Touch Spot','Gachapon'],
  smart:['Station Drop'],ps:['Miracle Shop'],pluscolor:['Tamatama Market']
}
const gameNames={paradise:'Lab Job',ps:'Pocket Memory',pluscolor:'Market Memory',on:'Gotchi Points Game'}
const reward={tamago:'Claim TamaTown reward',on:'Claim Gotchi Points'}

export function installPlay(parent,device,locked){
  if(!Object.hasOwn(creators,device))return
  const store=companionSave(localStorage,device,()=>locked()||!root.isConnected)
  const root=document.createElement('section')
  root.className='playSandbox'
  parent.append(root)
  function el(tag,text='',into=root){
    const node=document.createElement(tag)
    node.textContent=text
    into.append(node)
    return node
  }
  function button(label,fn,into=root){
    const node=el('button',label,into)
    node.type='button'
    node.onclick=async()=>{
      node.disabled=true
      try{
        if(locked())throw Error('Sandbox unavailable')
        const message=await fn()
        if(message)status.textContent=message
      }catch(error){status.textContent=error.message}
      finally{node.disabled=false;draw()}
    }
    return node
  }
  function select(label,values,into=root){
    const field=el('label',label+' ',into)
    const list=el('select','',field)
    list.setAttribute('aria-label',label)
    for(const value of values)el('option',value,list).value=value
    return list
  }
  const [title,...kinds]=creators[device]
  el('h3',title)
  el('p','Live / Playable (Local Sandbox)').className='play-status'
  el('p','Locked — Needs Retail Fixture').className='retail-status'
  const status=el('output','Ready')
  status.setAttribute('role','status')
  const balance=el('p')
  const bag=el('ul')
  const peer=el('p')
  const log=el('ol')
  const editor=el('fieldset')
  el('legend','Create and customize',editor)
  const kind=select('Category',kinds,editor)
  const label=el('label','Name ',editor)
  const itemName=el('input','',label)
  itemName.maxLength=40
  itemName.value=kinds[0]
  kind.onchange=()=>{itemName.value=kind.value}
  const tint=el('label','Color ',editor)
  const color=el('input','',tint)
  color.type='color'
  color.value='#497d71'
  const staged=select('Bag item',[])
  const incoming=select('Peer B item',[])
  const filterLabel=el('label','Search bag A–Z ')
  const search=el('input','',filterLabel)
  search.type='search'
  search.oninput=draw
  const action=change=>store.act(change)
  button('Create item',()=>action(s=>{
    if(!kinds.includes(kind.value))throw Error('Category unavailable for this device')
    const item=addItem(s,kind.value,itemName.value,color.value)
    return item.name+' added to the Companion bag'
  }),editor)
  button('Customize item',()=>action(s=>{
    const item=s.bag.find(i=>i.id===Number(staged.value))
    if(!item||!itemName.value.trim())throw Error('Choose a bag item and enter a name')
    item.name=itemName.value.trim().slice(0,40)
    item.color=color.value
    return 'Customized '+item.name
  }),editor)
  const undo=button('Undo last action',()=>store.undo())
  function draw(){
    if(locked()||!root.isConnected)return
    const s=store.view()
    balance.textContent=`${s.coins} points · ${s.bank} banked · ${s.visits} visits`
    bag.replaceChildren()
    const selected=staged.value,received=incoming.value
    staged.replaceChildren()
    incoming.replaceChildren()
    const visible=[...s.bag].sort((a,b)=>a.name.localeCompare(b.name)).filter(i=>i.name.toLowerCase().includes(search.value.toLowerCase()))
    for(const i of visible){
      el('option',i.name,staged).value=i.id
      const row=el('li',i.name+' · '+i.kind+(Object.values(s.equipped).includes(i.id)?' · Equipped':''),bag)
      row.style.setProperty('--swatch',i.color)
      if(i.import?.art?.startsWith('data:image/png;base64,')){
        const art=el('img','',row)
        art.src=i.import.art
        art.alt=i.name+' preview'
      }
    }
    for(const i of s.peer)el('option',i.name,incoming).value=i.id
    if([...staged.options].some(x=>x.value===selected))staged.value=selected
    if([...incoming.options].some(x=>x.value===received))incoming.value=received
    peer.textContent=s.peer.length?'Peer B bag: '+s.peer.map(i=>i.name).join(', '):'Peer B bag is empty'
    log.replaceChildren()
    for(const event of s.log.slice(0,5))el('li',event,log)
    if(device==='paradise')for(const entry of (s.labLog||[]).slice(0,3))
      el('li',entry.edition+' · '+entry.action+' · items '+entry.before.items+' → '+entry.after.items+
        ' · visits '+entry.before.visits+' → '+entry.after.visits+
        (entry.breedingPreview?' · '+entry.breedingPreview:''),log)
    undo.disabled=!store.canUndo()
  }
  if(device==='paradise'){
    const a=select('Peer A edition',editions),b=select('Peer B edition',editions)
    const offer=select('Offer',['Send Item','Send Food','Lab Invite'])
    const slot=select('Sender',['Peer A','Peer B'])
    const sync=()=>{
      const neon=a.value==='Neon Planets'&&b.value==='Neon Planets'
      for(const option of [...offer.options].slice(1))option.disabled=!neon
      if(offer.selectedOptions[0]?.disabled)offer.selectedIndex=0
    }
    a.onchange=b.onchange=sync
    sync()
    const link=addLink('Play with a friend over the private relay','/#friends')
    link.hidden=location.pathname!=='/play/'
    let exchanging=false
    async function exchange(type){
      if(exchanging)throw Error('An exchange is already in progress')
      checkParadise(a.value,b.value,type)
      const edition=a.value
      const reverse=slot.value==='Peer B'
      const id=Number(reverse?incoming.value:staged.value)
      let interrupted=false
      const stop=()=>{interrupted=true}
      a.addEventListener('change',stop,{once:true})
      b.addEventListener('change',stop,{once:true})
      const runner=createSession({
        profile:{device,edition,action:type,rounds:4,validate:()=>checkParadise(edition,b.value,type)},
        guards:()=>interrupted||locked()||document.hidden||!root.isConnected?'CANCELLED':null,
        make:(epoch,role)=>virtualGuest(epoch,1,()=>{},{edition,action:type,role})
      })
      exchanging=true
      try{
        runner.arm()
        runner.confirm()
        for(let i=0;i<4;i++){
          status.textContent='Local exchange · '+(i+1)+' of 4'
          await new Promise(resolve=>setTimeout(resolve,85))
          runner.step()
        }
        if(runner.receipt().teardownReason!=='COMPLETE')throw Error('Local exchange discarded')
        return action(s=>{
          const counts=()=>({items:(reverse?s.bag:s.peer).length,visits:s.visits})
          const before=counts()
          let message
          if(type==='Playdate'){
            s.visits++
            message=edition+' playdate finished · breeding preview: paired planet colors'
          }else if(type==='Lab Invite'){
            s.visits++
            message='Neon Lab invite accepted in the Companion Save'
          }else{
            const item=(reverse?s.peer:s.bag).find(i=>i.id===id)
            if(type==='Send Food'&&item?.kind!=='Food')throw Error('Choose food from the sender’s bag')
            message=gift(s,id,reverse)
          }
          s.labLog=[{edition,action:type,role:reverse?0:1,before,after:counts(),
            breedingPreview:type==='Playdate'?'Paired planet colors':null},...(s.labLog||[])].slice(0,32)
          return message
        })
      }finally{
        exchanging=false
        a.removeEventListener('change',stop)
        b.removeEventListener('change',stop)
      }
    }
    button('Play Local Playdate',()=>exchange('Playdate'))
    button('Send Gift',()=>exchange(offer.value))
  }
  if(device==='on'){
    const textInput=el('input','',editor)
    textInput.type='file'
    textInput.accept='.txt'
    textInput.setAttribute('aria-label','MyMeets file')
    const version=select('Compatibility tag',['Unspecified','Fairy v057','Magic v058'],editor)
    button('Stage MyMeets Item',async()=>{
      const file=textInput.files[0],edition=version.value
      if(!file||file.size>65536)throw Error('Choose a MyMeets .txt record under 64 KB')
      const meta=inspectMeets(new Uint8Array(await file.arrayBuffer()),edition)
      return action(s=>{
        const item=addItem(s,meta.kind,meta.name)
        item.import={...meta,format:'MyMeets',compatibility:'Declared tag only'}
        return 'Parsed & Staged in Sandbox · Retail Install: LOCKED'
      })
    },editor)
    const png=el('input','',editor)
    png.type='file'
    png.accept='image/png'
    png.setAttribute('aria-label','Preview local PNG art')
    const image=el('canvas','',editor)
    image.width=image.height=96
    image.hidden=true
    let art=null
    png.onchange=async()=>{
      art=null
      image.hidden=true
      const file=png.files[0]
      if(!file||file.size>262144||file.type!=='image/png')return
      const hdr=new DataView(await file.slice(0,24).arrayBuffer())
      if(hdr.byteLength!==24||hdr.getUint32(0)!==0x89504e47||hdr.getUint32(4)!==0x0d0a1a0a||
         hdr.getUint32(12)!==0x49484452||hdr.getUint32(16)>512||hdr.getUint32(20)>512)return
      const url=URL.createObjectURL(file)
      try{
        const picture=new Image()
        picture.src=url
        await picture.decode()
        if(locked()||!root.isConnected||png.files[0]!==file)return
        const ctx=image.getContext('2d')
        ctx.clearRect(0,0,96,96)
        ctx.drawImage(picture,0,0,96,96)
        image.hidden=false
        art=image.toDataURL('image/png')
        status.textContent='Local artwork preview'
      }catch{status.textContent='PNG could not be opened'}
      finally{URL.revokeObjectURL(url)}
    }
    button('Stage PNG',()=>action(s=>{
      if(!art)throw Error('Preview a PNG first')
      if(!['Wallpaper','PNG Item'].includes(kind.value))throw Error('Choose Wallpaper or PNG Item')
      addItem(s,kind.value,itemName.value,color.value).import={format:'PNG',art}
      return 'Parsed & Staged in Sandbox · Retail Install: LOCKED'
    }),editor)
  }
  function addLink(text,href){
    const link=el('a',text)
    link.href=href
    return link

  }
  if(packKinds[device]){
    const file=el('input','',editor)
    file.type='file'
    file.accept='.jpg,.jpeg,.json'
    file.setAttribute('aria-label','Sandbox pack or JPEG')
    button('Stage Pack or Photo',async()=>{
      const selected=file.files[0]
      if(!selected||selected.size>262144)throw Error('Choose a pack or JPEG under 256 KB')
      let meta
      if(/\.json$/i.test(selected.name))meta=inspectPack(device,JSON.parse(await selected.text()))
      else{
        const bytes=new Uint8Array(await selected.arrayBuffer())
        const size=inspectJpeg(bytes)
        const url=URL.createObjectURL(selected)
        try{
          const img=new Image()
          img.src=url
          await img.decode()
          if(img.naturalWidth!==size.width||img.naturalHeight!==size.height)throw Error('JPEG_DIMENSION_MISMATCH')
          const canvas=document.createElement('canvas')
          canvas.width=size.width
          canvas.height=size.height
          const ctx=canvas.getContext('2d')
          ctx.drawImage(img,0,0)
          const data=ctx.getImageData(0,0,size.width,size.height).data
          const colors=new Set()
          for(let p=0;p<data.length;p+=4)colors.add((data[p]<<16)|(data[p+1]<<8)|data[p+2])
          if(colors.size>256)throw Error('JPEG_PALETTE_EXCEEDS_SANDBOX_LIMIT')
          meta={...size,colors:colors.size,name:selected.name.slice(0,40),
            kind:'Unclassified artwork',format:'JPEG',art:canvas.toDataURL('image/png')}
        }finally{URL.revokeObjectURL(url)}
      }
      return action(s=>{
        const item=addItem(s,meta.kind,meta.name)
        item.import=meta
        return 'Parsed & Staged in Sandbox · Retail Install: LOCKED'
      })
    },editor)
  }
  if(device==='friends')button('Send to Peer B',()=>action(s=>gift(s,Number(staged.value))))
  if(device==='friends')button('Return to Peer A',()=>action(s=>gift(s,Number(incoming.value),true)))
  if(['smart','ps','tamago','fouru','fouruplus','idl','id'].includes(device))
    button(device==='smart'?'Equip Card':device==='ps'?'Switch Deco Pierce':'Equip selection',()=>action(s=>{
      const i=s.bag.find(i=>i.id===Number(staged.value))
      if(!i||(device==='ps'&&i.kind!=='Deco Pierce'))throw Error('Choose a compatible bag item')
      if(device==='smart'){
        const ids=Object.values(s.equipped)
        const group=s.bag.filter(item=>ids.includes(item.id)&&item.kind===i.kind)
        if(group.length>=4&&!ids.includes(i.id))throw Error('This card category holds four entries')
        s.equipped[i.id]=i.id
      }else s.equipped.slot=i.id
      return 'Equipped '+i.name
    }))
  if(device==='smart')button('Empty card',()=>action(s=>{s.equipped={};return 'Card slot cleared'}))
  for(const place of sections[device]||[])button(place,()=>action(s=>{
    if(place.includes('Market')||place.includes('Shop')){
      if(s.coins<10)throw Error('You need 10 points')
      s.coins-=10
      return 'Bought '+addItem(s,'Shop item',place+' souvenir').name
    }
    if(place==='Microscope lookup'){
      const match=s.bag.find(i=>String(i.id)===itemName.value.trim())
      if(!match)throw Error('For a local Lab code, enter a bag item number (first item is 1)')
      return 'Lab lookup: '+match.name
    }
    s.visits++
    if(['Gachapon','Bingo','Slots'].includes(place)){
      if(s.coins<5)throw Error('You need 5 points')
      s.coins-=5
      return 'Won '+addItem(s,'Prize',place+' prize '+s.visits).name
    }
    if(place==='Touch Spot'&&s.visits%3===0)addItem(s,'Prize','Touch milestone '+s.visits)
    return 'Visited '+place+' · visit '+s.visits
  }))
  if(device==='fouru'||device==='fouruplus'){
    const arcade=el('fieldset')
    el('legend','Prize arcade',arcade)
    const reels=el('output','Choose a number for Bingo or spin the slots.',arcade)
    const choice=select('Bingo number',['1','2','3'],arcade)
    const drawPrize=label=>action(s=>{
      if(s.coins<5)throw Error('You need 5 points')
      s.coins-=5
      const pick=()=>1+Math.floor(Math.random()*3)
      const values=label==='Bingo'?[pick()]:[pick(),pick(),pick()]
      const won=label==='Bingo'?values[0]===Number(choice.value):values.every(v=>v===values[0])
      if(won)addItem(s,'Prize',label+' prize')
      reels.textContent=values.join(' · ')+(won?' · Prize added':' · Try again')
      return label+' · '+(won?'prize won':'no prize')+' · 5 points spent'
    })
    button('Draw Bingo',()=>drawPrize('Bingo'),arcade)
    button('Spin Slots',()=>drawPrize('Slots'),arcade)
  }
  if(device==='pluscolor')for(const direction of [1,-1])button(direction===1?'Deposit 10':'Withdraw 10',()=>action(s=>{
    if((direction===1?s.coins:s.bank)<10)throw Error('Not enough points')
    s.coins-=direction*10
    s.bank+=direction*10
    return direction===1?'Deposited 10 points':'Withdrew 10 points'
  }))
  if(reward[device])button(reward[device],()=>action(s=>{
    const day=new Date().toISOString().slice(0,10)
    if(s.claims.includes(day))throw Error('Today’s reward is already claimed')
    s.claims=[day,...s.claims].slice(0,30)
    s.coins+=20
    return '20 points claimed'
  }))
  if(gameNames[device]){
    const game=el('fieldset')
    el('legend',gameNames[device],game)
    const clue=el('output','',game)
    let sequence='',answer='',round=0
    button('Start round',()=>{
      sequence=String(1+round%3)+String(1+(round+1)%3)+String(1+(round+2)%3)
      round++
      answer=''
      clue.textContent='Remember '+sequence
      const shown=sequence
      setTimeout(()=>{if(sequence===shown)clue.textContent='Repeat the pattern'},1500)
    },game)
    for(const number of ['1','2','3'])button(number,()=>{
      if(!sequence||clue.textContent.startsWith('Remember'))return
      answer+=number
      if(answer.length===3){
        const won=answer===sequence
        sequence=''
        clue.textContent=won?'Matched!':'Try another round'
        if(won)return action(s=>{s.coins+=15;return '15 points earned'})
      }
    },game)
  }
  if(device==='pix'||device==='pixparty'){
    const mode=select('Scan mode',device==='pix'?['Item','Playdate','Profile']:['Item','Playdate','Profile','Party'])
    const frame=el('output','Scanner closed')
    const canvas=el('canvas')
    canvas.hidden=true
    canvas.setAttribute('aria-label','Companion-only QR code')
    const code=el('input')
    code.setAttribute('aria-label','Local code')
    code.autocomplete='off'
    button('Show Local QR',()=>{
      const item=store.view().bag.find(i=>i.id===Number(staged.value))
      if(!item||item.kind!==mode.value)throw Error('Choose an item matching the code mode')
      code.value='TAMA-COMPANION:1:'+device+':'+mode.value+':'+item.id
      const encoded=qr(0,'M')
      encoded.addData(code.value)
      encoded.make()
      const n=encoded.getModuleCount()
      canvas.width=canvas.height=(n+8)*4
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='#fff'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.fillStyle='#000'
      for(let row=0;row<n;row++)for(let col=0;col<n;col++)
        if(encoded.isDark(row,col))ctx.fillRect((col+4)*4,(row+4)*4,4,4)
      canvas.hidden=false
    })
    const qrFile=el('input')
    qrFile.type='file'
    qrFile.accept='.txt,.png'
    qrFile.setAttribute('aria-label','Import Companion QR payload')
    button('Load QR Payload',async()=>{
      const file=qrFile.files[0]
      if(!file||file.size>262144)throw Error('Choose a Companion QR export under 256 KB')
      let payload
      if(/\.png$/i.test(file.name)){
        const png=new DataView(await file.slice(0,24).arrayBuffer())
        if(png.byteLength!==24||png.getUint32(0)!==0x89504e47||png.getUint32(4)!==0x0d0a1a0a||
           png.getUint32(12)!==0x49484452||png.getUint32(16)>512||png.getUint32(20)>512)
          throw Error('Choose a PNG QR image up to 512 × 512')
        const url=URL.createObjectURL(file)
        try{
          const img=new Image()
          img.src=url
          await img.decode()
          const decoding=document.createElement('canvas')
          decoding.width=img.naturalWidth
          decoding.height=img.naturalHeight
          const ctx=decoding.getContext('2d')
          ctx.drawImage(img,0,0)
          const {data,width,height}=ctx.getImageData(0,0,decoding.width,decoding.height)
          const {default:decode}=await import('./jsqr.mjs')
          payload=decode(data,width,height,{inversionAttempts:'dontInvert'})?.data
          if(!payload)throw Error('No QR payload found')
        }finally{URL.revokeObjectURL(url)}
      }else{
        if(file.size>128)throw Error('QR payload text is too long')
        payload=(await file.text()).trim()
      }
      const parsed=inspectQr(device,payload)
      if(locked()||!root.isConnected)return
      mode.value=parsed.kind
      code.value=payload
      return 'QR payload loaded · open the sandbox scanner to use it'
    })
    button('Export QR Image',()=>{
      if(canvas.hidden)throw Error('Show a Companion QR first')
      const link=document.createElement('a')
      link.href=canvas.toDataURL('image/png')
      link.download='companion-code.png'
      link.click()
    })
    button('Export QR Payload',()=>{
      inspectQr(device,code.value.trim())
      const link=document.createElement('a')
      link.href='data:text/plain;charset=utf-8,'+encodeURIComponent(code.value.trim())
      link.download='companion-code.txt'
      link.click()
    })
    let active=false
    button('Open Scan',()=>{active=true;frame.textContent='Sandbox camera open · choose a bag entry'})
    button('Close Scan',()=>{active=false;frame.textContent='Scanner closed'})
    button('Scan QR',()=>{
      if(!active)throw Error('Open the sandbox scanner first')
      const {id,kind}=inspectQr(device,code.value.trim())
      if(kind!==mode.value)throw Error('Use a matching Companion code category')
      const result=action(s=>{
        const item=s.bag.find(i=>i.id===id)
        if(!item||item.kind!==mode.value)throw Error('Choose a matching local code category')
        if(mode.value==='Playdate'||mode.value==='Party')s.visits++
        else addItem(s,'Scan reward',item.name+' receipt',item.color)
        return 'Local code accepted: '+item.name
      })
      active=false
      frame.textContent='Sandbox scan finished'
      return result
    })
  }
  draw()
}
