const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const vm=require('node:vm')
const fs=require('node:fs')
const html=fs.readFileSync('docs/index.html','utf8').replaceAll('\r\n','\n')
const script=html.split('<script>')[1].split('</script>')[0]
function demo(raw=null){
 const fields={}
 const document={
  querySelector:k=>fields[k]??={dataset:{},setAttribute(){},focus(){},scrollIntoView(){},close(){}},
  addEventListener(){}
 }
 const localStorage={getItem(){return raw},setItem(k,v){raw=v},removeItem(k){assert.equal(k,'supplyguard.demo.v1');raw=null}}
 const context=vm.createContext({document,localStorage,window:{scrollTo(){},addEventListener(){}},structuredClone,setTimeout(){},clearTimeout(){}})
 const run=s=>vm.runInContext(s,context)
 run(script)
 return {run,fields,raw:()=>raw,view:()=>fields['#app'].innerHTML}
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
