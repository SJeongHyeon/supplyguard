// Local fixture clock. All timestamps are factory wall-clock times in KST.
const now='2027-01-11T09:00'
const seed=[
 ['1024','A-17','수액세트 연결부','한빛메디컬',4000,1500,1000,3000,1200],
 ['1025','T-02','수액 튜브','세림폴리머',5000,2200,1800,3500,300],
 ['1026','F-01','미세 필터','온유바이오',3000,1200,2800,2000,600],
 ['1027','C-04','유량 조절기','한빛메디컬',2400,800,600,1800,400],
 ['1028','P-08','보호 캡','다온산업',6000,2000,5000,4000,700]
].map(([no,part,name,vendor,total,first,stock,need,next],i)=>({
 id:'PO-'+no,part,name,vendor,total,first,stock,need,next,
 original:'2027-01-11',later:'2027-01-13',check:'2027-01-11T16:00',
 start:'2027-01-12T09:00',second:'2027-01-12T14:00',deadline:'2027-01-11T10:00',
 mode:'미정',updated:false,rev:0
}))
const fmt=n=>n.toLocaleString('ko-KR')
function mail(o){
 return `안녕하세요. ${o.vendor}입니다.\n발주번호 ${o.id}, 부품 ${o.part}의 ${o.original} 납품분 ${fmt(o.total)}개 중 ${fmt(o.first)}개는 예정대로, 나머지 ${fmt(o.total-o.first)}개는 ${o.later}에 납품합니다.\n감사합니다.`
}
// Adapter boundary: return source offsets as well as typed candidates.
function extract(text){
 const all=(re)=>[...text.matchAll(re)].map(m=>({text:m[0],at:m.index}))
 const ids=all(/\bPO-\d+\b/gi), codes=all(/\b[A-Z]-\d+\b/gi)
 const dates=all(/(?:\d{4}\s*(?:년\s*|[-./]))?\d{1,2}\s*(?:월\s*|[-./])\d{1,2}일?/g)
 const nums=all(/[\d,]+\s*개/g)
 const fields=[ids[0],codes[0],dates[0],...nums,dates[1]]
 const errors=[]
 if(ids.length!==1)errors.push('발주번호를 한 번만 적어 주세요. 예) PO-1024')
 if(codes.length!==1)errors.push('부품 코드 한 개가 필요합니다. 예) A-17')
 if(dates.length!==2)errors.push('기존 납기와 변경 납기를 날짜로 입력하세요.')
 if(nums.length!==3||nums.some(n=>!/^(?:\d+|\d{1,3}(?:,\d{3})+)\s*개$/.test(n.text)))errors.push('총수량, 예정 수량, 지연 수량을 순서대로 개 단위로 적어 주세요.')
 if(/불확실|미정|취소|보류|예상|잠정|불가|다음\s*주|내일|모레|협의|[+-]\s*\d+개|\d[.]\d+개/.test(text))errors.push('미확정 표현 또는 지원하지 않는 수량입니다. 협력사에 확인하세요.')
 const amount=n=>{
  const v=n.text.replace(/\s*개$/,'')
  return /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(v)?Number(v.replaceAll(',','')):v
 }
 const [total,first,late]=nums.length===3?nums.map(amount):[]
 const date=(v,y)=>{
  if(!v)return ''
  let a=v.text.match(/\d+/g); if(a.length===2)a.unshift(y)
  let d=a.map(x=>x.padStart(2,'0')).join('-')
  return !isNaN(Date.parse(d))&&new Date(d).toISOString().startsWith(d)?d:''
 }
 const original=date(dates[0],''),later=dates.length===2?date(dates[1],original.slice(0,4)):''
 if(!original||!later||later<=original)errors.push('기존 날짜는 연도까지, 변경 날짜는 기존 납기 이후로 입력하세요.')
 if(!errors.length&&!(dates[0].at<nums[0].at&&nums[2].at<dates[1].at&&/예정대로|정상|기존대로/.test(text.slice(nums[1].at,nums[2].at))))errors.push('분할 납품 순서가 불분명합니다. 예시의 날짜·수량 순서를 확인하세요.')
 const candidates={id:ids[0],part:codes[0],original:dates[0],total:nums[0],first:nums[1],late:nums[2],later:dates[1]}
 return {errors,fields,candidates,id:ids.length===1?ids[0].text.toUpperCase():'',part:codes.length===1?codes[0].text.toUpperCase():'',total,first,late,original,later}
}
function validate(result,orders){
 const r=result,errors=[...r.errors]
 if(errors.length)return {errors}
 const o=orders.find(x=>x.id===r.id)
 if(!o)return {errors:['등록되지 않은 발주번호입니다.']}
 if(r.part!==o.part)errors.push('부품 코드가 발주서와 다릅니다.')
 if(r.original!==o.original)errors.push('기존 납기가 발주서와 다릅니다.')
 if(r.total!==o.total||r.first+r.late!==o.total||Math.min(r.first,r.late)<=0)errors.push('분할 수량의 합과 발주 총수량을 확인하세요. 발주량 '+fmt(o.total)+'개')
 return {errors,order:{...o,first:r.first,later:r.later}}
}
function validStamp(s,day=false){
 if(typeof s!=='string')return false
 const pattern=day?/^\d{4}-\d{2}-\d{2}$/:/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
 if(!pattern.test(s))return false
 const date=new Date(day?s:s+'Z')
 return Number.isFinite(date.getTime())&&date.toISOString().startsWith(s)
}
function issues(o){
 const bad=[]
 if(!validStamp(o.later,true)||!['deadline','check','start','second'].every(k=>validStamp(o[k])))return ['날짜와 시간을 연·월·일, 시·분까지 정확히 입력하세요.']
 for(const key of ['stock','need','next'])if(!Number.isInteger(o[key])||o[key]<(key==='stock'?0:1)||o[key]>1000000)bad.push('재고는 0 이상, 작업 필요량은 1 이상인 정수로 입력하세요. 최대 100만 개입니다.')
 if(!o.start||!o.second||o.start<=now||o.start>=o.second||o.second.slice(0,10)>=o.later)bad.push('두 작업을 시연 기준 시점 이후, 변경 납품일 전까지 순서대로 설정하세요.')
 if(!o.deadline||!o.check||o.check.slice(0,10)<o.original||o.deadline>=o.start)bad.push('검사 시각은 입고일 이후, 협상 마감은 첫 작업 전으로 입력하세요.')
 return [...new Set(bad)]
}
// Two alternatives for the same shipment. A shortage is backlogged, never counted as stock.
function plan(o,available){
 let balance=o.stock, pending=o.first
 return [o.start,o.second].map((time,i)=>{
  const demand=i?o.next:o.need
  const incoming=available&&time>o.check?pending:0
  pending-=incoming
  const before=balance
  balance+=incoming-demand
  return {time,demand,before,incoming,balance,gap:Math.max(0,-balance)}
 })
}
function impact(o){
 const ok=plan(o,true),late=plan(o,false)
 const risk=o.mode==='지연'?late:ok
 const worst=o.mode==='정상'?ok:late
 const status=risk.some(j=>j.gap)?'위험':worst.some(j=>j.gap)?'주의':'정상'
 return {ok,late,risk,worst,status}
}
if(typeof module!=='undefined')module.exports={seed,mail,extract,validate,issues,plan,impact}
