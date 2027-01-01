const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const vm=require('node:vm')
const fs=require('node:fs')
const html=fs.readFileSync('docs/index.html','utf8').replaceAll('\r\n','\n')
const script=html.split('<script>')[1].split('</script>')[0]
function demo(raw=null,framed=false){
 const fields={}
 const document={
  querySelector:k=>fields[k]??={dataset:{},setAttribute(){},focus(){},scrollIntoView(){},showModal(){},close(){}},
  addEventListener(){}
 }
 const localStorage={getItem(){return raw},setItem(k,v){raw=v},removeItem(k){assert.equal(k,'supplyguard.demo.v1');raw=null}}
 const events={}
 const window={top:framed?{}:undefined,scrollTo(){},addEventListener(k,f){events[k]=f}}
 const context=vm.createContext({document,localStorage,window,structuredClone,setTimeout(){},clearTimeout(){}})
 const run=s=>vm.runInContext(s,context)
 run(script)
 return {run,fields,localStorage,events,raw:()=>raw,view:()=>fields['#app'].innerHTML}
}
test('빌드한 코드와 스타일 한 개씩만 허용하고 외부 연결 및 폼 전송 차단',()=>{
 const policy=html.match(/Content-Security-Policy" content="([^"]+)"/)[1]
 for(const tag of ['script','style']){
  const matches=[...html.matchAll(new RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>','g'))]
  assert.equal(matches.length,1)
  const hash=createHash('sha256').update(matches[0][1]).digest('base64')
  assert.ok(policy.split('; ').includes(tag+"-src 'sha256-"+hash+"'"))
 }
 for(const type of ['default-src','frame-src','connect-src','object-src','form-action','base-uri'])assert.ok(policy.split('; ').includes(type+" 'none'"))
 assert.doesNotMatch(policy,/unsafe|https?:/)
 assert.doesNotMatch(html,/<(?:script|iframe|img)\b[^>]*\bsrc\s*=|<form\b/i)
 assert.doesNotMatch(script,/\b(?:fetch|eval|WebSocket|XMLHttpRequest|sendBeacon|EventSource)\s*\(/)
})
test('이전 형식 발주에서 고정 정보는 예시에서 복원하고 초안 및 이력은 텍스트로 표시',()=>{
 const state=JSON.parse(demo().run('JSON.stringify(blank())'))
 Object.assign(state.orders[0],{name:'<b>다른 품목</b>',vendor:'다른 업체',draft:'<b>편집본</b>',state:'승인',extra:'저장 제외'})
 state.logs.push({id:'PO-1024',rev:0,action:'<b>검토</b>',detail:'저장 확인',when:'오늘',extra:'저장 제외'})
 const d=demo(JSON.stringify(state))
 assert.doesNotMatch(d.view(),/다른 품목|다른 업체/)
 d.run('navigate(3)')
 assert.match(d.view(),/&lt;b&gt;편집본&lt;\/b&gt;/)
 d.run('navigate(4)')
 assert.match(d.view(),/&lt;b&gt;검토&lt;\/b&gt;/)
 assert.doesNotMatch(d.run('JSON.stringify(db)'),/저장 제외/)
})
test('잘못된 상태·일시·수량·보관 이력이면 임시 모드로 열고 기존 저장값 보호',()=>{
 for(const bad of [{mode:'기타'},{state:'알 수 없음'},{first:0},{later:'2027-02-30'},{check:'잘못된 시각'},{versions:[{}]},{draft:'가'.repeat(1801)}]){
  const state=JSON.parse(demo().run('JSON.stringify(blank())'))
  Object.assign(state.orders[0],bad)
  const raw=JSON.stringify(state),d=demo(raw)
  assert.equal(d.run('local'),false)
  d.run("log('확인','임시')")
  assert.equal(d.raw(),raw)
 }
})
test('손상된 JSON은 사용자가 초기화를 확정할 때만 제거',()=>{
 const d=demo('{')
 assert.equal(d.raw(),'{')
 d.run("actOn('confirm')")
 assert.equal(d.raw(),null)
 assert.equal(d.run('local'),true)
})
test('사용자가 입력한 메일 원문은 표시할 때 이스케이프하고 저장에서 제외',()=>{
 const d=demo()
 d.run("navigate(1);input=mail(order())+' <b>가상메모</b>';actOn('analyze')")
 assert.match(d.view(),/&lt;b&gt;가상메모&lt;\/b&gt;/)
 assert.doesNotMatch(d.raw(),/가상메모/)
})
test('일반 모드에서 승인 후 조건 변경 시 저장한 이전 버전을 다시 읽을 수 있음',()=>{
 const d=demo()
 d.run('navigate(3)')
 d.fields['#draft']={value:'편집한 초안'}
 d.run("actOn('approve');navigate(2);actOn('case2');actOn('commit')")
 const loaded=demo(d.raw())
 assert.equal(loaded.run('local'),true)
 assert.equal(loaded.run('order().versions[0].draft'),'편집한 초안')
 assert.equal(loaded.run('order().versions[0].state'),'승인')
 assert.equal(loaded.run('order().state'),'검토 대기')
})
test('다른 탭이 초기화한 기록을 오래된 탭에서 다시 저장하지 않음',()=>{
 const d=demo()
 d.run("log('확인','기존 기록')")
 d.localStorage.removeItem('supplyguard.demo.v1')
 d.run("log('확인','이전 탭')")
 assert.equal(d.raw(),null)
})
test('저장 공간이 부족하면 초안 저장 성공으로 안내하지 않음',()=>{
 const d=demo()
 d.localStorage.setItem=()=>{throw Error('quota')}
 d.run("navigate(3)")
 d.fields['#draft']={value:'임시 초안'}
 d.run("actOn('draftSave')")
 assert.match(d.fields['#toast'].textContent,/임시/)
 assert.match(d.view(),/임시/)
})
test('삭제 실패 시 현재 작업을 유지하고 실패 원인을 안내',()=>{
 const d=demo()
 d.run("log('검토','보존')")
 d.localStorage.removeItem=()=>{throw Error('access')}
 d.run("actOn('confirm')")
 assert.equal(d.run('db.logs.length'),1)
 assert.match(d.fields['#toast'].textContent,/지우지 못/)
})
test('다른 탭의 최신 데이터를 예전 초기화 요청으로 삭제하지 않음',()=>{
 const d=demo()
 d.run("actOn('reset')")
 d.localStorage.setItem('supplyguard.demo.v1','새 기록')
 d.run("actOn('confirm')")
 assert.equal(d.raw(),'새 기록')
})
test('일시가 잘못된 생산 조건은 저장 전에 거부',()=>{
 const d=demo()
 for(const check of ['2027-02-30T13:00','2027-01-12T24:00','2027-01-12T10:00:10']){
  assert.ok(d.run("issues({...order(),check:'"+check+"'}).length"))
 }
})
test('삽입된 데모는 일반 창의 기존 기록 조회·저장·삭제와 분리',()=>{
 const original=demo()
 original.run("log('확인','일반 창의 기록')")
 const framed=demo(original.raw(),true)
 assert.equal(framed.run('db.logs.length'),0)
 framed.run("log('확인','임시 기록');actOn('confirm')")
 assert.equal(framed.raw(),original.raw())
 assert.equal(framed.run('db.logs.length'),0)
})
test('이력 파일은 공개한 다섯 필드만 포함하고 원문과 초안을 제외',()=>{
 const d=demo()
 const file=d.run("historyJSON([{id:'PO-1024',action:'검토',rev:1,detail:'수량 확인',when:'오늘',draft:'편집 중',mail:'원문',extra:'미사용'}])")
 assert.deepEqual(Object.keys(JSON.parse(file)[0]).sort(),['action','detail','id','rev','when'])
})
test('다른 탭의 기록 변경을 감지하고 기존 화면 다운로드 차단',()=>{
 const d=demo()
 d.run("log('확인','이전 기록')")
 d.localStorage.removeItem('supplyguard.demo.v1')
 d.events.storage({key:'supplyguard.demo.v1'})
 assert.equal(d.run('local'),false)
 assert.match(d.fields['#storageNotice'].textContent,/다른 탭/)
 d.run("actOn('export')")
 assert.match(d.fields['#toast'].textContent,/최신 기록/)
})
