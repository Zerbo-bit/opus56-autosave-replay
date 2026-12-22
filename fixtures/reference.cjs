function createEditor(store) {
 const docs=new Map()
 let current
 function open(id) {
  if(!docs.has(id)) docs.set(id,{id,text:store.read(id),status:'saved',ver:0,running:false})
  current=docs.get(id)
 }
 async function flush(d) {
  d.status='saving'
  if(d.running)return
  d.running=true
  while(true) {
   const v=d.ver
   let ok=true
   try {await store.write(d.id,d.text)} catch {ok=false}
   if(v===d.ver){d.status=ok?'saved':'error';break}
  }
  d.running=false
 }
 function input(text){current.text=text;current.ver++;void flush(current)}
 function retry(){if(current.status==='error') void flush(current)}
 function view(){const {id,text,status}=current;return {id,text,status}}
 return {open,input,retry,view}
}
module.exports={createEditor}
