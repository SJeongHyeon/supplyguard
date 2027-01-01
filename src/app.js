const $=s=>document.querySelector(s)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=(key,w=19)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${icons[key].map(([t,a])=>`<${t} ${Object.entries(a).map(([k,v])=>k+'="'+v+'"').join(' ')}/>`).join('')}</svg>`
const tabs=['대시보드','납기 변경 분석','생산·재고','대응 관리','분석 이력']
const tabIcons=['LayoutDashboard','ScanText','Boxes','ListChecks','History']
const key='supplyguard.demo.v1'
let db,local=true,page=0,sel=0,filter='전체',input='',result=null,preview=null
const blank=()=>({orders:structuredClone(seed),logs:[]})
const embedded=window.self!==window.top
let baseline,storageWarning=''
function temporary(reason){
 local=false
 storageWarning=reason
}
if(embedded){
 db=blank()
 temporary('다른 화면 안에서 열린 데모는 기존 기록과 분리됩니다.')
}else try{
 baseline=localStorage.getItem(key)
 db=baseline===null?blank():restoreDemo(baseline)
}catch{
 db=blank()
 temporary('저장소를 읽을 수 없거나 기록 형식이 올바르지 않습니다.')
}
const order=()=>db.orders[sel]
const stat=s=>`<span class="badge ${s}">${s}</span>`
const time=t=>t.slice(5).replace('-','/').replace('T',' ')
const btn=(txt,act,ic='',cl='')=>`<button class="${cl}" data-act="${act}">${ic?icon(ic,17):''}${txt}</button>`
const go=(txt,act)=>btn(txt+icon('ArrowRight',16),act,'','plain red')
const mark=`<svg width="34" height="38" viewBox="0 0 36 40" aria-hidden="true"><path fill="#dc2436" d="M18 1 34 7v12q0 11-16 20Q2 30 2 19V7Z"/><path d="M5 20h7l3-8 5 15 3-7h8" fill="none" stroke="white" stroke-width="3" stroke-linejoin="round"/></svg>`
let session=null, originalInput='', pending=null
function checkStorage(){
 if(baseline===undefined)return false
 try{
  if(localStorage.getItem(key)===baseline)return true
  temporary('다른 탭에서 기록을 변경하거나 지웠습니다. 최신 기록은 새로고침 후 확인하세요.')
 }catch{temporary('저장소에 접근할 수 없습니다.')}
 return false
}
function storageNotice(){
 return local||session?'':storageWarning+' 새 변경 사항은 이 탭에만 임시로 남습니다.'
}
function refreshNotice(){
 const el=$('#storageNotice')
 if(el){el.textContent=storageNotice();el.hidden=!el.textContent}
}
function checkOtherTab(){
 if(local&&!checkStorage())refreshNotice()
}
window.addEventListener('storage',e=>{
 if(e.key===key||e.key===null)checkOtherTab()
})
window.addEventListener('pageshow',checkOtherTab)
function save(){
 if(session||!local)return
 try{
  const raw=JSON.stringify(db)
  // Do not replace a readable record with a snapshot that cannot be restored.
  restoreDemo(raw)
  if(!checkStorage())return
  localStorage.setItem(key,raw)
  baseline=raw
 }catch{temporary('저장 공간 또는 데이터 형식 문제로 브라우저에 저장하지 못했습니다.')}
}
function clearRecords(){
 if(!checkStorage())return false
 try{
  localStorage.removeItem(key)
  if(localStorage.getItem(key)!==null)return false
  baseline=null;local=true;storageWarning=''
  return true
 }catch{
  temporary('브라우저에서 기록 삭제를 허용하지 않았습니다.')
  return false
 }
}
function log(action,detail,o=order()){
 db.logs.unshift({action,detail,id:o.id,when:new Date().toLocaleString('ko-KR'),rev:o.rev})
 db.logs=db.logs.slice(0,80);save()
}
let timer
function toast(s){if(session&&s.startsWith('변경 저장'))return;$('#toast').textContent=s;$('#toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,3200)}
function selectOrder(){
 if(session)return '<b>PO-1024 · 연습 중</b>'
 return `<select aria-label="발주 선택" id="order">${db.orders.map((o,i)=>`<option value="${i}" ${i===sel?'selected':''}>${o.id} · ${o.name}</option>`).join('')}</select>`
}
function heading(t,sub,actions=''){
 return `<div class="heading"><div><h1>${t}</h1><p>${sub}</p></div><div class="actions">${actions}</div></div>`
}
function render(){
 $('#app').innerHTML=`<header class="${session?'practicing':''}"><div class="wrap bar"><button class="brand" data-act="nav0">${mark}SupplyGuard</button><nav>${tabs.map((t,i)=>btn(t,'nav'+i,tabIcons[i],i===page?'active':'')).join('')}</nav><div class="actions"><span class="demo">데모</span>${btn('시연 안내','help','CircleHelp','plain')}</div></div></header>
 <main class="wrap"><p id="storageNotice" role="alert" class="alert" ${storageNotice()?'':'hidden'}>${storageNotice()}</p>${progress()}${[home,analysis,inventory,response,historyPage][page]()}</main>
 <footer class="wrap"><span>SupplyGuard &nbsp; / &nbsp; 가상 제조 데이터 · 규칙 기반 분석 · 외부 전송 없음</span>${session?'연습용 데이터 · 저장되지 않음':btn('시연 초기화','reset','RotateCcw','plain')}</footer>`
}
function home(){
 const list=db.orders.map(o=>impact(o).status)
 const values=[list.length,...['위험','주의','정상'].map(s=>list.filter(x=>x===s).length)]
 const o=order(),a=impact(o)
 return heading('공급 현황','수액세트 조립 라인　 /　 2027년 1월 11일 월요일 09:00 기준 · '+(session?'연습용 발주': '납기 변경 반영 예시'),btn('납기 변경 분석','nav1','Plus','primary'))+
 `<section class="kpis">${['전체 발주','생산 위험','주의 필요','공급 정상'].map((t,i)=>`<button data-act="filter${i}"><i class="tile t${i}">${icon(['Package','TriangleAlert','Clock','ShieldCheck'][i],23)}</i><div>${t}<strong>${values[i]}<small> 건</small></strong></div>${icon('ChevronRight',16)}</button>`).join('')}</section>
 <div class="split"><section><div class="row"><h2>작업별 재고 전망</h2>${selectOrder()}</div>
 ${chart(o,a)}<div class="footrow"><span>${stat(a.status)}　${summary(o)}</span>${go('조건 변경','nav2')}</div></section>
 <section><div class="row"><h2>주요 일정</h2><small class="red">협상 ${remaining(o.deadline)}</small></div>${timeline(o)}${go('대응안 확인','nav3')}</section></div>
 ${table()}`
}
function range(a,i=0){
 const lo=a.risk[i].gap,hi=a.worst[i].gap
 return fmt(lo)+(lo===hi?'':' ~ '+fmt(hi))+'개'
}
function timeline(o){
 const items=[[o.deadline,'납기 조정 마감','협력사에 우선 납품 가능 여부 확인'],[o.check,'입고 검사 예정',fmt(o.first)+'개 · '+o.mode],[o.start,'1차 조립 시작',fmt(o.need)+'개 필요'],[o.second,'2차 조립 시작',fmt(o.next)+'개 필요']]
 return `<div class="timeline">${items.sort((a,b)=>a[0].localeCompare(b[0])).map(([t,label,desc])=>`<div><b>${label}</b><time>${time(t)}</time><small>${desc}</small></div>`).join('')}</div>`
}
function chart(o,a){
 const good=[o.stock,o.stock+o.first,...a.ok.map(j=>j.balance)]
 const bad=[o.stock,o.stock,...a.late.map(j=>j.balance)]
 // Show the opening scenario, then the inventory available at each work start.
 good[1]=o.stock+a.ok[0].incoming
 const step=Math.ceil(Math.max(1,...[...good,...bad].map(Math.abs))/200)*100
 const y=n=>116-n/step*46,x=i=>80+i*164
 const point=(n,i)=>x(i)+','+y(n)
 const line=ns=>ns.map(point).join(' ')
 return `<div class="legend"><span>${o.part} · 순재고 (개)</span><em>예정대로 통과</em><em class="delay">검사 지연</em></div><div class="chart"><svg viewBox="0 0 630 250" role="img" aria-label="순재고가 음수이면 부족량입니다"><defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#f04455" stop-opacity=".15"/><stop offset="1" stop-color="#f04455" stop-opacity="0"/></linearGradient></defs>
 ${[-2,-1,0,1,2].map(i=>`<path d="M64 ${y(i*step)} H620" stroke="${i?'#e8ebef':'#9ba3b1'}" stroke-dasharray="${i?'3 3':'0'}"/><text x="55" y="${y(i*step)+4}" text-anchor="end">${fmt(i*step)}</text>`).join('')}
 <polygon points="${line(bad)} 572,212 80,212" fill="url(#wash)"/>
 ${[good,bad].map((ns,k)=>`<g stroke="${k?'#dd263b':'#334b68'}" fill="white"><polyline fill="none" stroke-width="3" stroke-linejoin="round" stroke-dasharray="${k?'7 5':'0'}" points="${line(ns)}"/>${ns.map((n,i)=>`<circle stroke-width="2.7" cx="${x(i)}" cy="${y(n)}" r="4.5"><title>${fmt(n)}개</title></circle>`).join('')}</g>`).join('')}
 ${['현재','1차 투입 전','1차 작업 후','2차 작업 후'].map((s,i)=>`<text x="${x(i)}" y="239" text-anchor="middle">${s}</text>`).join('')}
 </svg></div>`
}
function table(){
 return `<section id="orders"><div class="row"><h2>발주별 생산 영향</h2><div class="switch">${['전체','위험','주의','정상'].map((s,i)=>btn(s,'filter'+i,'',filter===s?'on':'')).join('')}</div></div><div class="scroll"><table><thead><tr>${['발주번호','부품명','협력사','납기 변경','1차 부족','2차 누적 부족','상태','상세'].map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${db.orders.map((o,i)=>{
 const a=impact(o)
 if(filter!=='전체'&&a.status!==filter)return ''
 return `<tr><td>${btn(o.id,'pick'+i,'','plain')}</td><td>${o.name} <small>${o.part}</small></td><td>${o.vendor}</td><td>${o.first===o.total?'01/11 전량':'01/11 → '+time(o.later)}</td><td>${range(a)}</td><td>${range(a,1)}</td><td>${stat(a.status)} ${reason(a)}</td><td>${btn('분석','mail'+i,'ArrowUpRight','plain')}</td></tr>`
 }).join('')||'<tr><td colspan="8">해당 상태의 발주가 없습니다.</td></tr>'}</tbody></table></div><small>상태는 두 작업을 모두 반영합니다. 순재고가 음수이면 해당 수량만큼 부족합니다.</small></section>`
}


function reason(a){
 if(a.status==='정상')return ''
 return (a.status==='주의'?'검사 지연 시 ':'')+(a.worst[0].gap?'1차부터':'2차만')+' 부족'
}
function summary(o){
 const a=impact(o)
 return `1차 부족 <b>${range(a)}</b> · 2차 누적 <b>${range(a,1)}</b>`
}
function timing(o){
 return `협상 마감 ${time(o.deadline)} (${remaining(o.deadline)}) · 검사 예정 ${time(o.check)}`+
 (o.deadline<o.check?' · 검사 전에 협상 마감':'')
}
const instructions=[
 '새 메일에서 ‘발주 대조 및 분석’을 누르세요.',
 '협력사가 4,000개로 정정했습니다. ‘발주서 값’으로 고친 뒤 확인란을 체크하고 ‘변경안 적용’을 누르세요.',
 '‘검사 지연’을 선택하고 ‘조건 저장 및 재계산’을 누른 뒤 ‘대응안 확인’으로 이동하세요.',
 '문의 초안을 읽고 ‘검토 승인’을 누르세요. ‘분석 이력’을 확인한 뒤 ‘연습 종료’로 돌아오세요.'
]
function progress(){
 if(!session&&![1,2,3].includes(page))return ''
 const step=page===1?Number(!!result):page===2?2:3
 const saved=order().mode==='지연'
 const hint=page===4?'연습 완료 · 아래 기록을 확인한 뒤 ‘연습 종료’를 누르면 원래 화면으로 돌아갑니다.':
 page===3&&order().state==='승인'?'문의 초안 검토를 마쳤습니다. ‘분석 이력’을 누르세요.':
 page===2?saved?'검사 지연 조건을 저장했습니다. ‘대응안 확인’을 누르세요.':
 preview?'검사 지연을 선택했습니다. ‘조건 저장 및 재계산’을 누르세요.':'입고 검사가 두 작업 이후에 끝나는 상황을 가정합니다. ‘검사 지연’을 누르세요.':instructions[step]
 return `<div class="track"><div class="steps">${['메일 접수','정보 검증','영향 분석','대응 승인'].map((t,i)=>{
  const done=i<step||page===4
  return `<span class="${done?'done':i===step?'current':''}" ${!done&&i===step?'aria-current="step"':''}>${done?icon('Check',15):i+1} ${t}</span>`
 }).join('')}</div>
 ${session?`<div class="row"><b role="status">${hint}</b>${btn('연습 종료','leave','',page===4?'primary':'plain')}</div>`:''}</div>`
}
function guidedInventory(o){
 const saved=order().mode==='지연'
 const a=impact(o), delayed=o.mode==='지연'
 const [text,action]=saved?['대응안 확인','nav3']:delayed?['조건 저장 및 재계산','commit']:['검사 지연','case2']
 return heading('생산·재고 시뮬레이션','검사 결과가 나오기 전에 협력사와 납품 일정을 협의해야 합니다.',selectOrder())+
 `<section class="scenario"><div class="row"><h2>${o.name} · ${o.part}</h2>${stat(saved?'저장 완료':delayed?'검사 지연 선택됨':'검사 미정')}</div>
 <div class="schedule">${icon('Clock')}<b>협상 마감 ${o.deadline.slice(-5)} · ${remaining(o.deadline)}</b> 검사 예정 ${o.check.slice(-5)}</div>
 <div class="compare"><div><small>1차 부족 · ${time(o.start)}</small><strong>${range(a)}</strong>필요 ${fmt(o.need)}개 − 재고 ${fmt(o.stock)}개${delayed?'':' − 검사 통과분'}</div>
 <div class="pink"><small>2차 누적 부족 · ${time(o.second)}</small><strong>${range(a,1)}</strong>1차 부족분 포함 · 2차 필요 ${fmt(o.next)}개</div></div>
 <div class="next"><div><b>${saved?'저장 완료 · 첫 작업에 필요한 수량부터 문의합니다.':delayed?'선택 완료 · 아직 저장되지 않았습니다.':'검사가 늦어지면 얼마나 부족할까요?'}</b>
 <p>${delayed?`예정 입고 ${fmt(o.first)}개는 두 작업 전에 사용할 수 없습니다.`:'범위의 작은 값은 검사 통과 시, 큰 값은 지연 시 부족량입니다.'}</p></div>
 ${btn(text,action,'ArrowRight','primary')}</div>
 <details><summary>입고 일정과 계산 근거</summary><p>${time(o.original)} 예정 입고 ${fmt(o.first)}개 · ${time(o.later)} 지연 입고 ${fmt(o.total-o.first)}개</p>${outcome(o)}</details></section>`
}
function contactReason(o){
 const a=impact(o)
 const i=a.worst.findIndex(j=>j.gap)
 if(i<0)return '두 작업 모두 부족한 수량이 없습니다.'
 const target=Math.min(a.worst[i].gap,o.total-o.first)
 return `<div class="contact"><b>${i+1}차 작업을 위해 최대 ${fmt(target)}개 우선 납품 문의</b>
 <p>${o.mode==='지연'&&i===0?`1차 필요 ${fmt(o.need)}개 − 재고 ${fmt(o.stock)}개 = ${range(a)} 부족. `:''}2차까지 누적 부족량 ${range(a,1)}에는 1차 부족분이 포함됩니다.</p></div>`
}
function followAction(action){
 if(!session)return
 const el=$('main [data-act="'+action+'"]')
 el?.focus({preventScroll:true})
 el?.scrollIntoView({block:'nearest'})
}
function analysis(){
 const o=order()
 return heading('납기 변경 분석',timing(o),selectOrder())+`<div class="split even review">
 <section><div class="row"><h2>${session?'새 메일 도착 · 한빛메디컬':'협력사 메일'}</h2>${result?btn('입력으로 돌아가기','back','','plain'):''}</div>
 ${result?'<pre id="original">'+esc(input)+'</pre>':`${session?'':`<div class="chips">${['정상 예시','수량 오류','번호 누락','납기 미정'].map((x,i)=>btn(x,'sample'+i)).join('')}</div>`}
 <textarea autocomplete="off" id="mail" ${session?'readonly':''} maxlength="2600" aria-label="납기 변경 메일" spellcheck="false">${esc(input)}</textarea>
 <p>${session?'메일의 총량과 두 납품 수량의 합이 맞는지 확인해 보세요.':'가상 메일만 사용하세요. 개인정보와 실제 발주 정보는 입력하지 마세요. 발주 1건의 기존 날짜, 총량, 예정 입고량, 지연 수량, 변경 날짜 순서로 읽습니다.'}</p>
 ${btn('발주 대조 및 분석','analyze','ScanText','primary full')}`}
 <div class="note">${icon('FileText')}<div><b>발주서　${o.id} · ${o.part}</b><p>${o.original} 전량 ${fmt(o.total)}개 · ${o.name}</p></div></div>
 ${result?`<p>수정할 항목을 선택하면 원문에서 해당 부분이 강조됩니다. 원문은 그대로 유지됩니다.</p>
 <details><summary>정보가 불확실한가요? 협력사 확인 요청</summary><p>반영을 보류하고 아래 문구로 확인하세요. 이 데모에서는 메일을 보내지 않습니다.</p><textarea readonly aria-label="확인 요청 문구">안녕하세요. ${o.id} (${o.part}) 발주 총 ${fmt(o.total)}개에 대해 기존 납기 입고량, 지연 수량과 확정 납품일을 회신 부탁드립니다. 감사합니다.</textarea></details>`:''}</section>
 <section id="panel" tabindex="-1">${result?reviewPanel():`<div class="empty">${icon('ScanText',40)}<h3>${session?'변경 전 · 4,000개 전량 입고':'메일과 발주서를 비교하세요'}</h3><p>${session?summary(o):'예시를 고른 뒤 ‘발주 대조 및 분석’을 누르세요.'}</p></div>`}</section></div>`
}
function reviewPanel(){
 return `<div class="row"><h2>항목 확인 및 수정</h2>${btn('수정 취소','undo','RotateCcw','plain')}</div>
 <div id="feedback" role="status"></div>
 ${keys.map(k=>`<div class="entry"><label for="v-${k}">${columns[k]}</label><input id="v-${k}" data-field="${k}" ${session?'readonly':''} type="${['later','original'].includes(k)?'date':'text'}" maxlength="32" value="${esc(result.values[k])}" aria-describedby="err-${k}">
 <small id="err-${k}"></small>${['id','part','original','total'].includes(k)?btn('발주서 값','fill-'+k):!session&&['first','late'].includes(k)?btn('잔량 계산','fill-'+k):''}</div>`).join('')}
 ${session?'<div class="reply"><b>협력사 정정 회신 · 연습용</b><br>메일에 적힌 4,100개를 4,000개로 정정합니다.</div>':''}
 <label class="verify"><input type="checkbox" id="verified">${session?'정정 회신과 발주서가 모두 4,000개임을 확인했습니다.':'발주서와 협력사 회신으로 수정·보류 항목을 확인했습니다.'}</label>
 <div class="dock"><div id="difference"></div><button class="primary full" data-act="apply" id="apply">변경안 적용</button></div>`
}
function checkFields(){
 const o=order(),r=evaluateReview(o,result)
 if(session)r.changed.mode='미정'
 for(const k of keys){
  const el=$('#v-'+k)
  el.setAttribute('aria-invalid',!!r.faults[k])
  const helper=el.parentElement?.querySelector('button')
  if(helper){
   helper.setAttribute('aria-label',columns[k]+' '+helper.textContent)
   helper.hidden=!['first','late'].includes(k)&&!r.faults[k]
  }
  $('#err-'+k).textContent=r.faults[k]|| (r.edited.includes(k)?'수정됨':'')
 }
 $('#verified').checked=result.verified
 $('#verified').disabled=!!(Object.keys(r.faults).length||r.batchError)
 $('.verify').hidden=!r.needsConfirmation
 const count=Object.keys(r.faults).length
 const msg=count?'계산 보류 · 표시된 '+count+'개 항목을 확인하세요.':r.batchError|| (r.needsConfirmation&&!result.verified?'수량과 날짜가 맞습니다. 확인 후 아래에 체크하세요.':'검증 완료')
 $('#feedback').textContent=session&&r.faults.total?'메일 4,100개 ≠ 발주서 4,000개 · ‘발주서 값’을 누르세요.':msg+(result.warnings.length?' · 원문에 누락되거나 불확실한 정보가 있습니다.':'')
 $('#apply').disabled=!r.ready
 if(session){
  $('.track b').textContent='연습 · '+(count||r.batchError?'발주 총량 옆 ‘발주서 값’을 눌러 메일 수량을 바로잡으세요.':result.verified?'변경 전후 부족량을 비교하고 ‘변경안 적용’을 누르세요.':'협력사가 발주 총량을 4,000개로 정정했다고 가정합니다. 아래 확인란을 체크하세요.')
 }
 const changed=different(o,r.changed)
 $('#apply').textContent=count||r.batchError?'오류 수정 후 반영':changed?'변경안 적용':'생산·재고 확인'
 $('#difference').innerHTML=count||r.batchError?'발주 총량 '+fmt(o.total)+'개 = 예정 입고량 + 지연 수량':(changed?
 `예정 입고 ${fmt(o.first)} → ${fmt(r.changed.first)}개 · 지연분 ${o.first===o.total?'없음':time(o.later)} → ${time(r.changed.later)}<br>변경 전 ${summary(o)}<br>변경 후 ${summary(r.changed)}`:'이미 반영된 조건과 동일 · 승인 및 초안 유지<br>'+summary(o))
}
function highlight(e){
 const k=e.target.dataset.field
 if(!k||!result)return
 const f=result.source[k],at=f?.at,end=at+f?.text.length
 $('#original').innerHTML=f?esc(input.slice(0,at))+'<mark>'+esc(f.text)+'</mark>'+esc(input.slice(end)):esc(input)
 const mark=$('#original mark')
 if(mark)$('#original').scrollTop=mark.offsetTop-80
}
document.addEventListener('focusin',highlight)

function outcome(o){
 const a=impact(o)
 return `<div class="compare">${[a.ok,a.late].map((items,k)=>`<div class="${k?'pink':''}"><small>1차 · ${k?'전량 검사 지연':'예정 시각 통과'}</small><strong>${fmt(items[0].gap)}개 부족</strong><small>${fmt(o.need)} − ${fmt(o.stock)} − ${fmt(items[0].incoming)}</small></div>`).join('')}</div>`
}
function deadlineNote(o){
 const uncertain=o.mode==='미정'
 return `<div class="alert">${icon('CalendarClock')}<div><b>${o.deadline<=now?'협상 마감 경과':uncertain&&o.deadline<o.check?'검사 결과보다 협상 마감이 빠릅니다':'납기 조정 마감 '+time(o.deadline)}</b><p>${uncertain?'투입 전 사용 가능 여부가 불확실합니다. 두 경우를 함께 공유하세요.':'선택한 조건은 시뮬레이션입니다.'} 추가 납품분도 투입 전 검사 통과가 필요합니다.</p><small>${timing(o)}</small></div></div>`
}
function inventory(){
 const o=preview||order()
 if(session)return guidedInventory(o)
 const controls=[['stock','잔여 재고 (개)'],['need','1차 필요량 (개)'],['next','2차 필요량 (개)'],['deadline','협상 마감'],['check','검사 완료 예정'],['start','1차 작업 시작'],['second','2차 작업 시작']]
 return heading('생산·재고 시뮬레이션','가상 생산 계획 · 검사 완료 시각이 작업 시작과 같으면 투입할 수 없습니다.',selectOrder())+
 `<div class="split invert"><section><div class="row"><h2>${o.name}</h2><small>${o.part}</small></div><p>1/11 입고 예정 ${fmt(o.first)}개 · ${time(o.later)} 지연 ${fmt(o.total-o.first)}개</p>
 <div class="chips">${['기본값 복원','재고 충분','검사 지연','2차 부족'].map((t,i)=>btn(t,'case'+i)).join('')}</div>
 <small>${'검사 지연은 검사만 바꿉니다. 재고 충분은 재고를, 2차 부족은 재고와 검사를 바꿉니다.'}</small><div id="conditions">${controls.map(([k,t],i)=>`<label>${t}<input data-k="${k}" type="${i<3?'number':'datetime-local'}" value="${o[k]}"></label>`).join('')}
 <label>검사 시나리오<select data-k="mode">${['미정','정상','지연'].map(x=>`<option ${o.mode===x?'selected':''}>${x}</option>`).join('')}</select></label></div>
 ${btn('조건 저장 및 재계산','commit','RefreshCw','primary full')}</section>
 <section id="live">${live(o)}</section></div>`
}
function live(o){
 const bad=issues(o)
 if(bad.length)return '<p class="alert">'+bad.join(' ')+'</p>'
 const a=impact(o)
 return `<div class="row"><h2>작업별 부족량</h2>${stat(a.status)} ${reason(a)}</div><h3>${summary(o)}</h3><details><summary>검사별 1차 계산식 보기</summary>${outcome(o)}</details>
 <div class="scroll"><table><thead><tr><th>작업</th><th>필요량</th><th>누적 부족 예상</th></tr></thead><tbody>${a.ok.map((j,i)=>`<tr><td>${time(j.time)}</td><td>${fmt(j.demand)}개</td><td><b>${range(a,i)}</b></td></tr>`).join('')}</tbody></table></div>
 <p>검사 미정은 두 경우를 모두 반영합니다. 정상은 예정 시각에 통과, 지연은 두 작업 이후 통과를 가정합니다. 앞 작업의 미충족 수량은 다음 작업에 이월합니다.</p>
 ${deadlineNote(o)}<div class="row"><small>${different(o,order())?'미저장 · 저장 시 이전 초안은 보관되고 재검토가 필요합니다.':local?'저장된 조건 · 동일 조건은 승인 상태 유지':'임시 조건 · 새로고침하면 변경 내용이 사라집니다.'}</small>${different(o,order())?'':go('대응안 확인','nav3')}</div>`
}
function recommend(o){
 const a=impact(o),i=a.worst.findIndex(j=>j.gap)
 if(i<0)return '현재 두 작업에 부족한 수량이 없습니다. 기존 납품 일정대로 진행해 주세요.'
 const j=a.worst[i],target=Math.min(j.gap,o.total-o.first)
 return `안녕하세요. ${o.id} (${o.part}) 납기 조정 문의입니다.\n${time(j.time)} 작업 기준 부족 예상량은 ${range(a,i)}입니다. 2차까지 누적 부족 예상량은 ${range(a,1)}입니다. 지연 물량 중 최대 ${fmt(target)}개의 우선 납품 가능 수량과 가장 빠른 도착 시간을 알려 주세요. 작업 전 입고 검사를 마칠 수 있도록 일정을 협의하고자 합니다.\n감사합니다.`
}
function response(){
 const o=order(),a=impact(o)
 return heading('대응 관리',session?'문의 초안만 검토합니다. 실제 메일 발송은 없습니다.':'검토 및 승인 결과는 이 브라우저에만 남습니다. 메일은 발송되지 않습니다.',selectOrder())+
 `<div class="split even"><section><div class="row"><h2>구매팀 · 협력사 문의 초안</h2>${stat(o.state||'검토 대기')}</div><p>${session?'연습용 초안입니다.':'저장한 초안과 이전 버전은 브라우저에 남습니다. 가상 정보만 입력하세요.'}</p>
 ${contactReason(o)}
 <textarea autocomplete="off" spellcheck="false" id="draft" ${session&&o.state==='승인'?'readonly':''} maxlength="1800" aria-label="담당자 메일 초안">${esc(o.draft??recommend(o))}</textarea>
 <div class="actions">${session&&o.state==='승인'?btn('분석 이력','nav4','ArrowRight','primary'):btn('보류','hold')+btn('초안 저장','draftSave')+btn('검토 승인','approve','Check','primary')}</div>${versions(o)}${!session&&o.state==='승인'?go('분석 이력','nav4'):''}</section>
 <section><h2>생산팀 · 작업 순서 검토</h2><p>${reason(a)}</p>${outcome(o)}<h3>1차 ${range(a)}　/　2차 누적 ${range(a,1)}</h3>
 <p>${a.status==='정상'?'현재 두 작업 모두 진행할 수 있습니다.':'앞당긴 수량의 검사 완료가 어렵다면 다른 부품을 쓰는 작업을 먼저 진행할 수 있는지 확인하세요.'} 일정이 바뀌면 다시 계산하고 양 팀의 재검토가 필요합니다.</p>${deadlineNote(o)}${go('조건 변경','nav2')}</section></div>`
}
function historyJSON(logs){
 return JSON.stringify(logs,['id','rev','action','detail','when'],2)
}
function historyPage(){
 return heading(session?'문의 초안 검토 승인 완료':'분석 이력',session?'실제 발송 없음 · 납품 일정은 확정되지 않았습니다. 연습 기록은 종료 시 사라집니다.':'이 브라우저에서 수행한 최근 80건 · 기록 시각은 기기 시간 기준',session||!local?'':btn('이력 다운로드','export','Download'))+
 `<section>${db.logs.length?db.logs.map(r=>`<div class="log"><b>${esc(r.action)}</b><span>${esc(r.id)} · v${r.rev}</span><div class="record">${esc(r.detail)}</div><small>${esc(r.when)}</small></div>`).join(''):`<div class="empty"><h3>아직 기록이 없습니다</h3>${go('첫 메일 분석하기','nav1')}</div>`}</section>`
}


const labels={...columns,stock:'재고',need:'1차 필요량',next:'2차 필요량',deadline:'협상 마감',check:'검사 예정',start:'1차 시작',second:'2차 시작',mode:'검사'}
function changes(v){
 return v.amendments.map(([k,b,a])=>labels[k]+' '+(typeof b==='number'?fmt(b)+'개':b)+' → '+(typeof a==='number'?fmt(a)+'개':a)).join(' · ')
}
function versions(o){
 return (o.versions||[]).map(v=>`<details><summary>이전 v${v.rev} · ${esc(v.state||'검토 대기')}</summary><p>${esc(changes(v))}</p><pre>${esc(v.draft||'저장한 초안 없음')}</pre></details>`).join('')
}
function navigate(n){
 page=n;result=null;preview=null
 originalInput=input=mail(session&&order().first===order().total?seed[0]:order())
 if(session&&order().first===order().total)input=originalInput=input.replace('4,000개','4,100개')
 render();window.scrollTo(0,0)
 if(session&&page===4)followAction('leave')
 if(session&&page===2)followAction(order().mode==='지연'?'nav3':'case2')
 if(session&&page===3)followAction('approve')
}
function update(candidate,action,detail=''){
 const o=order(),next=revise(o,candidate)
 if(next===o){
  log(action,'동일 조건 · 초안과 승인 유지 '+detail)
  return toast('변경 없음 · 기존 초안과 승인 상태 유지')
 }
 const a=impact(o),b=impact(next)
 db.orders[sel]=next
 const split=action==='변경안 반영'?' · 지연 '+fmt(next.total-next.first)+'개':''
 log(action,(detail?detail+'\n':'')+changes(next.versions[0])+split+`\n1차 ${range(a)} → ${range(b)} · 2차 누적 ${range(a,1)} → ${range(b,1)} · ${reason(b)||'부족 없음'} · 재검토`)
 toast(session||local?'변경 저장 · 대응안을 다시 검토하세요.':'저장 실패 · 이 탭에만 임시 반영했습니다.')
}
function dialog(title,body){
 const d=$('#modal')
 d.innerHTML=`<div class="row"><h2>${title}</h2>${btn('닫기','close','X','plain')}</div>${body}`
 if(!d.open)d.showModal()
}
function help(){
 dialog('3분 시연 안내',`<p>협력사가 부품 일부를 늦게 보낸다고 합니다. 생산 전에 몇 개가 모자라는지 확인하고, 먼저 받을 수 있는지 문의해 보세요.</p>
 <ol>${instructions.map((t,i)=>`<li><b>${['납기 변경 분석','수량 오류 수정','생산·재고','대응 관리'][i]}</b><br>${t}</li>`).join('')}</ol>
 <p>가상 발주 PO-1024로 연습합니다. 실제 메일 발송은 없으며 기존 기록은 유지됩니다.</p>
 ${session?btn('연습 계속하기','close','','primary'):btn('새 메일로 연습하기','tour','ArrowRight','primary')}`)
}
function dirty(){
 return page===1&&(input!==originalInput||!!result&&(result.verified||evaluateReview(order(),result).edited.length>0))||
 page===2&&preview&&different(order(),preview)||
 page===3&&$('#draft').value!==(order().draft??recommend(order()))
}
function guard(fn,message='저장하지 않은 입력이 사라집니다.'){
 pending=fn
 dialog('변경 내용 확인',`<p>${message}</p><div class="actions">${btn('계속 편집','close')+btn('변경 취소 후 계속','discard','','primary')}</div>`)
}
window.addEventListener('beforeunload',e=>{if(session||dirty()){e.preventDefault();e.returnValue=true}})
document.addEventListener('input',e=>{
 const el=e.target
 if(el.id==='mail')input=el.value
 if(el.dataset.field){
  result.values[el.dataset.field]=el.value;result.verified=false;checkFields()
 }
 if(el.id==='verified'){result.verified=el.checked;checkFields()}
 if(el.dataset.k){
  preview={...(preview||order()),[el.dataset.k]:el.type==='number'?el.valueAsNumber:el.value}
  $('#live').innerHTML=live(preview)
 }
})
document.addEventListener('change',e=>{
 if(e.target.id!=='order')return
 const n=+e.target.value;e.target.value=sel
 const move=()=>{sel=n;navigate(page)}
 if(dirty())guard(move);else move()
})
function showReview(){
 render();checkFields()
 $('#panel').scrollIntoView({block:'nearest'})
 if(session)followAction('fill-total')
}
function actOn(act,confirmed=false){
 const i=Number(act.slice(-1)),o=order()
 if(act==='close')return $('#modal').close()
 if(act==='help')return help()
 if(act==='discard'){$('#modal').close();return pending()}
 if(session&&act.startsWith('nav')&&i!==page){
  if(order().first===order().total&&i!==1)return toast('메일을 검증하고 변경안을 적용하세요.')
  if(i===0||i===1||i===4&&o.state!=='승인'||i===3&&o.mode!=='지연')return toast('화면의 연습 안내를 따르거나 연습 종료를 누르세요.')
 }
 if(session&&act==='nav'+page)return
 if(act==='tour')$('#modal').close()
 if(!confirmed&&/^(nav|mail|pick|sample|tour|leave|back|undo|case[013])/.test(act)&&dirty()){
  if(act==='nav'+page)return
  if(act==='back'||act==='undo'){
   if(evaluateReview(o,result).edited.length||result.verified)return guard(()=>actOn(act,true),'수정한 항목을 취소합니다. 메일 원문은 유지됩니다.')
  }else return guard(()=>actOn(act,true),act.startsWith('case')?'예시로 재고 또는 조건을 교체합니다.':'저장하지 않은 입력이 사라집니다.')
 }
 if(act==='tour'){
  $('#toast').hidden=true
  session={db,sel,page,filter};db=blank();sel=0;filter='전체'
  Object.assign(order(),{first:4000,mode:'정상'})
  return navigate(1)
 }
 if(act==='leave'){
  $('#toast').hidden=true
  const prev=session;session=null;db=prev.db;sel=prev.sel;filter=prev.filter
  return navigate(prev.page)
 }
 if(act.startsWith('nav'))return navigate(i)
 if(act.startsWith('pick')){sel=i;return navigate(0)}
 if(act.startsWith('mail')){sel=i;return navigate(1)}
 if(act.startsWith('filter')){filter=['전체','위험','주의','정상'][i];render();$('#orders').scrollIntoView({block:'nearest'});return}
 if(act.startsWith('sample')){
  const m=mail(o)
  originalInput=input=[m,m.replace(fmt(o.total)+'개',fmt(o.total+100)+'개'),m.replace(o.id,''),m.replace(o.later,'미정')][i];result=null
 }else if(act==='back')result=null
 else if(act==='analyze'||act==='undo'){
  result=reviewMessage(input)
  const r=evaluateReview(o,result)
  log(r.ready?'메일 검증':'계산 보류',r.ready?'분할 수량 일치':Object.keys(r.faults).map(k=>columns[k]).join(' ')||r.batchError||'협력사 확인 필요')
  return showReview()
 }else if(act.startsWith('fill-')){
  const k=act.slice(5)
  let v=o[k]
  if(k==='late'||k==='first'){
   v=o.total-parseAmount(result.values[k==='late'?'first':'late'])
   if(!Number.isInteger(v)||v<1||v>=o.total)return toast('다른 분할 수량을 먼저 확인하세요.')
  }
  result.values[k]=v;result.verified=false
  const field=$('#v-'+k);field.value=v;field.focus();checkFields()
  if(session&&!$('#verified').disabled)$('#verified').focus()
  return
 }else if(act==='apply'&&result){
  const r=evaluateReview(o,result)
  if(!r.ready)return
  if(session)r.changed.mode='미정'
  const edits=r.edited.map(k=>k==='total'&&Number.isSafeInteger(result.initial.total)?
   '메일 총량 정정 '+fmt(result.initial.total)+'개 → '+fmt(o.total)+'개':columns[k]+' 수정')
  update(r.changed,'변경안 반영',r.needsConfirmation?['담당자 확인',...edits].join(' · '):'')
  return navigate(2)
 }else if(act.startsWith('case')){
  preview=preset(preview||o,i)
 }else if(act==='commit'){
  if(session&&preview?.mode!=='지연')return
  if(issues(preview||o).length)return toast('입력 조건을 확인하세요.')
  update(preview||o,'조건 저장');preview=null
 }else if(['approve','hold','draftSave'].includes(act)){
  const draft=$('#draft').value.trim()
  if(!draft)return toast('초안을 입력하세요.')
  if(act==='draftSave'&&draft===o.draft)return toast('변경 없음 · 상태 유지')
  o.draft=draft;o.state={approve:'승인',hold:'보류',draftSave:'검토 대기'}[act]
  const a=impact(o)
  log('대응 '+o.state,'1차 '+range(a)+' · 2차 누적 '+range(a,1)+' · 외부 발송 없음')
  if(!session)toast(local?'저장했습니다. 외부 발송 없음':'저장 실패 · 이 탭에만 임시 반영했습니다.')
  else if(act!=='approve')toast('연습에만 반영했습니다. 외부 발송 없음')
 }else if(act==='export'){
  if(session||!local||!checkStorage()){
   refreshNotice()
   return toast('최신 기록을 확인할 수 없습니다. 새로고침 후 다시 시도하세요.')
  }
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([historyJSON(db.logs)],{type:'application/json'}));a.download='SupplyGuard-history.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return
 }else if(act==='reset')return dialog('시연 초기화',`<p>${embedded?'현재 임시 화면의 입력만 지웁니다.':'이 데모에 저장한 조건과 초안, 이력, 미저장 입력을 지웁니다. 내려받은 파일은 남습니다.'}</p>`+btn('초기화 실행','confirm','','primary'))
 else if(act==='confirm'){
  $('#modal').close()
  if(embedded){
   pending=null;sel=0;filter='전체';db=blank()
   return navigate(0)
  }
  if(session||!clearRecords()){
   refreshNotice()
   return toast('기록을 지우지 못했습니다. 현재 입력을 유지합니다.')
  }
  pending=null;sel=0;filter='전체';db=blank()
  return navigate(0)
 }
 render()
 if(act==='case2')followAction('commit')
 if(act==='commit')followAction('nav3')
 if(act==='approve')followAction('nav4')
}
document.addEventListener('click',e=>{
 const act=e.target.closest('[data-act]')?.dataset.act
 if(act)actOn(act)
})
render()
