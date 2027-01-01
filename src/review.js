// The original message is immutable during review. Candidate values are a separate record.
const columns = {
 id:'발주번호',part:'부품 코드',original:'기존 납기',total:'발주 총량',
 first:'예정 입고량',late:'지연 수량',later:'변경 납기'
}
const keys=Object.keys(columns)
const amounts=['total','first','late']
function parseAmount(s){
 const text=String(s).trim()
 return /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text)?Number(text.replaceAll(',','')):NaN
}
function reviewMessage(text){
 const raw=extract(text)
 const source=raw.candidates
 const initial={}
 for(const field of keys)initial[field]=raw[field]??''
 return {source,initial,values:{...initial},warnings:raw.errors,verified:false}
}
function evaluateReview(o,review){
 const v={...review.values}, faults={}
 for(const k of amounts){
  v[k]=parseAmount(v[k])
  if(!Number.isSafeInteger(v[k])||v[k]<1)faults[k]='양의 정수 입력'
 }
 for(const k of ['id','part','original','total']){
  if(v[k]!==o[k])faults[k]='발주서와 대조 필요'
 }
 const validDate=/^\d{4}-\d{2}-\d{2}$/.test(v.later)&&!isNaN(Date.parse(v.later))&&new Date(v.later).toISOString().startsWith(v.later)
 if(!validDate||v.later<=o.original)faults.later='기존 납기 이후 날짜 필요'
 if(!faults.first&&!faults.late&&v.first+v.late!==o.total){
  faults.first=faults.late='분할 합계 불일치'
 }
 const edited=keys.filter(k=>String(review.initial[k])!==String(review.values[k]))
 const changed={...o,first:v.first,later:v.later}
 const batchError=Object.keys(faults).length?'':issues(changed)[0]
 const needsConfirmation=edited.length>0||review.warnings.length>0
 return {faults,edited,changed,needsConfirmation,batchError,
  ready:!batchError&&!Object.keys(faults).length&&(!needsConfirmation||review.verified)}
}
const tracked=['first','later','stock','need','next','deadline','check','start','second','mode']
function different(a,b){return tracked.some(k=>a[k]!==b[k])}
function revise(old,candidate){
 if(!different(old,candidate))return old
 const amendments=tracked.filter(k=>old[k]!==candidate[k]).map(k=>[k,old[k],candidate[k]])
 const archived={rev:old.rev,draft:old.draft,state:old.state,amendments}
 return {...candidate,updated:true,rev:old.rev+1,state:'검토 대기',draft:null,
  versions:[archived,...(old.versions||[])].slice(0,10)}
}
function preset(current,index){
 const base=seed.find(o=>o.id===current.id)
 if(index===0)return {...current,stock:base.stock,need:base.need,next:base.next,deadline:base.deadline,check:base.check,start:base.start,second:base.second,mode:base.mode}
 if(index===1)return {...current,stock:current.need+current.next}
 if(index===2)return {...current,mode:'지연'}
 return {...current,stock:current.need,mode:'지연'}
}
function remaining(t){
 const m=Math.round((Date.parse(t+'Z')-Date.parse(now+'Z'))/60000)
 if(m<=0)return '마감 경과'
 return [Math.floor(m/60)?Math.floor(m/60)+'시간':'',m%60?m%60+'분':'','남음'].filter(Boolean).join(' ')
}
