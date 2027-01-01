const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const {seed,mail,impact}=require('../src/engine')
const o=seed[0]
const ctx={}
vm.runInNewContext(['engine','review'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n'),ctx)
const {reviewMessage,evaluateReview,revise,preset,remaining}=ctx
test('메일 오류를 개별 수정하고 확인해야만 적용 가능',()=>{
 for(const [from,to,k,v] of [['4,000','4,100','total',4000],[o.id,'','id',o.id],[o.later,'미정','later',o.later],['2,500','2,100','late',2500]]){
  const r=reviewMessage(mail(o).replace(from,to))
  assert.equal(evaluateReview(o,r).ready,false)
  r.values[k]=v
  assert.equal(evaluateReview(o,r).ready,false)
  r.verified=true
  assert.equal(evaluateReview(o,r).ready,true)
 }
})
test('모호한 수량과 잘못된 날짜는 확인 표시만으로 통과하지 않음',()=>{
 for(const [k,v] of [['total','4,00,0'],['later','2027-02-30'],['later','2027-01-12'],['first','-30'],['part','X-99']]){
  const r=reviewMessage(mail(o));r.values[k]=v;r.verified=true
  assert.equal(evaluateReview(o,r).ready,false)
 }
})
test('수량이 같아도 원문 위치 구분',()=>{
 const r=reviewMessage(mail({...o,first:2000}))
 assert.ok(r.source.first.at<r.source.late.at)
})
test('동일 조건 승인 보존 및 변경 시 이전 버전 분리',()=>{
 const saved={...o,draft:'편집본',state:'승인'}
 assert.equal(revise(saved,{...saved}),saved)
 const next=revise(saved,preset(saved,2))
 assert.equal(next.state,'검토 대기')
 assert.equal(next.versions[0].draft,'편집본')
 assert.equal(next.versions[0].state,'승인')
 assert.equal(next.rev,1)
})
test('입력 재고 유지 및 2차 부족',()=>{
 const changed=preset({...o,stock:2000},2)
 assert.equal(changed.stock,2000)
 assert.deepEqual(impact(changed).risk.map(x=>x.gap),[1000,2200])
 assert.deepEqual(impact(preset(o,3)).risk.map(x=>x.gap),[0,1200])
 assert.equal(remaining(o.deadline),'1시간 남음')
})
test('배포 HTML 연습 시작부터 승인, 이력, 종료까지 저장소 격리',()=>{
 const elements={},listeners={}
 const document={
  querySelector:k=>elements[k]??={dataset:{},setAttribute(){},focus(){},scrollIntoView(){},showModal(){},close(){}},
  addEventListener:(k,f)=>{listeners[k]=f}
 }
 const localStorage={getItem(){return null},setItem(){throw Error('저장 시도')}}
 const c={document,window:{scrollTo(){},addEventListener(){}},structuredClone,localStorage,setTimeout(){},clearTimeout(){}}
 const js=fs.readFileSync('docs/index.html','utf8').split('<script>')[1].split('</script>')[0]
 vm.runInNewContext(js,c)
 const run=s=>vm.runInNewContext(s,c)
 c.actOn('help');c.actOn('tour')
 assert.match(elements['#app'].innerHTML,/2차 누적 <b>0개/)
 c.actOn('analyze');c.actOn('fill-total')
 assert.ok(elements['#apply'].disabled)
 listeners.input({target:{id:'verified',checked:true,dataset:{}}})
 assert.equal(elements['#apply'].disabled,false)
 c.actOn('apply')
 const html=()=>elements['#app'].innerHTML
 assert.match(html(),/data-act="case2"/)
 assert.doesNotMatch(html(),/data-act="commit"/)
 c.actOn('commit')
 assert.equal(run('order().mode'),'미정')
 c.actOn('case2')
 assert.match(html(),/data-act="commit"/)
 assert.doesNotMatch(html(),/data-act="case2"/)
 c.actOn('commit')
 assert.match(html(),/data-act="nav3"/)
 assert.doesNotMatch(html(),/data-act="commit"/)
 c.actOn('nav3')
 assert.match(html(),/최대 2,000개 우선 납품 문의/)
 assert.match(html(),/3,200개에는 1차 부족분이 포함/)
 document.querySelector('#draft').value='검토 문구'
 c.actOn('approve');c.actOn('nav4')
 assert.match(elements['#app'].innerHTML,/대응 승인/)
 assert.match(html(),/메일 총량 정정 4,100개 → 4,000개\n예정 입고량 4,000개 → 1,500개/)
 assert.match(html(),/실제 발송 없음 · 납품 일정은 확정되지 않았습니다/)
 assert.equal(run('order().state'),'승인')
 assert.equal(run('local'),true)
 c.actOn('leave')
 assert.equal(run('db.logs.length'),0)
})
