const {test}=require('node:test')
const assert=require('node:assert/strict')
const {seed,mail,extract,validate,plan,impact,issues}=require('../src/engine')
const o=seed[0],text=mail(o),read=t=>validate(extract(t),seed)
test('발주 5건의 원문과 일곱 추출값 대조',()=>{
 for(const x of seed){
 const t=mail(x)
 assert.deepEqual(read(t).order,x)
 for(const f of extract(t).fields)assert.equal(t.slice(f.at,f.at+f.text.length),f.text)
 }
})
test('한국어 날짜와 분할 수량 수정',()=>{
 const r=read(text.replace('2027-01-11','2027년 1월 11일').replace('2027-01-13','1월 13일').replace('1,500','1,800').replace('2,500','2,200'))
 assert.equal(impact(r.order).ok[0].gap,200)
})
for(const [from,to] of [['PO-1024',''],['PO-1024','PO-9999'],['A-17','F-01'],['1,500','1,600'],['1,500','1,50'],['2027-01-13','미정'],['2027-01-13','2027-02-30'],['2027-01-13','2027-01-10'],['예정대로','취소'],['납품합니다','납품합니다 PO-1024']]){
 test('계산 보류 '+from+' → '+to,()=>assert.ok(read(text.replace(from,to)).errors.length))
}
test('정상 및 지연, 중복 입고 배제, 미충족 이월',()=>{
 assert.deepEqual(plan(o,true).map(j=>j.gap),[500,1700])
 assert.deepEqual(plan(o,false).map(j=>j.gap),[2000,3200])
 assert.equal(impact({...o,mode:'지연'}).risk[0].gap,2000)
})
test('투입 정각은 사용 불가, 다음 작업에만 반영',()=>{
 assert.deepEqual(plan({...o,check:o.start},true).map(j=>j.gap),[2000,1700])
})
test('재고 충분, 주의, 위험',()=>assert.deepEqual(seed.map(x=>impact(x).status),['위험','주의','정상','위험','정상']))
test('2차만 부족 및 재고 수정',()=>{
 assert.deepEqual(plan({...o,stock:3000},false).map(j=>j.gap),[0,1200])
 assert.equal(impact({...o,stock:2000}).ok[0].gap,0)
})
test('재고와 작업 순서 검증',()=>{
 for(const x of [{stock:-1},{need:0},{next:1.2},{stock:NaN},{second:o.start},{second:o.later+'T09:00'},{check:''}])assert.ok(issues({...o,...x}).length)
})
test('두 작업 수량 보존',()=>{
 for(const stock of [0,500,3000,9800])for(const check of [o.check,o.start,o.second])for(const ok of [true,false]){
 const jobs=plan({...o,stock,check},ok)
 assert.equal(jobs[1].balance,stock+(ok&&check<o.second?o.first:0)-o.need-o.next)
 }
})
