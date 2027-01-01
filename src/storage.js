// Treat browser storage as untrusted. Reconstruct only supported demo fields.
function restoreDemo(raw){
 function requireValid(ok){
  if(!ok)throw new Error('Invalid demo record')
 }
 function list(value,max){
  requireValid(Array.isArray(value)&&value.length<=max)
  return value
 }
 function text(value,max){
  requireValid(typeof value==='string'&&value.length<=max)
  return value
 }
 function stamp(v,day=false){
  const s=text(v,16)
  requireValid(day?/^\d{4}-\d{2}-\d{2}$/.test(s):/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s))
  const date=new Date(day?s:s+'Z')
  requireValid(Number.isFinite(date.getTime())&&date.toISOString().startsWith(s))
  return s
 }
 function revision(n){
  requireValid(Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER)
  return n
 }
 function snapshot(o){
  requireValid(o.state==null||['승인','보류','검토 대기'].includes(o.state))
  return {rev:revision(o.rev),state:o.state??'검토 대기',draft:o.draft==null?null:text(o.draft,1800)}
 }
 function field(k,v,total){
  requireValid(tracked.includes(k))
  if(k==='later')return stamp(v,true)
  if(['check','deadline','start','second'].includes(k))return stamp(v)
  if(k==='mode')requireValid(['미정','정상','지연'].includes(v))
  else requireValid(Number.isInteger(v)&&v>=(k==='stock'?0:1)&&v<=(k==='first'?total-1:1000000))
  return v
 }
 requireValid(typeof raw==='string'&&raw.length<=1000000)
 const data=JSON.parse(raw)
 requireValid(list(data.orders,seed.length).length===seed.length)
 const orders=seed.map((base,i)=>{
  const saved=data.orders[i]
  requireValid(saved.id===base.id)
  const o={...base,...snapshot(saved),updated:saved.updated===true}
  for(const k of tracked)o[k]=field(k,saved[k],base.total)
  requireValid(!issues(o).length)
  o.versions=list(saved.versions??[],10).map(v=>({
   ...snapshot(v),amendments:list(v.amendments,tracked.length).map(entry=>{
    requireValid(Array.isArray(entry)&&entry.length===3)
    const [k,b,a]=entry
    return [k,field(k,b,base.total),field(k,a,base.total)]
   })
  }))
  return o
 })
 const logs=list(data.logs,80).map(r=>{
  requireValid(seed.some(o=>o.id===r.id))
  return {id:r.id,rev:revision(r.rev),action:text(r.action,60),detail:text(r.detail,1400),when:text(r.when,100)}
 })
 return {orders,logs}
}
