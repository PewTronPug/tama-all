const names=['paradise','on','ps','id','idl','fouru','fouruplus','pluscolor','smart','pix','pixparty','tamago','friends']
const initial=()=>({coins:100,bank:0,bag:[],peer:[],equipped:{},log:[],visits:0,claims:[],serial:0})
const copy=value=>JSON.parse(JSON.stringify(value))

export function companionSave(storage,device,guard=()=>false){
  if(!names.includes(device))throw Error('Unknown sandbox')
  const key='tama-companion:play:v1:'+device
  const read=()=>{
    const raw=storage.getItem(key)
    return raw?JSON.parse(raw):{current:initial(),previous:null}
  }
  function write(expected,next){
    if(guard())throw Error('Sandbox is unavailable')
    if(storage.getItem(key)!==expected)throw Error('Sandbox changed in another tab. Try again.')
    storage.setItem(key,JSON.stringify(next))
  }
  return {
    view:()=>read().current,
    canUndo:()=>Boolean(read().previous),
    act(change){
      const expected=storage.getItem(key)
      const {current}=read()
      const next=copy(current)
      const message=change(next)
      next.log=[message,...next.log].slice(0,30)
      write(expected,{current:next,previous:current})
      return message
    },
    undo(){
      const expected=storage.getItem(key)
      const {previous}=read()
      if(!previous)return 'Nothing to undo'
      write(expected,{current:previous,previous:null})
      return 'Last action undone'
    }
  }
}
export function addItem(save,kind,name,color='#497d71'){
  name=String(name).trim().slice(0,40)
  if(!name||!/^#[0-9a-f]{6}$/i.test(color))throw Error('Choose a name and color')
  if(save.bag.length>=64)throw Error('Sandbox bag is full')
  const item={id:++save.serial,kind,name,color}
  save.bag.push(item)
  return item
}
export function gift(save,id,reverse=false){
  const [from,to]=reverse?[save.peer,save.bag]:[save.bag,save.peer]
  if(to.length>=64)throw Error('Recipient bag is full')
  const index=from.findIndex(item=>item.id===id)
  if(index<0)throw Error('Choose an item from the sender’s bag')
  const [item]=from.splice(index,1)
  to.push(item)
  return 'Gift received: '+item.name
}
