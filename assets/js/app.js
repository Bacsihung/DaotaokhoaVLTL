(()=>{'use strict';
/* ===== Dữ liệu cũ (assets/js/data.js → window.VLTL) ===== */
const D=window.VLTL||{},KAPI=D.KHOA_API||'';
const SUBJ=D.SUBJ||['Bác sĩ','Cử nhân PHCN','Y sĩ','Khác'],TECH=D.TECH||[[],[],[],[]],QS=D.QS||{},KEYS=D.KEYS||[[],[],[],[]],
NQ=D.NQ||[40,60,40,0],NSET=D.NSET||[5,10,5,0],LB=D.LB||[['Thi kết thúc thực hành'],['PRETEST','POSTTEST'],['Thi kết thúc thực hành'],[]],
SCH=D.SCH||{w:{},t7:{},cn:{}},API=D.API,TOKEN=D.TOKEN,OK=!!API;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},SV=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const norm=x=>String(x||'').trim().toLowerCase().replace(/\s+/g,' ');
const nz=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
let open=LS('open',{}),students=LS('sv',[]),results=LS('res',[]),FILES=[],ROOMS2=null,ERR='',S={},TAB='w',ADM='',UNDO=null;
try{ADM=sessionStorage.getItem('vltl_adm')||''}catch(e){}
let STF='';try{STF=sessionStorage.getItem('vltl_stf')||''}catch(e){}
let ROLE=ADM?'admin':STF?'staff':(()=>{try{return sessionStorage.getItem('vltl_role')==='hv'?'hv':''}catch(e){return ''}})(),KH_PIN='';   // KH_PIN: mật khẩu chỉ giữ trong bộ nhớ, dùng cho Trợ lý AI của sheet khoa
const ICON={home:'fa-home',rules:'fa-book',rooms:'fa-th-large',user:'fa-user-md',admin:'fa-lock',file:'fa-file-alt',chart:'fa-chart-pie',check:'fa-user-check'};

/* ===== API (giữ nguyên giao thức Apps Script) ===== */
async function api(p,body){const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);
 try{const u=API+'?'+new URLSearchParams({token:TOKEN,origin:location.origin,_t:Date.now(),...p});
  const r=await fetch(u,{cache:'no-store',signal:c.signal,...(body?{method:'POST',body:JSON.stringify(body)}:{})});const jj=await r.json();if(jj&&jj.error==='pin'&&(ADM||STF)&&p.action!=='auth'&&p.action!=='authRole')sessionExpired();return jj}finally{clearTimeout(t)}}
function sessionExpired(){ADM='';STF='';KH_PIN='';ROLE='';try{['vltl_adm','vltl_stf','vltl_role'].forEach(k=>sessionStorage.removeItem(k))}catch(e){}toast('Phiên đăng nhập đã hết hạn hoặc mật khẩu đã đổi. Vui lòng đăng nhập lại.',1);buildMenu();showLogin()}
async function pull(fresh){if(!OK)return;
 const fast=fresh?Promise.resolve(false):loadStudentsFast();   // tải Excel học viên song song với config/tree (dùng ID file đã nhớ)
 const [c,t]=await Promise.allSettled([api({action:'config'}),api(fresh?{action:'tree',fresh:1}:{action:'tree'})]);
 if(c.status==='fulfilled'&&!c.value.error)applyCfg(c.value)
 else ERR=String(c.reason?.message||c.value?.error||'lỗi kết nối');
 if(t.status==='fulfilled'&&t.value.files){FILES=t.value.files;const okF=await fast,L=stuFiles()[0];if(!okF||(L&&L.id!==LS('vltl_stu_fid','')))await loadStudents()}}
async function stuFetch(id){const r=await api({action:'file',id},attPin()?{pin:attPin()}:undefined);if(r.error)throw new Error(r.error);r.wb=r.csv!=null?XLSX.read(r.csv,{type:'string',raw:true}):XLSX.read(r.b64,{type:'base64'});return r}
function applyCfg(v){CFG_OK=true;open=v.open||{};const mm=v.meta||{};META=mm.meta||{};REMOVED=mm.removed||[];EXTRA=mm.extra||[];if(v.students?.length&&!STU_SRC)STU_RAW=v.students;students=STU_RAW.concat(EXTRA).filter(x=>REMOVED.indexOf(skey(x))<0);if(v.rooms2&&Date.now()>RM_LOCK)ROOMS2=v.rooms2;SV('open',open);mergeNotifs(v.notifs);ERR='';homeChartRefresh();pruneRooms().catch(()=>{})}
const stuFiles=()=>FILES.filter(f=>(/spreadsheet|excel/i.test(f.mime)||/\.xlsx?$/i.test(f.name))&&/(^| )(ds sv|ds hoc vien|danh sach sinh vien|danh sach hoc vien)( |$)/.test(nz(f.name))).sort((a,b)=>(b.modified||0)-(a.modified||0));
async function loadStudentsFast(){const id=LS('vltl_stu_fid','');if(!OK||!id||typeof XLSX==='undefined')return false;
 try{const r=await stuFetch(id);const wb=r.wb,o=parseStu(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''}));if(!o.length)throw new Error('empty');STU_RAW=o;STU_SRC=r.name||'DS SV';STU_ERR='';rebuildStu();homeChartRefresh();pruneRooms().catch(()=>{});return true}
 catch(e){try{localStorage.removeItem('vltl_stu_fid')}catch(x){}return false}}

/* ===== Tiện ích UI ===== */
function toast(m,bad,undo){const d=document.createElement('div');d.className='toast-i'+(bad?' bad':'');d.setAttribute('role','status');
 d.innerHTML=`<span>${esc(m)}</span>`+(undo?'<button type="button">Hoàn tác</button>':'');
 if(undo)$('button',d).onclick=()=>{undo();d.remove()};$('#toasts').appendChild(d);setTimeout(()=>d.remove(),undo?7000:3500)}
function modal(html,cls=''){const op=document.activeElement,m=document.createElement('div');m.className='md';m.innerHTML=`<div class="box ${cls}" role="dialog" aria-modal="true">${html}</div>`;
 const top=()=>[...document.querySelectorAll('.md')].pop()===m,
 kd=e=>{if(!top())return;if(e.key==='Escape'){m.remove();return}
  if(e.key==='Tab'){const f=[...m.querySelectorAll('input,textarea,select,button,a[href],[tabindex]:not([tabindex="-1"])')].filter(x=>!x.disabled&&x.offsetParent!==null);if(!f.length)return;const a=f[0],z=f[f.length-1];
   if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}}};
 m.addEventListener('click',e=>{if(e.target===m)m.remove()});
 const rm=m.remove.bind(m);m.remove=()=>{document.removeEventListener('keydown',kd);rm();if(op&&op.focus&&document.contains(op))op.focus()};
 document.addEventListener('keydown',kd);document.body.appendChild(m);
 setTimeout(()=>{const f=m.querySelector('input,textarea,select,button,a[href]');if(f&&!m.contains(document.activeElement))f.focus()},0);return m}
function ask({title,msg,input,ok='Đồng ý'}){return new Promise(res=>{
 const m=modal(`<h5>${esc(title)}</h5><p class="text-muted">${esc(msg||'')}</p>${input?`<input class="form-control mb-3" id="ai" type="${input}" autocomplete="off">`:''}<div class="d-flex justify-content-end" style="gap:8px"><button class="btn btn-soft" data-r="0">Hủy</button><button class="btn btn-primary" data-r="1">${esc(ok)}</button></div>`);
 const i=$('#ai',m);(i||$('[data-r="1"]',m)).focus();const rm0=m.remove;m.remove=()=>{rm0();res(i?null:false)};const end=v=>{res(v);m.remove()};
 $$('[data-r]',m).forEach(b=>b.onclick=()=>end(b.dataset.r==='1'?(i?i.value:true):(i?null:false)));
 i&&(i.onkeydown=e=>{if(e.key==='Enter')end(i.value);if(e.key==='Escape')end(null)})})}
const initials=n=>String(n||'?').trim().split(/\s+/).slice(-2).map(w=>w[0]).join('').toUpperCase();
const spark=(v,c='#3f6ad8')=>{if(v.length<2)return'';const mx=Math.max(...v,1),mn=Math.min(...v,0),p=v.map((y,i)=>`${i*(80/(v.length-1))},${32-(y-mn)/((mx-mn)||1)*28}`).join(' ');
 return `<svg class="spark" viewBox="0 0 80 34" aria-hidden="true"><polyline fill="none" stroke="${c}" stroke-width="2" points="${p}"/></svg>`};
const skeleton=()=>`<div class="row">${[1,2,3,4].map(()=>'<div class="col-md-6 col-xl-3"><div class="sk" style="height:92px;margin-bottom:24px"></div></div>').join('')}</div><div class="sk" style="height:220px"></div>`;
const view=$('#view');
function head(ic,t,s,act=''){$('#pt').innerHTML=`<div class="pt-ic"><i class="fas ${ic}" aria-hidden="true"></i></div><div><div class="pt-t">${esc(t)}</div><div class="pt-s">${esc(s||'')}</div></div><div class="pt-act">${act}</div>`;document.title=t+' | Khoa VLTL – PHCN'}
const printHead=t=>`<div class="print-head"><img src="logo.png" alt=""><div><b>BỆNH VIỆN Y HỌC CỔ TRUYỀN TP. HỒ CHÍ MINH</b>Khoa VLTL – PHCN · ${esc(t)}</div></div>`;
const crumb=(extra='',right='')=>`<div class="mb-3 no-print d-flex flex-wrap" style="gap:8px"><button class="btn btn-soft" onclick="history.back()" aria-label="Quay lại"><i class="fas fa-arrow-left"></i> Quay lại</button><a class="btn btn-soft" href="#/">Trang chủ</a>${extra}${right?`<div class="ml-auto d-flex" style="gap:8px">${right}</div>`:''}</div>`;

/* ===== Menu / điều hướng ===== */
function menuModel(){const A=(h,t,i)=>[h,t,i];
 if(ROLE==='hv')return[{h:'Menu chính'},{a:A('#/','Trang chủ','fa-home')},{a:A('#/noiquy','Nội quy','fa-book')},{a:A('#/phanphong','Danh sách phân phòng','fa-th-large')},{h:'Đối tượng thực hành'},...SUBJ.map((s,i)=>({a:A('#/doituong/'+i,s,'fa-user-md')}))];
 const khoa={g:A('#/khoa','Điều hành khoa','fa-clinic-medical'),kids:[A('#/khoa/tong-quan','Tổng quan','fa-tachometer-alt'),A('#/khoa/vang','Vắng / Nghỉ phép','fa-user-slash'),A('#/khoa/tre','Vào trễ – Ra sớm','fa-clock'),A('#/khoa/chitieu','Chỉ tiêu','fa-chart-line'),A('#/khoa/phong','Sơ đồ phòng','fa-th-large')]},
 base=[A('#/daotao','Tổng quan','fa-chart-pie'),A('#/phanphong','Danh sách phân phòng','fa-th-large'),A('#/diemdanh','Điểm danh','fa-user-check')],
 dt={g:A('#/daotao','Đào tạo học viên','fa-user-graduate'),kids:ROLE==='admin'?base.concat([A('#/daotao/mo-thi','Mở thi và chọn đề','fa-door-open'),A('#/daotao/vong-quay','Vòng quay bảng kiểm','fa-dice'),A('#/daotao/ket-qua','Kết quả thi','fa-file-signature'),A('#/daotao/kiem-tra','Kiểm tra dữ liệu','fa-database'),A('#/daotao/nhat-ky','Nhật ký thao tác','fa-history')]):base};
 return[{h:'Quản lý'},khoa,dt]}
const menuFlat=()=>menuModel().flatMap(m=>m.a?[m.a]:m.kids?[m.g].concat(m.kids):[]);
function setUserUI(){const lh=$('.hd-user .lh'),av=$('#btnAdm');
 if(lh)lh.innerHTML=ROLE==='admin'?'<b>Quản trị viên</b><small>Đã đăng nhập</small>':ROLE==='staff'?'<b>Nhân viên khoa</b><small>Đã đăng nhập</small>':ROLE==='hv'?'<b>Học viên</b><small>Thực hành tại khoa</small>':'';
 if(av)av.textContent=ROLE==='admin'?'QT':ROLE==='staff'?'NV':ROLE==='hv'?'HV':'?'}
function buildMenu(){const ln=(a,cls)=>`<a ${cls?`class="${cls}" `:''}href="${a[0]}" data-h="${a[0]}"><i class="fas ${a[2]}" aria-hidden="true"></i><span>${a[1]}</span></a>`;
 $('#menu').innerHTML=ROLE?menuModel().map(m=>m.h?`<h6>${m.h}</h6>`:m.a?ln(m.a):`<div class="sb-grp"><a class="grp" href="${m.g[0]}" data-h="${m.g[0]}"><i class="fas ${m.g[2]}" aria-hidden="true"></i><span>${m.g[1]}</span></a>${m.kids.map(k=>ln(k,'sub')).join('')}</div>`).join(''):'';
 setUserUI()}
buildMenu();
try{new PerfectScrollbar('#menu')}catch(e){}
$('#btnSb').onclick=()=>innerWidth>991?document.body.classList.toggle('mini'):document.body.classList.toggle('open');
$('#sbMask').onclick=()=>document.body.classList.remove('open');
$('#btnTheme').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('vltl_theme',t)}catch(e){}};
$('#btnAdm').onclick=()=>{location.hash=ROLE==='hv'?'#/':'#/khoa'};
$('#btnBell').onclick=()=>openBell();

/* ===== Tìm kiếm tức thời + phím tắt "/" ===== */
const q=$('#q'),qr=$('#qres');
let entitySearch=null;
document.addEventListener('keydown',e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){e.preventDefault();q.focus()}if(e.key==='Escape'){qr.hidden=true;q.blur()}});
q.addEventListener('input',()=>{const k=nz(q.value);if(k.length<2){qr.hidden=true;return}
 const r=[];menuFlat().filter(m=>nz(m[1]).includes(k)).forEach(m=>r.push([m[0],m[1],'Trang']));
 ROLE==='hv'&&TECH.forEach((L,i)=>L.forEach(t=>{if(r.length<10&&nz(t[0]).includes(k))r.push(['#/kythuat/'+i+'?q='+encodeURIComponent(q.value),t[0].replace(/^\d+\.\s*/,''),SUBJ[i]])}));
 if((ROLE==='admin'||ROLE==='staff')&&KH.base){
  (KH.base.staff||[]).filter(p=>p.name&&nz(p.name).includes(k)).forEach(p=>{if(r.length<10)r.push(['#/khoa',p.name,(p.title||'Nhân viên')+(p.room?' · '+p.room:''),'khoa',p.name])});
  (KH.base.machines||[]).filter(m=>m.name&&nz(m.name).includes(k)).forEach(m=>{if(r.length<10)r.push(['#/khoa',m.name,'Máy móc'+(m.room?' · '+m.room:''),'khoa',m.name])});
  students.filter(s=>s.n&&nz(s.n).includes(k)).forEach(s=>{if(r.length<10)r.push(['#/daotao/ds/all',s.n,'Học viên'+(s.t?' · '+s.t:''),'student',s.n])});
 }
 qr.innerHTML=r.slice(0,10).map(x=>`<a href="${x[0]}"${x[3]?` data-search-kind="${x[3]}" data-search-value="${esc(x[4])}"`:''}><b>${esc(x[1])}</b><small>${esc(x[2])}</small></a>`).join('')||'<a>Không có kết quả</a>';qr.hidden=false});
function openEntitySearch(kind,value){
 entitySearch={kind,value};
 if(kind==='khoa'&&$('#k-kpi')){entitySearch=null;ksearch(value);return}
 if(kind==='student'&&/^#\/daotao\/ds(?:\/|$)/.test(location.hash)){R.stuList('all');return}
 const target=kind==='student'?'#/daotao/ds/all':'#/khoa';
 if(location.hash===target){R.khoa();return}
 location.hash=target
}
qr.addEventListener('click',e=>{const a=e.target.closest('a[data-search-kind]');if(a){e.preventDefault();openEntitySearch(a.dataset.searchKind,a.dataset.searchValue||'')}qr.hidden=true;q.value=''});
document.addEventListener('click',e=>{if(!e.target.closest('#qres'))clearKSearch()});

/* ===== Drive / PDF ===== */
const inSubj=(f,si)=>f.path.some(x=>{const n=' '+nz(x)+' ';return n.includes(' '+['bac si','cu nhan','y si','khac'][si]+' ')||(si===1&&(n.includes(' ky thuat vien ')||n.includes(' ktv ')))});
const subjFiles=(si,kw,pdf=true)=>FILES.filter(f=>inSubj(f,si)&&nz(f.path.join(' ')+' '+f.name).includes(kw)&&(!pdf||/pdf/i.test(f.mime)));
const findAny=kw=>FILES.filter(f=>nz(f.path.join(' ')+' '+f.name).includes(kw));
const bkFiles=i=>{let L=subjFiles(i,'bang kiem',false);if(!L.length)L=FILES.filter(f=>![0,1,2,3].some(x=>inSubj(f,x))&&nz(f.path.join(' ')+' '+f.name).includes('bang kiem'));return L.slice().sort((a,b)=>a.name.localeCompare(b.name,'vi',{numeric:true}))};
document.head.insertAdjacentHTML('beforeend','<style>'+
'.md.md-doc{padding:16px}.md-doc>.dv{max-width:1000px;width:100%;height:100%;display:flex;flex-direction:column;background:var(--card);border-radius:.6rem;box-shadow:var(--sh);padding:0;overflow:hidden}'+
'.dv-head{display:flex;align-items:center;gap:8px 10px;flex-wrap:wrap;padding:10px 14px;border-bottom:1px solid var(--bd);background:var(--card)}'+
'.dv-ic{width:34px;height:34px;border-radius:8px;display:grid;place-items:center;background:rgba(217,37,80,.12);color:#d92550;flex:none}'+
'.dv-title{flex:1 1 160px;min-width:0;font-weight:600;color:var(--hd);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'.dv-act{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.dv-zp{min-width:44px;text-align:center;font-size:12px;color:var(--mut)}'+
'.dv-body{flex:1;min-height:0;overflow:auto;background:var(--bg);padding:12px;-webkit-overflow-scrolling:touch}'+
'.dv-pg{margin:0 auto 12px;background:#fff;border-radius:4px;box-shadow:var(--sh);width:fit-content}.dv-pg canvas{display:block}'+
'.dv-body iframe{display:block;width:100%;height:100%;min-height:60vh;border:0;border-radius:6px;background:#fff}'+
'.dv-load{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;height:100%;min-height:200px;color:var(--mut)}'+
'.dv-sp{width:34px;height:34px;border:3px solid var(--bd);border-top-color:var(--pr);border-radius:50%;animation:dvspin .7s linear infinite}@keyframes dvspin{to{transform:rotate(360deg)}}'+
'.dv-zc{display:flex;align-items:center;gap:4px}.dv-body.fb{display:flex;flex-direction:column;gap:8px}.dv-ifw{flex:1;min-height:0;position:relative;overflow:hidden;border-radius:6px;background:#fff}.dv-ifw iframe{position:absolute;left:0;top:0;width:100%;height:100%;min-height:0;border:0;border-radius:0;transform-origin:0 0}.dv-note{flex:none;padding:8px 12px;border-radius:6px;background:rgba(247,185,36,.18);color:var(--tx);font-size:13px;line-height:1.4}'+
'.dv-foot{display:flex;justify-content:space-between;gap:10px;padding:6px 14px;border-top:1px solid var(--bd);font-size:12px;color:var(--mut);background:var(--card)}'+
'@media(max-width:640px){.md.md-doc{padding:0}.md-doc>.dv{border-radius:0}.dv-head{padding:8px 10px}.dv-body{padding:8px}.dv-act .lbl{display:none}.dv-foot span:last-child{display:none}}'+
'</style>');
/* pdf.js tải khi cần (cdnjs). Trình xem của Drive (iframe) hay lỗi từ trang 2 trên điện thoại nên PDF được vẽ trực tiếp trong trang; lỗi thì quay về iframe Drive */
const PDFJS_SRC=[['https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.min.js','https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/legacy/build/pdf.worker.min.js'],['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js','https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js']];
let PDFJS_P=null;
const loadScript=(src,ms)=>new Promise((res,rej)=>{const s=document.createElement('script'),t=setTimeout(()=>{s.remove();rej(new Error('quá thời gian'))},ms);s.src=src;s.onload=()=>{clearTimeout(t);res()};s.onerror=()=>{clearTimeout(t);rej(new Error('không tải được'))};document.head.appendChild(s)});
/* pdf.js khai báo biến toàn cục là window['pdfjs-dist/build/pdf'] (bản UMD) hoặc window.pdfjsLib tùy bản: nhận cả hai. Thử jsDelivr (bản legacy, hợp điện thoại cũ) rồi cdnjs */
function ensurePdfJs(){const g=()=>window.pdfjsLib||window['pdfjs-dist/build/pdf'];if(g())return Promise.resolve(g());if(PDFJS_P)return PDFJS_P;
 PDFJS_P=(async()=>{let err;for(const [s,w] of PDFJS_SRC){try{await loadScript(s,10000);const L=g();if(!L)throw new Error('thư viện không khai báo pdfjsLib');if(!window.pdfjsLib)window.pdfjsLib=L;L.GlobalWorkerOptions.workerSrc=w;
   const eb=document.getElementById('errbar');if(eb)[...eb.children].forEach(d=>{if(/pdf/i.test(d.textContent))d.remove()});return L}catch(e){err=e}}throw err||new Error('pdf.js')})();
 PDFJS_P.catch(()=>{PDFJS_P=null});return PDFJS_P}
async function pdfView(m,body,id,startPage){let stage='tải thư viện pdf.js';
 try{
 const pdfjs=await ensurePdfJs();stage='tải file từ máy chủ';const r=await api({action:'file',id});if(!r||r.error||!r.b64)throw new Error((r&&r.error)||'file rỗng');
 stage='đọc PDF';const bin=atob(r.b64),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
 const doc=await pdfjs.getDocument({data:u8}).promise,N=doc.numPages;if(!document.contains(m))return doc.destroy&&doc.destroy();
 let zoom=1;const P=[],zp=$('#dv-zp',m),pgEl=$('#dv-pg',m);
 const v1=(await doc.getPage(1)).getViewport({scale:1}),W=()=>Math.floor(Math.min(860,Math.max(240,body.clientWidth-24))*zoom),H=()=>Math.floor(W()*v1.height/v1.width);
 const draw=async p=>{const page=await doc.getPage(p.n),v0=page.getViewport({scale:1}),dpr=Math.min(window.devicePixelRatio||1,2),vp=page.getViewport({scale:W()/v0.width*dpr});
  if(p.task){try{p.task.cancel()}catch(e){}}
  p.c.width=Math.floor(vp.width);p.c.height=Math.floor(vp.height);p.c.style.width=Math.floor(vp.width/dpr)+'px';p.c.style.height=Math.floor(vp.height/dpr)+'px';p.c.style.display='block';p.w.style.width='';p.w.style.height='';
  const t=page.render({canvasContext:p.c.getContext('2d'),viewport:vp});p.task=t;try{await t.promise}catch(e){if(!(e&&e.name==='RenderingCancelledException'))throw e}};
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const p=P[+e.target.dataset.n-1];if(!p.done){p.done=1;draw(p).catch(()=>{p.done=0})}}),{root:body,rootMargin:'800px 0px'});
 body.innerHTML='';
 for(let n=1;n<=N;n++){const w=document.createElement('div');w.className='dv-pg';w.dataset.n=n;w.style.width=W()+'px';w.style.height=H()+'px';const c=document.createElement('canvas');c.style.display='none';w.appendChild(c);body.appendChild(w);P.push({w,c,n,done:0,task:null})}
 stage='vẽ trang 1';await draw(P[0]);P[0].done=1;   // trang 1 không vẽ được → báo lỗi và dùng trình xem Drive
 for(const p of P)io.observe(p.w);
 const upd=()=>{const bt=body.getBoundingClientRect().top;let cur=1;for(const p of P){if(p.w.getBoundingClientRect().bottom>bt+body.clientHeight*.35){cur=p.n;break}}pgEl.textContent='Trang '+cur+' / '+N};
 body.addEventListener('scroll',upd,{passive:true});
 const relayout=()=>{const ratio=body.scrollTop/Math.max(body.scrollHeight,1);P.forEach(p=>{p.done=0;if(p.task){try{p.task.cancel()}catch(e){}}p.c.style.display='none';p.w.style.width=W()+'px';p.w.style.height=H()+'px';io.unobserve(p.w);io.observe(p.w)});body.scrollTop=ratio*body.scrollHeight;upd()};
 const setZ=z=>{zoom=Math.min(3,Math.max(.6,Math.round(z*100)/100));zp.textContent=Math.round(zoom*100)+'%';relayout()};
 $('#dv-zi',m).onclick=()=>setZ(zoom+.25);$('#dv-zo',m).onclick=()=>setZ(zoom-.25);
 let rt;const onR=()=>{clearTimeout(rt);rt=setTimeout(relayout,250)};window.addEventListener('resize',onR);
 const rm0=m.remove;m.remove=()=>{window.removeEventListener('resize',onR);io.disconnect();P.forEach(p=>{if(p.task){try{p.task.cancel()}catch(e){}}});rm0();if(doc.destroy)doc.destroy()};
 upd();if(startPage>1&&startPage<=N)P[startPage-1].w.scrollIntoView({block:'start'})
 }catch(e){throw new Error(stage+': '+(e&&e.message||e))}}
function openDrive(id,title,hint,startPage){
 const fl=FILES.find(f=>f.id===id)||{},isPdf=!fl.mime||/pdf/i.test(fl.mime)||/\.pdf$/i.test(fl.name||title||'');
 const m=modal(`<div class="dv-head"><span class="dv-ic"><i class="fas ${isPdf?'fa-file-pdf':'fa-file-alt'}" aria-hidden="true"></i></span><div class="dv-title" title="${esc(title)}">${esc(title)}</div><div class="dv-act"><span id="dv-zc" class="dv-zc"><button type="button" class="btn btn-soft btn-sm" id="dv-zo" aria-label="Thu nhỏ"><i class="fas fa-search-minus"></i></button><span class="dv-zp" id="dv-zp">100%</span><button type="button" class="btn btn-soft btn-sm" id="dv-zi" aria-label="Phóng to"><i class="fas fa-search-plus"></i></button></span><a class="btn btn-soft btn-sm" target="_blank" rel="noopener" href="https://drive.google.com/file/d/${id}/view"><i class="fas fa-external-link-alt"></i><span class="lbl"> Mở trong Drive</span></a><button type="button" class="btn btn-primary btn-sm" id="dv-x"><i class="fas fa-times"></i><span class="lbl"> Đóng</span></button></div></div><div class="dv-body" id="dv-b"><div class="dv-load"><div class="dv-sp"></div><div>Đang tải tài liệu…</div></div></div><div class="dv-foot"><span id="dv-pg"></span><span>Cuộn để xem các trang</span></div>`,'wide dv');
 m.classList.add('md-doc');$('#dv-x',m).onclick=()=>m.remove();
 const body=$('#dv-b',m),useIframe=why=>{$('#dv-zc',m).hidden=false;$('#dv-pg',m).textContent='';body.className='dv-body fb';
  body.innerHTML=(why?`<div class="dv-note">Không dùng được trình xem trong trang (${esc(why)}). Nếu các trang sau không hiện, hãy bấm <b>Mở trong Drive</b> ở trên.</div>`:'')+`<div class="dv-ifw"><iframe title="${esc(title)}" src="https://drive.google.com/file/d/${id}/preview" allow="autoplay"></iframe></div>`;
  /* phóng to/thu nhỏ khung xem của Drive: co giãn khung (nội dung xếp lại theo bề ngang như zoom của trình duyệt) */
  const fr=$('iframe',body),zp=$('#dv-zp',m);let z=1;
  const apply=()=>{fr.style.width=(100/z)+'%';fr.style.height=(100/z)+'%';fr.style.transform='scale('+z+')';zp.textContent=Math.round(z*100)+'%'};
  $('#dv-zi',m).onclick=()=>{z=Math.min(3,Math.round((z+.25)*100)/100);apply()};$('#dv-zo',m).onclick=()=>{z=Math.max(.5,Math.round((z-.25)*100)/100);apply()}};
 if(!isPdf)return useIframe('');if(!OK)return useIframe('chưa kết nối máy chủ');
 pdfView(m,body,id,startPage).catch(e=>{console.warn('Trình xem PDF:',e);if(document.contains(m))useIframe(e.message)})}
function openTech(si,u,title){const pg=(u.split('#page=')[1]),L=subjFiles(si,'qtkt');if(!L.length)return toast(OK?'Chưa thấy file PDF QTKT của đối tượng này trên Drive':'Chưa cấu hình kết nối Drive',1);
 const strip=s=>nz(String(s).replace(/\.pdf$/i,'')).replace(/^\d+\s+/,''),nt=strip(title),tk=new Set(nt.split(' ').filter(w=>w.length>1)),
 sc=f=>{const n=strip(f.name);if(!n||!nt)return 0;if(n===nt)return 1;if(n.length>=8&&nt.length>=8&&(n.includes(nt)||nt.includes(n)))return .9;const t2=new Set(n.split(' ').filter(w=>w.length>1));let c=0;tk.forEach(w=>{if(t2.has(w))c++});return c/Math.max(tk.size,t2.size,1)},
 best=L.map(f=>({f,s:sc(f)})).sort((a,b)=>b.s-a.s)[0];
 if(best&&best.s>=.6)return openDrive(best.f.id,title);                       // mỗi kỹ thuật một file PDF riêng
 if(L.length===1)return openDrive(L[0].id,title,'',parseInt(pg)||1);         // chưa tách: mở file chung tại trang của kỹ thuật
 toast('Chưa tìm thấy file PDF của kỹ thuật này trên Drive',1)}

/* ===== Trang chủ ===== */
const LEAD=[['Trưởng khoa','BS.CKII Nguyễn Thị Ly Châu'],['Phó Trưởng khoa','KTY.CKI.PHCN Võ Anh Khoa'],['Kỹ thuật viên Trưởng khoa','KTY.CKI.PHCN Huỳnh Thị Mỹ Hương'],['Trưởng Đơn vị điều trị đau','BS.CKI Lê Hữu Phúc']];
const R={};
R.home=()=>{head('fa-home','Khoa Vật lý trị liệu – Phục hồi chức năng','Trị liệu tận tình, Phục hồi nhanh chóng');
 const ex=results.filter(r=>r.type!=='wheel'),pass=ex.filter(r=>+r.sc>=5).length,on=Object.values(open).filter(o=>o&&o.on).length,tr=ex.slice(-8).map(r=>+r.sc||0);
 const W=(ic,cls,n,l,sp)=>`<div class="col-md-6 col-xl-3"><div class="card widget"><div class="wi ${cls}"><i class="fas ${ic}"></i></div><div><div class="wn">${n}</div><div class="wl">${l}</div></div>${sp||''}</div></div>`;
 view.innerHTML=`<div class="hero"><h2>Chào mừng học viên đến thực hành tại khoa VLTL – PHCN</h2><div>Nội quy, phân phòng, danh mục kỹ thuật, ôn tập và thi kết thúc thực hành.</div></div>
 <div class="row">${LEAD.map(l=>`<div class="col-md-6 col-xl-3"><div class="card lead-card"><div class="card-body"><small class="text-muted">${l[0]}</small><b>${l[1]}</b></div></div></div>`).join('')}</div>
 <div class="row"><div class="col-md-6"><a class="card link" href="#/noiquy" style="text-decoration:none"><div class="card-body"><h5><i class="fas fa-book text-primary"></i> Nội quy</h5><span class="text-muted">Học viên bắt buộc tuân thủ nội quy; xem đơn xin nghỉ phép.</span></div></a></div>
 <div class="col-md-6"><a class="card link" href="#/phanphong" style="text-decoration:none"><div class="card-body"><h5><i class="fas fa-th-large text-primary"></i> Danh sách phân phòng</h5><span class="text-muted">Sơ đồ phòng thực hành theo ca.</span></div></a></div></div>
 ${homeChartHTML()}`;homeChartBind()};

/* ===== Nội quy ===== */
R.rules=()=>{head('fa-book','Nội quy','Nội quy và đơn xin nghỉ phép của Khoa');
 const fl=kw=>findAny(kw).map(f=>`<div class="d-flex align-items-center py-2 border-bottom" style="gap:10px"><i class="fas fa-file-pdf text-danger"></i><span class="flex-fill">${esc(f.name.replace(/\.[a-z0-9]+$/i,'').replace(/_/g,' '))}</span><button class="btn btn-soft btn-sm" data-id="${f.id}" data-n="${esc(f.name)}">Xem</button><a class="btn btn-soft btn-sm" target="_blank" rel="noopener" href="https://drive.google.com/uc?export=download&id=${f.id}">Tải về</a></div>`).join('')||'<p class="text-muted mb-0">Chưa có file trên Drive.</p>';
 view.innerHTML=crumb()+`<div class="alert alert-primary">Các học viên bắt buộc tuân thủ đúng các nội quy của Khoa.</div><div class="row"><div class="col-lg-6"><div class="card"><div class="card-header">Nội quy của Khoa</div><div class="card-body">${fl('noi quy')}</div></div></div><div class="col-lg-6"><div class="card"><div class="card-header">Đơn xin nghỉ phép</div><div class="card-body"><a class="btn btn-primary btn-block mb-3" href="#/nghiphep"><i class="fas fa-file-signature"></i> Tạo đơn xin nghỉ phép</a><p class="text-muted small">Học viên điền thông tin, xem lại đơn theo mẫu của Khoa rồi gửi; đơn được lưu vào Drive và ngày nghỉ được ghi nhận cho Quản trị viên.</p>${fl('nghi phep')}</div></div></div></div>`;
 $$('[data-id]',view).forEach(b=>b.onclick=()=>openDrive(b.dataset.id,b.dataset.n))};

/* ===== Trang đối tượng ===== */
R.subj=i=>{const s=SUBJ[i];head('fa-user-md',s,'Danh mục kỹ thuật, bảng kiểm, ôn tập và thi');
 const W=(h,ic,cls,n,l)=>`<div class="col-md-4"><a class="card widget link" href="${h}" style="text-decoration:none"><div class="wi ${cls}"><i class="fas ${ic}"></i></div><div><div class="wn">${n}</div><div class="wl">${l}</div></div></a></div>`;
 const ex=(LB[i]||[]).map((l,li)=>{const o=open[s+'|'+l],ok=o&&o.on;return `<div class="col-md-6"><div class="card ${ok?'link':''}" style="${ok?'':'opacity:.7'}" ${ok?`data-ex="${li}"`:''}><div class="card-body d-flex align-items-center" style="gap:12px"><div class="wi ${ok?'s-ok':'s-no'}"><i class="fas ${ok?'fa-pen':'fa-lock'}"></i></div><div><b>${esc(l)}</b><div class="text-muted">${ok?'Đã mở – Đề số '+o.set+' – nhấn để vào thi':ERR?'Lỗi kết nối máy chủ (F5 để thử lại)':'Chờ Quản trị viên mở'}</div></div></div></div></div>`}).join('')||'<div class="col-12"><div class="card"><div class="card-body text-muted">Chưa có bộ đề cho nhóm này.</div></div></div>';
 view.innerHTML=crumb()+`<div class="row">${W('#/kythuat/'+i,'fa-list','s-pr',TECH[i].length,'Kỹ thuật trong danh mục')}${W('#/bangkiem/'+i,'fa-clipboard-check','s-ok',bkFiles(i).length||8,'Bảng kiểm quy trình')}${W('#/ontap/'+i,'fa-question-circle','s-wa',KEYS[i].length*5,'Câu hỏi ôn tập')}</div><h6 class="text-muted mb-3">THI KẾT THÚC THỰC HÀNH</h6><div class="row">${ex}</div>`;
 $$('[data-ex]',view).forEach(c=>c.onclick=()=>location.hash='#/thi/'+i+'/'+c.dataset.ex);wheelMount(i)};

R.tech=(i,_,qs)=>{head('fa-list','Danh mục kỹ thuật',SUBJ[i]+' · TT 32/2023/TT-BYT');const L=TECH[i]||[];
 view.innerHTML=crumb()+`<div class="card"><div class="card-header">Danh mục kỹ thuật PHCN <span class="badge badge-pill bg-ok">${L.length}</span></div><div class="card-body"><input class="form-control mb-3" id="tf" aria-label="Tìm kỹ thuật" placeholder="Tìm kỹ thuật…" value="${esc(qs||'')}"><div class="ov"><table class="tbl cards"><thead><tr><th>STT</th><th>Kỹ thuật</th><th>Tệp</th></tr></thead><tbody>${L.map(t=>{const n=t[0].replace(/^\d+\.\s*/,'');return `<tr class="click" data-k="${nz(n)}" data-u="${esc(t[1])}" data-n="${esc(n)}"><td data-l="STT">${(t[0].match(/^\d+/)||[''])[0]}</td><td data-l="Kỹ thuật">${esc(n)}</td><td data-l="Tệp"><span class="badge badge-pill ${t[1]?'bg-ok':'bg-mut'}">${t[1]?'PDF':'Chưa có file'}</span></td></tr>`}).join('')||'<tr><td colspan=3 class="text-muted">Chưa có danh mục cho nhóm này.</td></tr>'}</tbody></table></div></div></div>`;
 const f=()=>{const k=nz($('#tf').value);$$('tbody tr[data-k]',view).forEach(r=>r.style.display=r.dataset.k.includes(k)?'':'none')};$('#tf').oninput=f;f();
 $$('tr[data-u]',view).forEach(r=>r.onclick=()=>r.dataset.u&&openTech(i,r.dataset.u,r.dataset.n))};

R.bk=i=>{head('fa-clipboard-check','Bảng kiểm quy trình',SUBJ[i]);const L=bkFiles(i);
 view.innerHTML=crumb()+`<div class="card"><div class="card-header">Bảng kiểm quy trình kỹ thuật</div><div class="card-body">${L.map((f,k)=>`<div class="d-flex align-items-center py-2 border-bottom" style="gap:10px"><span class="av-sm">${k+1}</span><span class="flex-fill">${esc(f.name.replace(/\.[a-z0-9]+$/i,''))}</span><button class="btn btn-soft btn-sm" data-id="${f.id}" data-n="${esc(f.name)}">Xem</button></div>`).join('')||'<p class="text-muted mb-0">Chưa có file bảng kiểm trên Drive.</p>'}</div></div>`;
 $$('[data-id]',view).forEach(b=>b.onclick=()=>openDrive(b.dataset.id,b.dataset.n))};

/* ===== Ôn tập & bộ đề (thuật toán gốc) ===== */
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function shf(a,r){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function opts(x,r){const o=shf([0,1,2,3],r);return{q:x[0],o:o.map(i=>x[1+i]),a:o.indexOf(0)}}
function setPairs(i,set){const r=rng(97*i+31*set+5),ks=KEYS[i],n=NQ[i],base=Math.floor(n/ks.length);let pick=[],rest=[];
 ks.forEach(k=>{const h=[5,6][Math.floor(r()*2)],o=[h].concat(shf([0,1,2,3,4,5,6].filter(j=>j!=h),r));o.slice(0,base).forEach(j=>pick.push([k,j]));o.slice(base).forEach(j=>rest.push([k,j]))});return pick.concat(shf(rest,r).slice(0,n-pick.length))}
const mkExam=(i,set)=>shf(setPairs(i,set),Math.random).map(p=>{const o=opts(QS[p[0]].q[p[1]],Math.random);o.q='['+QS[p[0]].t+'] '+o.q;return o});
const score=(c,N)=>{const T=N*65/100;return +(c>=T?5+5*(c-T)/(N-T):5*c/T).toFixed(1)};
R.rev=i=>{head('fa-question-circle','Bộ câu hỏi ôn tập',SUBJ[i]);
 view.innerHTML=crumb()+`<div class="alert alert-primary">Mỗi kỹ thuật có 5 câu ôn tập. Mở kỹ thuật để xem câu hỏi; bấm “Đáp án” để kiểm tra.</div>`+KEYS[i].map((k,ti)=>`<details class="card"><summary class="card-header" style="cursor:pointer"><span>${ti+1}. ${esc(QS[k].t)}</span><span class="badge badge-pill bg-ok">5 câu</span></summary><div class="card-body">${QS[k].q.slice(0,5).map((x,j)=>{const o=opts(x,rng(11*j+ti+3));return `<div class="mb-3"><b>Câu ${j+1}.</b> ${esc(o.q)}${o.o.map((t,m)=>`<div class="d-flex" style="gap:10px;padding:3px 0"><span class="ol">${'ABCD'[m]}</span>${esc(t)}</div>`).join('')}<details><summary class="text-muted">Đáp án</summary><b class="text-success">${'ABCD'[o.a]}. ${esc(o.o[o.a])}</b></details></div>`}).join('')}</div></details>`).join('')};

/* ===== Thi ===== */
const fmt=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
R.exam=async(i,li)=>{const l=LB[i][li];if(OK){view.innerHTML=skeleton();try{const v=await api({action:'config'});if(v.error)throw new Error(v.error);open=v.open||{};SV('open',open);ERR=''}catch(e){ERR=String(e.message||e)}
  if(ERR){view.innerHTML=crumb()+`<div class="alert alert-danger">Không kết nối được máy chủ (${esc(ERR)}).<br><button class="btn btn-primary mt-2" id="retry">Thử lại</button></div>`;$('#retry').onclick=()=>R.exam(i,li);return}}
 const o=open[SUBJ[i]+'|'+l];if(!o||!o.on){toast('Mục thi này chưa được mở.',1);return location.hash='#/doituong/'+i}
 const keep=S.draft||{};S={si:i,li,l,t:SUBJ[i],set:o.set};head('fa-pen','Thi kết thúc thực hành',SUBJ[i]+(i===1?' · '+l:''));
 view.innerHTML=crumb()+`<div class="card" style="max-width:520px;margin:0 auto"><div class="card-header">Thông tin thí sinh</div><div class="card-body"><label for="nm">Họ và tên</label><input class="form-control mb-3" id="nm" placeholder="Nguyễn Văn A" value="${esc(keep.n||'')}"><label for="db">Ngày sinh</label><input class="form-control mb-3" id="db" placeholder="dd/mm/yyyy" value="${esc(keep.d||'')}"><button class="btn btn-primary btn-block" id="go">Tiếp tục</button></div></div>`;
 $('#go').onclick=async()=>{const n=$('#nm').value.trim(),d=$('#db').value.trim();if(!n||!d)return toast('Vui lòng nhập đủ họ tên và ngày sinh.',1);S.draft={n,d};
  const f=stuMatch(n,d)||{n,d,from:'',to:''};S.st=f;
  if(OK){const gb=$('#go');gb.disabled=true;const g=await examGate(f,S.t,S.l);gb.disabled=false;   // đã thi rồi → phải được Quản trị viên cho phép
   if(g.error)return toast('Không kiểm tra được lượt thi ('+(g.error==='busy'?'máy chủ đang bận':g.error)+'). Vui lòng thử lại.',1);
   if(!g.allow)return retakeScreen(f,S.t,S.l,g.status,g.attempts)}
  view.innerHTML=crumb()+`<div class="card" style="max-width:560px;margin:0 auto"><div class="card-header">Xác nhận thông tin</div><div class="card-body"><table class="tbl"><tr><td>Họ tên</td><td><b>${esc(f.n)}</b></td></tr><tr><td>Ngày sinh</td><td><b>${esc(f.d)}</b></td></tr><tr><td>Thực hành tại khoa</td><td><b>${esc(f.from||'?')} – ${esc(f.to||'?')}</b></td></tr><tr><td>Bộ đề</td><td><b>${S.set}</b></td></tr><tr><td>Số câu · Thời gian</td><td><b>${NQ[i]} câu · ${NQ[i]*3/4} phút</b></td></tr></table>${f.from?'':'<p class="text-muted mt-2">Không tìm thấy trong danh sách học viên.</p>'}<button class="btn btn-primary btn-block mt-3" id="st">Xác nhận vào thi</button></div></div>`;
  $('#st').onclick=startExam}};
function startExam(){S.qs=mkExam(S.si,S.set);S.hash=location.hash;window.onbeforeunload=e=>{e.preventDefault();e.returnValue=''};S.ans={};S.i=0;S.dur=NQ[S.si]*45;S.t0=Date.now();S.left=S.dur;
 S.tm=setInterval(()=>{S.left=S.dur-Math.floor((Date.now()-S.t0)/1000);if(S.left<=0)return submit();const e=$('#tm');if(e)e.textContent=fmt(S.left)},1000);run()}
function run(){const q=S.qs[S.i];$('#pt').innerHTML='';
 view.innerHTML=`<div class="timer"><span>Câu <b>${S.i+1}</b> / ${S.qs.length}</span><b id="tm">${fmt(S.left)}</b></div><div class="exam"><div class="card"><div class="card-body"><div style="font-size:16px;font-weight:600;color:var(--hd)">${esc(q.q)}</div>${q.o.map((o,k)=>`<div class="opt ${S.ans[S.i]===k?'sel':''}" role="radio" tabindex="0" aria-checked="${S.ans[S.i]===k}" data-k="${k}"><span class="ol">${'ABCD'[k]}</span>${esc(o)}</div>`).join('')}<div class="d-flex mt-3" style="gap:8px"><button class="btn btn-soft" data-nv="-1">← Trước</button><button class="btn btn-primary" data-nv="1">Tiếp →</button><button class="btn btn-danger ml-auto" id="exsub">Nộp bài</button></div></div></div><div class="card"><div class="card-header">Danh sách câu hỏi</div><div class="card-body pal">${S.qs.map((_,k)=>`<button class="${S.ans[k]!=null?'d':''} ${k===S.i?'cur':''}" data-g="${k}" aria-label="Câu ${k+1}">${k+1}</button>`).join('')}</div></div></div>`;
 $$('.opt',view).forEach(o=>{const f=()=>{S.ans[S.i]=+o.dataset.k;run()};o.onclick=f;o.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f()}}});
 $$('[data-nv]',view).forEach(b=>b.onclick=()=>{S.i=Math.max(0,Math.min(S.qs.length-1,S.i+ +b.dataset.nv));run()});
 $$('[data-g]',view).forEach(b=>b.onclick=()=>{S.i=+b.dataset.g;run()});
 $('#exsub',view).onclick=async()=>{if(await ask({title:'Nộp bài?',msg:'Bạn đã trả lời '+Object.keys(S.ans).length+'/'+S.qs.length+' câu.',ok:'Nộp bài'}))submit()}}
const pendingCount=()=>LS('vltl_pending_results',[]).length+LS('vltl_pending_leaves',[]).length;
async function submit(){clearInterval(S.tm);S.tm=0;S.hash='';window.onbeforeunload=null;const tot=S.qs.length,ok=S.qs.filter((q,k)=>S.ans[k]===q.a).length,sc=score(ok,tot);
 const r={n:S.st.n,d:S.st.d,t:S.t,ph:S.l,set:S.set,from:S.st.from||'',to:S.st.to||'',ok,tot,sc,at:new Date().toLocaleString('vi-VN'),qs:S.qs.map(q=>({q:q.q,o:q.o,a:q.a})),ans:S.ans};
 results.push(r);SV('res',results.filter(r=>!r.srv));audit('Nộp bài thi ('+r.t+', đề '+r.set+'): '+r.sc+'/10',r.n);
 view.innerHTML=`<div class="card" style="max-width:520px;margin:0 auto;text-align:center"><div class="card-header">Kết quả bài thi</div><div class="card-body"><div class="big">${sc}<small style="font-size:18px">/10</small></div><p>Số câu đúng: <b>${ok}/${tot}</b></p><div class="progress"><div class="progress-bar" style="width:${ok/tot*100}%"></div></div><p id="svst" class="text-muted mt-3">${OK?'Đang lưu bài làm lên Google Drive…':''}</p><a class="btn btn-primary" href="#/">Về trang chủ</a> <button class="btn btn-soft" id="exretry" disabled title="Có thể xin thi lại sau khi bài làm được lưu lên máy chủ"><i class="fas fa-redo"></i> Thi lại</button> <button class="btn btn-soft" id="dlp">Tải đề thi (Quản trị viên)</button></div></div>`;$('#dlp').onclick=()=>dlPin(results.length-1);$('#exretry').onclick=()=>sendRetake(S.st,S.t,S.l,0,$('#exretry'));
 if(!OK)return;try{const x=await api({action:'result'},{r:{...r,qs:undefined,ans:undefined},html:`<p>${esc(r.n)} — ${r.sc}/10 (${r.ok}/${r.tot})</p>`});if(x.error==='retake'){$('#svst').textContent='Máy chủ không nhận bài này vì bạn đã thi mục này trước đó; muốn thi lại cần Quản trị viên cho phép.';toast('Bài thi chưa được lưu: cần Quản trị viên cho phép thi lại',1);return}if(x.error)throw new Error(x.error);$('#svst').textContent='Đã lưu bài làm và điểm lên Google Drive.';toast('Đã lưu kết quả lên Drive');$('#exretry').disabled=false}
 catch(e){const p=LS('vltl_pending_results',[]);p.push({r,at:Date.now()});SV('vltl_pending_results',p);$('#bellDot').hidden=false;$('#svst').textContent='Chưa gửi được lên Drive; đã lưu trên máy, sẽ thử lại.';toast('Chưa gửi được lên Drive. Đã lưu máy, sẽ thử lại sau.',1)}}
async function flush(){const q=LS('vltl_pending_results',[]);if(!q.length||!OK)return;const left=[];for(const it of q){try{const x=await api({action:'result'},{r:{...it.r,qs:undefined,ans:undefined},html:''});if(x.error&&x.error!=='retake')left.push(it)}catch(e){left.push(it)}}SV('vltl_pending_results',left);bellUpdate();if(left.length<q.length)toast('Đã đồng bộ '+(q.length-left.length)+' kết quả thi')}
addEventListener('online',flush);

/* ===== Quản trị ===== */
async function login(){const p=await ask({title:'Quản trị viên',msg:'Nhập mật khẩu để vào trang quản trị.',input:'password',ok:'Đăng nhập'});if(!p)return false;
 if(!OK){toast('Chưa cấu hình kết nối Google Drive (API)',1);return false}
 try{const r=await api({action:'auth'},{pin:p});if(r&&r.ok){ADM=r.tok||p;try{sessionStorage.setItem('vltl_adm',ADM)}catch(e){}toast('Đã đăng nhập quản trị');if(r.weak)toast('⚠ Bảo mật: mật khẩu quản trị đang là mặc định. Hãy đặt ADMIN_PIN trong Script properties.',1);buildMenu();audit('Đăng nhập quản trị');bellUpdate();return true}audit('Đăng nhập quản trị thất bại','Không xác định');toast('Sai mật khẩu',1)}catch(e){toast('Không kết nối được máy chủ',1)}return false}
/* ===== Thông báo (chuông): nghỉ phép của học viên → Quản trị viên ===== */
const NOTIF='vltl_notif',NREAD='vltl_notif_read';
function notify(msg,id,t){const L=LS(NOTIF,[]);id=String(id||('n'+Date.now()));if(L.some(x=>x.id===id))return false;L.push({id,t:t||new Date().toLocaleString('vi-VN'),msg:String(msg)});SV(NOTIF,L.slice(-100));bellUpdate();return true}
window.VLTL_notify=notify;
const unreadN=()=>{const r=LS(NREAD,[]);return LS(NOTIF,[]).filter(x=>r.indexOf(x.id)<0)};
function bellUpdate(){const d=$('#bellDot');if(d)d.hidden=!(pendingCount()||(ADM&&unreadN().length))}
function mergeNotifs(a){if(!Array.isArray(a))return;a.forEach(n=>{if(n&&notify(n.msg||n.text||'',n.id||n.t,n.t)&&ADM)toast('🔔 '+(n.msg||n.text||'Có thông báo mới'))})}
function openBell(){const un=unreadN().map(x=>x.id),L=ADM?LS(NOTIF,[]).slice().reverse().slice(0,30):[],p=pendingCount();
 const m=modal(`<h5>Thông báo</h5>${ADM?'<div id="rtbell" class="mb-2"></div>':''}${p?`<div class="alert alert-warning">${p} bài thi / đơn xin nghỉ phép chưa đồng bộ lên Drive.</div>`:''}${ADM?(L.length?L.map(x=>`<div class="py-2 border-bottom"><div class="${un.indexOf(x.id)>=0?'font-weight-bold':''}">${esc(x.msg)}</div><small class="text-muted">${esc(x.t)}</small></div>`).join(''):'<p class="text-muted">Chưa có thông báo nghỉ phép nào.</p>'):'<p class="text-muted">Thông báo xin nghỉ phép của học viên chỉ hiển thị cho Quản trị viên.</p>'}<button class="btn btn-soft mt-3" id="nc">Đóng</button>`);
 $('#nc',m).onclick=()=>m.remove();if(ADM)renderRetakes($('#rtbell',m),true);if(ADM&&L.length){SV(NREAD,LS(NOTIF,[]).map(x=>x.id));bellUpdate()}}
setInterval(()=>{if(ADM&&OK&&document.visibilityState==='visible')api({action:'config'}).then(v=>mergeNotifs(v&&v.notifs)).catch(()=>{})},60000);
const HIDE_SEC=['nhat-ky'];
function secSync(id,el){const b=document.querySelector('[data-tg="'+id+'"]');if(!b)return;b.setAttribute('aria-expanded',String(!el.hidden));const c=b.querySelector('.chev');if(c)c.className='fas chev '+(el.hidden?'fa-chevron-down':'fa-chevron-up');return b}
function toggleSec(id){const el=document.getElementById('ad-'+id);if(!el)return;el.hidden=!el.hidden;const b=secSync(id,el);if(!el.hidden&&b)b.scrollIntoView({behavior:'smooth',block:'start'})}
/* ===== Nhật ký thao tác (ai, làm gì, lúc nào) ===== */
document.head.insertAdjacentHTML('beforeend','<style>.ad-sec{scroll-margin-top:84px}.sb-scroll a.sub{height:36px;padding-left:34px;font-size:13px}</style>');
const AUD='vltl_audit',ADMIN_WHO='Quản trị viên (BS.CKI Trần Công Hùng)';
function audit(what,who){const e={t:new Date().toLocaleString('vi-VN'),w:who||(ADM?ADMIN_WHO:STF?'Nhân viên khoa':'Học viên'),a:what},L=LS(AUD,[]);L.push(e);SV(AUD,L.slice(-500));if(OK)api({action:'audit'},{entry:e}).catch(()=>{})}
const scrollSec=id=>{const el=document.getElementById('ad-'+id);if(!el)return;if(el.hidden)el.hidden=false;const b=secSync(id,el);(HIDE_SEC.includes(id)&&b?b:el).scrollIntoView({behavior:'smooth',block:'start'})};
function navSec(h){const parts=h.replace(/^#\/?/,'').split('/');if(parts[0]==='khoa')kscroll(parts[1]||'tong-quan');else if(parts[0]==='daotao'){const id=parts[1]||'tong-quan';HIDE_SEC.includes(id)?toggleSec(id):scrollSec(id)}}
$('#menu').addEventListener('click',e=>{const a=e.target.closest('a.sub,a.grp');if(!a)return;document.body.classList.remove('open');if(location.hash===a.dataset.h){e.preventDefault();navSec(a.dataset.h)}});
/* ===== Quản trị viên: Tổng quan → Mở thi → Vòng quay → Kết quả → Học viên → Nhật ký ===== */
function editLeave(k){const x=sbyk(k);if(!x)return;const mt=META[k]||{},ld=a=>(a||[]).map(l=>typeof l==='string'?l:l.d).join(', ');
 const m=modal(`<h5>Nghỉ / bù – ${esc(x.n)}</h5><label>Ngày nghỉ (dd/mm/yyyy, cách nhau dấu phẩy)</label><input class="form-control" id="lv" value="${esc(ld(mt.leaves))}"><label class="mt-2">Ngày bù</label><input class="form-control" id="mu" value="${esc(ld(mt.makeup))}"><div class="d-flex mt-3" style="gap:8px"><button class="btn btn-primary" id="ls">Lưu</button><button class="btn btn-soft ml-auto" id="lc">Đóng</button></div>`);
 $('#lc',m).onclick=()=>m.remove();
 $('#ls',m).onclick=()=>{const P=v=>v.split(/[,;]+/).map(t=>t.trim()).filter(Boolean),a=P($('#lv',m).value),b=P($('#mu',m).value);
  if([...a,...b].some(d=>!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(d)))return toast('Ngày phải theo dạng dd/mm/yyyy',1);
  const keep=(old,L)=>L.map(d=>(old||[]).find(l=>l&&l.d===d)||d);
  META[k]={...META[k],leaves:keep(mt.leaves,a),makeup:keep(mt.makeup,b)};saveMeta();audit('Cập nhật ngày nghỉ/bù của '+x.n+' (nghỉ '+a.length+', bù '+b.length+')');m.remove();R.stuList(STU_LIST)}}
R.admin=async sec=>{if(!ADM&&!STF)return showLogin();const ST=!ADM;   // nhân viên khoa: chỉ Tổng quan, Phân phòng, Điểm danh
 head('fa-user-graduate','Đào tạo học viên',ST?'Tổng quan, phân phòng, điểm danh':'Tổng quan, mở thi, vòng quay, kết quả, dữ liệu');buildMenu();view.innerHTML=skeleton();if(!ST)await Promise.all([pullResults(),pullAudit()]);
 const th=a=>`<thead><tr>${a.map(x=>`<th>${x}</th>`).join('')}</tr></thead>`,
 sw=(id,attr,on,lab)=>`<div class="custom-control custom-switch"><input type="checkbox" class="custom-control-input" id="${id}" ${attr} ${on?'checked':''}><label class="custom-control-label" for="${id}"><span class="sr-only">${lab}</span></label></div>`;
 const oRows=[0,1,2].map(i=>LB[i].map((l,li)=>{const o=open[SUBJ[i]+'|'+l]||{on:false,set:1};return `<tr><td data-l="Đối tượng">${SUBJ[i]}</td><td data-l="Mục thi">${esc(l)}</td><td data-l="Mở">${sw('sw'+i+li,`data-i="${i}" data-l="${esc(l)}"`,o.on,'Mở '+SUBJ[i]+' '+esc(l))}</td><td data-l="Đề số"><select class="form-control form-control-sm" data-set="${i}|${esc(l)}">${Array.from({length:NSET[i]},(_,k)=>`<option ${o.set==k+1?'selected':''}>${k+1}</option>`).join('')}</select></td></tr>`}).join('')).join('');
 const wRows=[0,1,2].map(i=>`<tr><td data-l="Đối tượng">${SUBJ[i]}</td><td data-l="Số ô">Quay ${WHEEL_N[i]} ô số bảng kiểm</td><td data-l="Bật">${sw('wh'+i,`data-w="${i}"`,wheelOn(i),'Bật vòng quay '+SUBJ[i])}</td></tr>`).join('');
 const nq=findAny('noi quy'),dn=findAny('nghi phep'),lg=(AUD_SRV.length?AUD_SRV:LS(AUD,[])).slice(-100).reverse();
 const tile=(h,ic,cls,t,sub)=>`<div class="col-md-6"><a class="card widget link" href="${h}" style="text-decoration:none"><div class="wi ${cls}"><i class="fas ${ic}" aria-hidden="true"></i></div><div><div class="wn" style="font-size:20px">${t}</div><div class="wl">${sub}</div></div></a></div>`;
 view.innerHTML=crumb('',ST?'':`<button class="btn btn-primary" id="aiopen" aria-expanded="false"><i class="fas fa-robot"></i> Trợ lý AI</button>`)+(ST?'':`<div class="card" id="aipanel" hidden><div class="card-header">Trợ lý AI – mở / đóng thi <span class="badge badge-pill bg-ok">Gemini</span></div><div class="card-body"><p class="text-muted">Ví dụ: “Mở PRETEST cho Cử nhân đề 3, đóng thi của Bác sĩ”. Trợ lý chỉ đề xuất; bạn bấm Áp dụng mới có hiệu lực. Không nhập họ tên hay ngày sinh.</p><textarea id="aiq" rows="2" class="form-control mb-2" placeholder="Nhập yêu cầu…"></textarea><button class="btn btn-primary" id="aib">Hỏi trợ lý</button><div id="aio" class="mt-3"></div></div></div><div id="rtbox"></div>`)+`<section class="ad-sec" id="ad-tong-quan">${homeChartHTML(true)}<div class="row">${tile('#/phanphong','fa-th-large','s-pr','Danh sách phân phòng','Sơ đồ phòng và học viên theo từng ca')}${tile('#/diemdanh','fa-user-check','s-ok','Điểm danh','Theo ngày, buổi và phòng')}</div></section>`+(ST?'':`<section class="ad-sec" id="ad-mo-thi"><div class="card"><div class="card-header">Mở thi và chọn đề</div><div class="ov"><table class="tbl cards">${th(['Đối tượng','Mục thi','Mở','Đề số'])}<tbody>${oRows}</tbody></table></div><div class="card-body text-muted">Cách tính điểm: đúng 65% số câu → 5 điểm; phần còn lại chia đều đến 10.</div></div></section>
 <section class="ad-sec" id="ad-vong-quay"><div class="card"><div class="card-header">Vòng quay bảng kiểm QTKT – bật / tắt</div><div class="ov"><table class="tbl cards">${th(['Đối tượng','Số ô','Bật'])}<tbody>${wRows}</tbody></table></div><div class="card-body text-muted">Khi bật, học viên vào trang đối tượng sẽ thấy các ô quay số.</div></div></section>
 <section class="ad-sec" id="ad-ket-qua"><div class="card"><div class="card-header">Kết quả thi <span class="badge badge-pill bg-ok">${results.length}</span><span class="d-flex flex-wrap no-print" style="gap:6px"><button class="btn btn-soft btn-sm" data-x="0">Xuất Excel</button><button class="btn btn-soft btn-sm" data-xe="Bác sĩ">Mẫu Bác sĩ</button><button class="btn btn-soft btn-sm" data-xe="Cử nhân PHCN">Mẫu Cử nhân</button><button class="btn btn-soft btn-sm" data-xe="Y sĩ">Mẫu Y sĩ</button><button class="btn btn-soft btn-sm" onclick="print()">In</button></span></div><div class="ov"><table class="tbl cards">${th(['Học viên','Mục','Đề','Điểm',''])}<tbody>${results.map((r,i)=>[r,i]).slice(-30).reverse().map(([r,i])=>`<tr><td data-l="Học viên"><span class="av-sm">${esc(initials(r.n))}</span>${esc(r.n)}</td><td data-l="Mục">${esc(r.t)}${r.ph&&r.t==='Cử nhân PHCN'?' · '+esc(r.ph):''}</td><td data-l="Đề">${r.set||'—'}</td><td data-l="Điểm"><span class="badge badge-pill ${+r.sc>=5?'bg-ok':'bg-mut'}">${r.sc??'—'}</span>${r.tot?` (${r.ok}/${r.tot})`:''}</td><td class="no-print">${r.qs?`<button class="btn btn-soft btn-sm" data-dl="${i}">Tải đề</button> `:''}<button class="btn btn-soft btn-sm text-danger" data-del="${i}" aria-label="Xóa kết quả của ${esc(r.n)}"><i class="fas fa-trash"></i></button></td></tr>`).join('')||'<tr><td colspan="5" class="text-muted">Chưa có bài thi nào.</td></tr>'}</tbody></table></div></div></section>
 
 
 <section class="ad-sec" id="ad-kiem-tra"><div class="card"><div class="card-header">Kiểm tra dữ liệu Google Drive <span class="badge badge-pill bg-ok">${FILES.length} file</span></div><div class="ov"><table class="tbl">${th(['Đối tượng','PDF QTKT','File bảng kiểm'])}<tbody>${SUBJ.map((s,i)=>`<tr><td>${s}</td><td>${subjFiles(i,'qtkt').length}</td><td>${subjFiles(i,'bang kiem',false).length}</td></tr>`).join('')}</tbody></table></div><div class="card-body"><p class="text-muted">Nội quy: ${nq.length?esc(nq[0].name):'chưa thấy'} · Đơn xin nghỉ phép: ${dn.length?esc(dn[0].name):'chưa thấy'}</p><button class="btn btn-soft" id="rl">Tải lại dữ liệu Drive</button></div></div></section><div class="mb-3"><button type="button" class="btn btn-soft btn-block d-flex align-items-center no-print" data-tg="nhat-ky" aria-expanded="false" aria-controls="ad-nhat-ky" style="gap:8px;scroll-margin-top:84px"><i class="fas fa-history"></i><span class="flex-fill text-left">Nhật ký thao tác</span><i class="fas fa-chevron-down chev"></i></button><section class="ad-sec" id="ad-nhat-ky" hidden style="margin-top:8px"><div class="card"><div class="card-header">Nhật ký thao tác <span class="d-flex no-print"><button class="btn btn-soft btn-sm" id="lgx">Xuất Excel</button></span></div><div class="ov" style="max-height:420px;overflow:auto"><table class="tbl cards">${th(['Thời gian','Ai','Làm gì'])}<tbody>${lg.map(e=>`<tr><td data-l="Thời gian">${esc(e.t)}</td><td data-l="Ai">${esc(e.w)}</td><td data-l="Làm gì">${esc(e.a)}</td></tr>`).join('')||'<tr><td colspan="3" class="text-muted">Chưa có thao tác nào.</td></tr>'}</tbody></table></div><div class="card-body text-muted">Hiển thị 100 thao tác gần nhất${AUD_SRV.length?' từ máy chủ (sheet NhatKy, gồm thao tác của mọi thiết bị)':' trên trình duyệt này (chưa đọc được nhật ký từ máy chủ)'}.</div></div></section></div>`);
 homeChartBind();
 if(!ST){const save=()=>OK&&api({action:'setConfig'},{pin:ADM,open}).then(r=>r.ok?toast('Đã lưu cấu hình thi lên máy chủ'):toast('Chưa lưu được: '+(r.error||'lỗi'),1)).catch(e=>toast('Chưa lưu được: '+e.message,1));
 $$('[data-i]',view).forEach(c=>c.onchange=()=>{const k=SUBJ[c.dataset.i]+'|'+c.dataset.l,o=open[k]||{on:false,set:1};open[k]={...o,on:c.checked};SV('open',open);audit((c.checked?'Mở':'Đóng')+' thi: '+SUBJ[c.dataset.i]+' – '+c.dataset.l);save()});
 $$('[data-set]',view).forEach(s=>s.onchange=()=>{const [i,l]=s.dataset.set.split('|'),kk=SUBJ[i]+'|'+l,o=open[kk]||{on:false,set:1};open[kk]={...o,set:+s.value};SV('open',open);audit('Chọn đề số '+s.value+' cho '+SUBJ[i]+' – '+l);save()});
 $$('[data-w]',view).forEach(c=>c.onchange=()=>{open['wheel|'+SUBJ[c.dataset.w]]={on:c.checked};SV('open',open);audit((c.checked?'Bật':'Tắt')+' vòng quay bảng kiểm: '+SUBJ[c.dataset.w]);save()});
 $$('[data-del]',view).forEach(b=>b.onclick=async()=>{const ix=+b.dataset.del,r=results[ix];if(!await ask({title:'Xóa kết quả thi',msg:`Xóa kết quả của ${r.n} (${r.t}, ${r.sc}/10)? File trên Drive không bị xóa.`,ok:'Xóa'}))return;if(r.srv){try{const x=await api({action:'deleteResult'},{pin:ADM,at:r.at,n:r.n});if(!x.ok)throw new Error(x.error||'lỗi');SRV_RES=SRV_RES.filter(y=>y!==r)}catch(e){return toast('Chưa xóa được trên máy chủ: '+e.message,1)}}results.splice(ix,1);SV('res',results.filter(r=>!r.srv));audit('Xóa kết quả thi của '+r.n+' ('+r.t+', '+r.sc+'/10)');toast('Đã xóa kết quả của '+r.n,0,()=>{results.splice(ix,0,r);SV('res',results.filter(r=>!r.srv));audit('Hoàn tác xóa kết quả thi của '+r.n);R.admin('ket-qua')});R.admin('ket-qua')});
 $$('[data-dl]',view).forEach(b=>b.onclick=()=>dlr(+b.dataset.dl));$$('[data-xe]',view).forEach(b=>b.onclick=()=>expEnd(b.dataset.xe));$$('[data-lv]',view).forEach(b=>b.onclick=()=>editLeave(b.dataset.lv));
 $('[data-x]',view).onclick=()=>{const H=['STT','Họ tên','Ngày sinh','Đối tượng','Giai đoạn','Bộ đề','Từ ngày','Đến ngày','Số câu đúng','Tổng số câu','Điểm','Thời điểm nộp'],ws=XLSX.utils.aoa_to_sheet([H,...results.map((r,i)=>[i+1,r.n,r.d,r.t,r.ph,r.set,r.from,r.to,r.ok,r.tot,r.sc,r.at])]),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'KetQuaThi');XLSX.writeFile(wb,'ket_qua_thi_VLTL.xlsx');audit('Xuất Excel toàn bộ kết quả thi')};
 $('#lgx').onclick=()=>{const ws=XLSX.utils.aoa_to_sheet([['Thời gian','Ai','Làm gì'],...(AUD_SRV.length?AUD_SRV:LS(AUD,[])).slice().reverse().map(e=>[e.t,e.w,e.a])]),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'NhatKy');XLSX.writeFile(wb,'nhat_ky_thao_tac_VLTL.xlsx');audit('Xuất nhật ký thao tác')};
 $('#rl').onclick=()=>{RES_T=0;AUD_T=0;pull(true).then(()=>{toast('Đã tải lại dữ liệu Drive');R.admin()})};
 $$('[data-tg]',view).forEach(b=>b.onclick=()=>toggleSec(b.dataset.tg));
 $('#aiopen').onclick=()=>{const p=$('#aipanel');p.hidden=!p.hidden;$('#aiopen').setAttribute('aria-expanded',String(!p.hidden));if(!p.hidden)$('#aiq').focus()};$('#aib').onclick=aiExam;
 
 renderRetakes($('#rtbox'),false)}
 if(sec)setTimeout(()=>scrollSec(sec),60)};
let STU_LIST='all';
/* ---- Danh sách học viên theo đối tượng / tổng (mở từ biểu đồ ở Tổng quan Đào tạo học viên) ---- */
R.stuList=async i=>{if(!ADM&&!STF)return showLogin();
 STU_LIST=(i===undefined||i==='all')?'all':String(+i);const all=STU_LIST==='all',gi=all?-1:+STU_LIST;
 head('fa-users',all?'Tổng học viên':'Học viên – '+(SUBJ[gi]||''),'Danh sách học viên'+(all?' toàn khoa':' theo đối tượng'));buildMenu();
 const list=students.filter(s=>{if(all)return true;const o=SUBJ.indexOf(nobj(s.t));return(o<0?SUBJ.length-1:o)===gi}),
 ld=a=>(a||[]).map(l=>typeof l==='string'?l:l.d),th=a=>`<thead><tr>${a.map(x=>`<th>${x}</th>`).join('')}</tr></thead>`,
 SHEET='https://docs.google.com/spreadsheets/d/10BKtykiTg_3df4r4rL-Lg9bLwz5r3Tka/edit?gid=565591906#gid=565591906';
 const rows=list.map((s,n)=>{const k=skey(s),mt=META[k]||{},lv=ld(mt.leaves),mu=ld(mt.makeup);
  return `<tr class="click" data-n="${esc(s.n)}"><td data-l="STT">${n+1}</td><td data-l="Họ tên"><span class="av-sm">${esc(initials(s.n))}</span>${esc(s.n)}</td><td data-l="Chức danh">${esc(s.t||'—')}</td><td data-l="Thời gian TH">${esc(s.tg||((s.from||'—')+' → '+(s.to||'—')))}</td><td data-l="SĐT">${s.phone?(ADM?`<a href="tel:${esc(s.phone)}">${esc(s.phone)}</a>`:esc(mk(s.phone,0,3))):'—'}</td><td data-l="Tổng ngày nghỉ"><b>${lv.length}</b></td><td data-l="Ngày nghỉ">${esc(lv.join(', ')||'—')}</td><td data-l="Ngày bù">${esc(mu.join(', ')||'—')}</td>${ADM?`<td class="no-print"><button class="btn btn-soft btn-sm" data-lv="${esc(k)}" aria-label="Sửa ngày nghỉ, ngày bù của ${esc(s.n)}"><i class="fas fa-pen"></i></button></td>`:''}</tr>`}).join('');
 view.innerHTML=crumb('<a class="btn btn-soft" href="#/daotao">Đào tạo học viên</a>')+`<div class="card"><div class="card-header"><span>${all?'Tổng học viên':esc(SUBJ[gi])} <span class="badge badge-pill bg-ok">${list.length}</span></span></div>
  <div class="card-body pb-0"><p class="text-muted mb-2">Nguồn: ${STU_SRC?esc(STU_SRC):(STU_ERR?'lỗi: '+esc(STU_ERR):'dữ liệu máy chủ'+(OK?'':' (chưa kết nối)'))}${ADM?` · <a href="${SHEET}" target="_blank" rel="noopener">Mở Google Sheet DS học viên</a>`:''} · Bấm vào dòng để xem thông tin học viên.</p>
  ${ADM?'<details class="no-print mb-2"><summary class="text-muted" style="cursor:pointer">Nhập thêm từ Excel (tùy chọn)</summary><p class="text-muted mt-2">Cột: Họ tên | Ngày sinh | Từ ngày | Đến ngày | Phòng | Đối tượng</p><input type="file" id="imp" accept=".xlsx,.xls" aria-label="Chọn file Excel"></details>':''}</div>
  <div class="ov"><table class="tbl cards">${th(['STT','Họ tên','Chức danh','Thời gian TH','SĐT','Tổng ngày nghỉ','Ngày nghỉ (cụ thể)','Ngày bù'].concat(ADM?['']:[]))}<tbody>${rows||'<tr><td colspan="9" class="text-muted">Chưa có học viên.</td></tr>'}</tbody></table></div></div>`;
 $$('tr[data-n]',view).forEach(r=>r.onclick=e=>{if(e.target.closest('button,a'))return;showLegacy(r.dataset.n)});
 if(entitySearch&&entitySearch.kind==='student'){
  const search=entitySearch.value;entitySearch=null;
  const row=$$('tr[data-n]',view).find(r=>nz(r.dataset.n).includes(nz(search)));
  if(row){row.classList.add('search-hit');row.scrollIntoView({block:'center',behavior:'smooth'})}
 }
 $$('[data-lv]',view).forEach(b=>b.onclick=()=>editLeave(b.dataset.lv));
 const im=$('#imp');if(im)im.onchange=e=>{const f=e.target.files[0];if(!f||typeof XLSX==='undefined')return;f.arrayBuffer().then(b=>{const wb=XLSX.read(b),rs=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false}).slice(1).filter(r=>r[0]);STU_RAW=rs.map(r=>({n:r[0],d:r[1],from:r[2],to:r[3],room:r[4],t:r[5]}));SV('sv',STU_RAW);rebuildStu();if(OK)api({action:'saveStudents'},{pin:ADM,students:STU_RAW});audit('Nhập danh sách học viên từ Excel ('+rs.length+' dòng)');toast('Đã nhập '+rs.length+' dòng');R.stuList(STU_LIST)})}};

/* ===== Phân phòng: xem + kéo thả (quản trị) ===== */
document.head.insertAdjacentHTML('beforeend','<style>.chp.adm{cursor:grab;user-select:none;-webkit-user-select:none}.chp .st{color:#d92550}.dz{outline:2px dashed var(--pr);background:var(--soft)!important}body.dragging,body.dragging *{cursor:grabbing!important;user-select:none}.pool3{display:grid;gap:12px;grid-template-columns:repeat(3,minmax(0,1fr))}.pc{border:1px solid var(--bd);border-radius:8px;padding:8px;min-height:60px}.slots{display:flex;gap:14px;justify-content:center;flex-wrap:wrap;margin:18px 0}.slot{width:110px;height:120px;border-radius:12px;background:var(--card);border:3px solid var(--pr);display:grid;place-items:center;font-size:56px;font-weight:700;color:var(--hd);box-shadow:inset 0 -8px 16px rgba(63,106,216,.12)}.slot.spin{color:var(--mut);filter:blur(1px)}.slot.hit{border-color:var(--ok);color:var(--ok);animation:pop .35s}@keyframes pop{50%{transform:scale(1.12)}}@media(max-width:760px){.pool3{grid-template-columns:1fr}}</style>');
const TABS={w:'Trong tuần',t7:'Thứ Bảy',cn:'Chủ Nhật'};
const RAI=[['201-202','P.201 - 202'],['204-206','P.204 - 206'],['207A','P.207A'],['207B','P.207B'],['208-209','P.208 - 209'],['6.216','P.6.216'],['6.215','P.6.215'],['6.214','P.6.214'],['6.213','P.6.213']];
let STU_RAW=students.slice(),META={},REMOVED=[],EXTRA=[],RM_LOCK=0,DRAG=null,SUP=0,AIR=null;
const skey=x=>x.n+'|'+(x.d||''),sbyk=k=>students.find(x=>skey(x)===k)||null,RMD=()=>ROOMS2=ROOMS2||{w:{},t7:{},cn:{}};
const fold=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D');
const role=x=>{const t=nz(x&&x.t||'');return /bac si|^bs/.test(t)?'BS':/(^| )y si|^ys/.test(t)?'YS':'KTV'};
const placed=x=>Object.values((ROOMS2&&ROOMS2[TAB])||{}).some(L=>L.some(p=>p.k===skey(x)));
const legacy=id=>(SCH[TAB]?.[id]||'').split(',').filter(Boolean).map(x=>{const [n,note]=x.split('|');return{n,note:note||''}});
const chip=p=>{const r=/^BS\b/i.test(p.n)?'bs':/^YS\b/i.test(p.n)?'ys':'';return `<span class="chp ${r}" data-lg="${esc(p.n)}" tabindex="0">${esc(p.n)}${p.note?' · '+esc(p.note):''}</span>`};
const chipK=(p,rm,i)=>{const x=sbyk(p.k),mt=META[p.k]||{},lab=x?role(x)+' '+x.n.split(' ').slice(-2).join(' '):p.k.split('|')[0];return `<span class="chp ${x?role(x).toLowerCase():''} ${ADM?'adm':''}" data-k="${esc(p.k)}" data-room="${rm}" data-idx="${i}" tabindex="0" role="button">${esc(lab)}${mt.star?'<b class="st">*</b>':''}${p.note?` <small>${esc(p.note)}</small>`:''}</span>`};
const chipPool=x=>{const k=skey(x),mt=META[k]||{};return `<span class="chp ${role(x).toLowerCase()} ${ADM?'adm':''}" data-k="${esc(k)}" data-room="" tabindex="0" role="button">${esc(role(x)+' '+x.n.split(' ').slice(-2).join(' '))}${mt.star?'<b class="st">*</b>':''}</span>`};
const room=(id,t)=>{const srv=ROOMS2&&ROOMS2[TAB],all=srv?(srv[id]||[]):legacy(id),ks=srv&&hideStale()?stuKeys():null,L=ks?all.filter(p=>keyOk(ks,p.k)):all;return `<div class="rm" data-drop="${id}" data-n="${nz(L.map(p=>p.n||p.k).join(' '))}"><h3>${t}<span>${L.length} học viên</span></h3>${(srv?all.map((p,i)=>ks&&!keyOk(ks,p.k)?'':chipK(p,id,i)):L.map(chip)).join('')||`<span class="text-muted">${ADM?'Kéo học viên vào đây':'Chưa có học viên'}</span>`}</div>`};
const aiRoomHTML=()=>`<div class="card no-print"><div class="card-header">Trợ lý AI – điều động học viên vào phòng <span class="badge badge-pill bg-ok">Gemini</span></div><div class="card-body"><p class="text-muted">Tên học viên được ẩn danh trước khi gửi AI. Ví dụ: “Xếp các bạn chưa phân phòng vào P.207A và P.208 - 209, mỗi phòng tối đa 8 người”.</p><textarea id="air" rows="2" class="form-control mb-2" placeholder="Nhập yêu cầu…"></textarea><button class="btn btn-primary" id="airb">Đề xuất phân phòng</button><div id="aiw" class="mt-3"></div></div></div>`;
R.rooms=()=>{if(ADM)RMD();head('fa-th-large','Danh sách phân phòng','Sơ đồ phòng và học viên theo từng ca',(ADM||STF?'<a class="btn btn-soft no-print" href="#/diemdanh"><i class="fas fa-user-check"></i> Điểm danh</a> ':'')+'<button class="btn btn-primary no-print" onclick="print()"><i class="fas fa-print"></i> In</button>');
 view.innerHTML=crumb()+(ADM?aiRoomHTML()+poolCard():'')+printHead('Danh sách phân phòng – '+TABS[TAB])+`<div class="card no-print"><div class="card-body d-flex flex-wrap" style="gap:8px">${Object.keys(TABS).map(k=>`<button class="btn ${k===TAB?'btn-primary':'btn-soft'}" data-t="${k}">${WL()[k]}</button>`).join('')}<input class="form-control ml-auto" style="max-width:240px" id="rf" placeholder="Lọc theo tên…" aria-label="Lọc học viên"></div><div class="card-body pt-0 text-muted">${ADM?'Quản trị: nhấn giữ tên rồi kéo vào phòng; bấm tên để sửa ghi chú, dấu *, bỏ khỏi phòng.':'Bấm tên học viên để xem thông tin.'}</div></div>
 <div class="card"><div class="card-header">Khu N4</div><div class="card-body"><div class="row"><div class="col-md-5">${room('201-202','P.201 - 202')}${room('208-209','P.208 - 209')}</div><div class="col-md-2"><div class="hall">HÀNH LANG</div></div><div class="col-md-5">${room('204-206','P.204 - 206')}${room('207A','P.207A')}${room('207B','P.207B')}</div></div></div></div>
 <div class="card"><div class="card-header">Khu N6</div><div class="card-body"><div class="row">${RAI.slice(5).map(r=>`<div class="col-md-6">${room(...r)}</div>`).join('')}</div></div></div>
 <div class="alert alert-warning">${esc(META._note||'Lưu ý: Các bạn có dấu * đúng 07h phải có mặt tại phòng được phân công. Lúc 11h đến 11h30 ở phòng 207A.')}${ADM?' <button class="btn btn-soft btn-sm ml-2 no-print" id="en">✎ Sửa</button>':''}</div>`;
 $$('[data-t]',view).forEach(b=>b.onclick=()=>{TAB=b.dataset.t;R.rooms()});
 $('#rf').oninput=e=>{const k=nz(e.target.value);$$('.rm',view).forEach(r=>r.style.display=!k||r.dataset.n.includes(k)?'':'none')};
 if(ADM){bindRoomAdmin();$('#airb').onclick=aiRooms;$('#en').onclick=async()=>{const t=await ask({title:'Sửa dòng Lưu ý',input:'text',ok:'Lưu'});if(t){META._note=t;saveMeta();audit('Sửa dòng Lưu ý trang phân phòng');R.rooms()}}}};
function saveRooms(){RM_LOCK=Date.now()+60000;if(!OK||!ADM)return toast('Đã giữ trên máy. Đăng nhập quản trị để lưu lên Drive.',1);
 Promise.all(['w','t7','cn'].map(d=>api({action:'saveRooms2'},{pin:ADM,day:d,rooms:(ROOMS2||{})[d]||{}}))).then(rs=>{const b=rs.find(r=>!r||!r.ok);if(b)toast('Chưa lưu lên Drive: '+(b.error||'lỗi'),1)}).catch(e=>toast('Chưa lưu lên Drive: '+e.message,1))}
const saveMeta=()=>OK&&ADM&&api({action:'saveMeta'},{pin:ADM,meta:META,removed:REMOVED,extra:EXTRA}).then(r=>{if(!r.ok)toast('Chưa lưu được: '+(r.error||'lỗi'),1)}).catch(e=>toast('Chưa lưu được: '+e.message,1));
function dropTo(d,to){const snap=JSON.stringify(ROOMS2),Rm=RMD();Rm[TAB]=Rm[TAB]||{};const src=d.from?Rm[TAB][d.from]:null;
 const i=src?(src[d.idx]&&src[d.idx].k===d.k?d.idx:src.findIndex(x=>x.k===d.k)):-1;
 if(to==='pool'){if(i>=0)src.splice(i,1);else return}
 else{if(d.from===to)return;const p=i>=0?src.splice(i,1)[0]:{k:d.k,note:''},dst=Rm[TAB][to]=Rm[TAB][to]||[];if(!dst.some(y=>y.k===p.k&&y.note===(p.note||'')))dst.push(p)}
 {const sx=sbyk(d.k);audit('Chuyển '+(sx?sx.n:d.k.split('|')[0])+' → '+(to==='pool'?'chưa phân phòng':'phòng '+to)+' ('+TABS[TAB]+')')}saveRooms();const y=scrollY;R.rooms();scrollTo(0,y);toast('Đã chuyển học viên',0,()=>{ROOMS2=JSON.parse(snap);saveRooms();R.rooms()})}
function startDrag(x,y){if(!DRAG||DRAG.on)return;DRAG.on=true;const g=DRAG.c.cloneNode(true);g.style.cssText='position:fixed;left:0;top:0;pointer-events:none;z-index:200;opacity:.9;box-shadow:0 4px 14px rgba(0,0,0,.25);transform:translate('+(x+8)+'px,'+(y+8)+'px)';document.body.appendChild(g);DRAG.g=g;document.body.classList.add('dragging')}
function endDrag(){if(DRAG){clearTimeout(DRAG.timer);DRAG.g&&DRAG.g.remove()}DRAG=null;document.body.classList.remove('dragging');$$('.dz').forEach(z=>z.classList.remove('dz'))}
document.addEventListener('pointerdown',e=>{if(!ADM)return;const c=e.target.closest&&e.target.closest('.chp.adm[data-k]');if(!c)return;DRAG={c,k:c.dataset.k,from:c.dataset.room||'',idx:+c.dataset.idx,x:e.clientX,y:e.clientY,on:false,t:e.pointerType};if(e.pointerType==='touch')DRAG.timer=setTimeout(()=>startDrag(DRAG.x,DRAG.y),250)});
document.addEventListener('pointermove',e=>{if(!DRAG)return;const dx=Math.abs(e.clientX-DRAG.x),dy=Math.abs(e.clientY-DRAG.y);if(!DRAG.on){if(DRAG.t==='touch'){if(dx>8||dy>8){clearTimeout(DRAG.timer);DRAG=null}}else if(dx>5||dy>5)startDrag(e.clientX,e.clientY);return}
 DRAG.g.style.transform='translate('+(e.clientX+8)+'px,'+(e.clientY+8)+'px)';$$('.dz').forEach(z=>z.classList.remove('dz'));const el=document.elementFromPoint(e.clientX,e.clientY),z=el&&el.closest('[data-drop]');if(z)z.classList.add('dz')});
document.addEventListener('touchmove',e=>{if(DRAG&&DRAG.on)e.preventDefault()},{passive:false});
document.addEventListener('pointerup',e=>{if(!DRAG)return;const d=DRAG,was=d.on;let to=null;if(was){const el=document.elementFromPoint(e.clientX,e.clientY),z=el&&el.closest('[data-drop]');if(z)to=z.dataset.drop}endDrag();if(was){SUP=Date.now();if(to)dropTo(d,to)}});
document.addEventListener('pointercancel',endDrag);
document.addEventListener('click',e=>{const c=e.target.closest&&e.target.closest('.chp[data-k],.chp[data-lg]');if(!c||Date.now()-SUP<=400)return;c.dataset.lg?showLegacy(c.dataset.lg):openStu(c.dataset.k,c.dataset.room,+c.dataset.idx)});
/* ===== Khôi phục tính năng cũ: thông tin học viên, xóa/thêm/hết hạn, Dashboard, xuất Excel, tải đề, DS Drive ===== */
const parseDMY=v=>{const m=String(v||'').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);return m?new Date(+m[3],+m[2]-1,+m[1]):null};
const expired=x=>{const d=parseDMY(x.to);if(!d)return false;const t=new Date();t.setHours(0,0,0,0);return d<t};
const WL=()=>{const d=new Date(),wd=(d.getDay()+6)%7,mon=new Date(d.getFullYear(),d.getMonth(),d.getDate()-wd),add=n=>new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+n),f=x=>String(x.getDate()).padStart(2,'0')+'/'+String(x.getMonth()+1).padStart(2,'0');return{w:'Trong tuần ('+f(mon)+' – '+f(add(4))+')',t7:'Thứ Bảy '+f(add(5)),cn:'Chủ Nhật '+f(add(6))}};
const nobj=t=>{const s=nz(t);return /bac si|^bs/.test(s)?'Bác sĩ':/cu nhan|ktv|phcn/.test(s)?'Cử nhân PHCN':/(^| )y si|^ys/.test(s)?'Y sĩ':'Khác'};
const rebuildStu=()=>{students=STU_RAW.concat(EXTRA).filter(x=>REMOVED.indexOf(skey(x))<0)};
let STU_SRC='',STU_ERR='';
const mk=(v,a,b)=>{v=String(v||'');return v.length>a+b?v.slice(0,a)+'•'.repeat(v.length-a-b)+v.slice(-b):v?'•'.repeat(v.length):''};
const stuTable=x=>`<table class="tbl"><tr><td>Chức danh</td><td><b>${esc(x.t||'—')}</b></td></tr><tr><td>Ngày sinh</td><td><b>${esc(x.d?(ADM?x.d:'••/••/••••'):'—')}</b></td></tr><tr><td>SĐT</td><td><b>${x.phone?(ADM?`<a href="tel:${esc(x.phone)}">${esc(x.phone)}</a>`:esc(mk(x.phone,0,3))):'—'}</b></td></tr>${x.cccd?`<tr><td>CCCD</td><td><b>${esc(ADM?x.cccd:mk(x.cccd,3,3))}</b></td></tr>`:''}<tr><td>Thời gian thực tập</td><td><b>${esc(x.tg||((x.from||'?')+' → '+(x.to||'?')))}</b>${expired(x)?' <span class="text-danger font-weight-bold">⚠ đã hết hạn</span>':''}</td></tr><tr><td>Ghi chú</td><td>${esc(x.note||'—')}</td></tr></table>`;
const stripRole=e=>e.split('|')[0].replace(/^(CCHN KTV|CCHN YS|BS|YS|KTV|CN|SV)\s+/i,'').trim();
function findStu(name){const nn=x=>fold(x).toLowerCase().replace(/\s+/g,' ').trim(),c=nn(stripRole(name).replace(/\b(19|20)\d{2}\b/g,''));if(!c)return[];let L=students.filter(x=>x.n&&nn(x.n)===c);if(L.length)return L.slice(0,3);L=students.filter(x=>x.n&&nn(x.n).endsWith(' '+c));return L.slice(0,3)}
function showLegacy(n){const L=findStu(n),m=modal(`<h5>${esc(L.length===1?L[0].n:n)}</h5>${L.length?L.map(stuTable).join('<hr>'):'<p class="text-muted">Chưa có trong danh sách học viên'+(STU_SRC?' ('+esc(STU_SRC)+')':'')+'.</p>'}${L.length>1?'<p class="text-muted">Có '+L.length+' học viên trùng tên, hiển thị tất cả.</p>':''}<button class="btn btn-soft mt-2" id="sc">Đóng</button>`);$('#sc',m).onclick=()=>m.remove()}
function openStu(k,rm,idx){const x=sbyk(k),mt=META[k]||{},pl=rm&&ROOMS2?((ROOMS2[TAB]||{})[rm]||[])[idx]:null,others=RAI.filter(([id])=>id!==rm);
 const m=modal(`<h5>${esc(x?x.n:k.split('|')[0])}</h5>${x?stuTable(x):'<p class="text-muted">Không còn trong danh sách.</p>'}${ADM?`${pl?`<label class="mt-2">Ghi chú ca (hiện sau tên)</label><input class="form-control" id="sn" value="${esc(pl.note||'')}" placeholder="sáng, chiều…">`:''}<label class="mt-2">Số ngày đã nghỉ bù</label><input class="form-control" id="so" value="${esc(mt.off||'')}"><div class="custom-control custom-checkbox mt-2"><input type="checkbox" class="custom-control-input" id="ss" ${mt.star?'checked':''}><label class="custom-control-label" for="ss">Dấu * (đúng 07h có mặt)</label></div>${rm?`<label class="mt-2">Thêm sang phòng khác (ví dụ ca chiều)</label><div class="d-flex" style="gap:6px"><select id="sr" class="form-control">${others.map(([id,n])=>`<option value="${id}">${n}</option>`).join('')}</select><button class="btn btn-soft" id="sa">Thêm</button></div>`:''}<div class="d-flex mt-3 flex-wrap" style="gap:8px"><button class="btn btn-primary" id="sv">Lưu</button>${pl?'<button class="btn btn-soft" id="su">Bỏ khỏi phòng</button>':''}<button class="btn btn-soft ml-auto" id="sc">Đóng</button></div><button class="btn btn-danger btn-block mt-3" id="sd">Xóa khỏi danh sách học viên</button>`:'<button class="btn btn-soft mt-3" id="sc">Đóng</button>'}`);
 $('#sc',m).onclick=()=>m.remove();if(!ADM)return;audit('Xem thông tin học viên '+(x?x.n:k.split('|')[0]));
 $('#sv',m).onclick=()=>{if(pl)pl.note=$('#sn',m).value.trim();META[k]={...META[k],off:$('#so',m).value.trim(),star:$('#ss',m).checked};if(pl)saveRooms();saveMeta();audit('Sửa ghi chú/dấu */nghỉ bù của '+(x?x.n:k.split('|')[0]));m.remove();R.rooms()};
 const u=$('#su',m);if(u)u.onclick=()=>{ROOMS2[TAB][rm].splice(idx,1);saveRooms();m.remove();R.rooms()};
 const a=$('#sa',m);if(a)a.onclick=()=>{const to=$('#sr',m).value,dst=ROOMS2[TAB][to]=ROOMS2[TAB][to]||[];dst.push({k,note:''});saveRooms();m.remove();R.rooms()};
 $('#sd',m).onclick=async()=>{if(await delStudent(k)){m.remove();R.rooms()}}}
async function delStudent(k){const x=sbyk(k),nm=x?x.n:k.split('|')[0];if(!await ask({title:'Xóa học viên',msg:'Xóa '+nm+' khỏi danh sách học viên? Người này cũng bị bỏ khỏi tất cả các phòng.',ok:'Xóa'}))return false;
 if(EXTRA.some(y=>skey(y)===k))EXTRA=EXTRA.filter(y=>skey(y)!==k);else if(REMOVED.indexOf(k)<0)REMOVED.push(k);delete META[k];
 ['w','t7','cn'].forEach(d=>Object.keys((ROOMS2||{})[d]||{}).forEach(r=>{ROOMS2[d][r]=ROOMS2[d][r].filter(p=>p.k!==k)}));rebuildStu();saveRooms();saveMeta();audit('Xóa học viên '+nm);
 toast('Đã xóa '+nm,0,()=>{REMOVED=REMOVED.filter(z=>z!==k);rebuildStu();saveMeta();R.rooms()});return true}
const expiredCard=()=>{const L=students.filter(expired);return L.length?`<div class="card no-print" style="border-left:4px solid var(--no)"><div class="card-header text-danger">⚠ ${L.length} học viên đã hết thời gian thực tập – nên xóa khỏi danh sách</div><div class="card-body">${L.map(x=>`<div class="d-flex align-items-center py-1" style="gap:8px"><span class="flex-fill">${esc(role(x)+' '+x.n)} <small class="text-muted">(đến ${esc(x.to)})</small></span><button class="btn btn-danger btn-sm" data-dx="${esc(skey(x))}">Xóa</button></div>`).join('')}</div></div>`:''};
function poolCard(){const un=students.filter(x=>!placed(x)),g={BS:[],KTV:[],YS:[]};un.forEach(x=>g[role(x)].push(x));
 const col=(a,t)=>`<div class="pc"><b>${t}</b> <span class="badge badge-pill bg-ok">${g[a].length}</span><div class="mt-2">${g[a].map(chipPool).join('')||'<span class="text-muted">—</span>'}</div></div>`,
 rem=REMOVED.map(k=>{const x=STU_RAW.find(y=>skey(y)===k);return x?`<div class="d-flex py-1" style="gap:8px"><span class="flex-fill">${esc(x.n)}</span><button class="btn btn-soft btn-sm" data-rs="${esc(k)}">Khôi phục</button></div>`:''}).join('');
 return expiredCard()+`<div class="card no-print" data-drop="pool"><div class="card-header">Học viên chưa phân phòng <span class="badge badge-pill bg-ok">${un.length}</span></div><div class="card-body"><div class="pool3">${col('BS','Bác sĩ')}${col('KTV','KTY PHCN')}${col('YS','Y sĩ')}</div><div class="d-flex flex-wrap mt-3" style="gap:6px"><input id="xn" class="form-control" style="flex:1;min-width:180px" placeholder="Gõ thêm tên học viên…" aria-label="Tên học viên mới"><select id="xt" class="form-control" style="width:auto"><option value="BS">BS</option><option value="KTV">KTV</option><option value="YS">YS</option></select><button class="btn btn-primary" id="xadd">Thêm</button></div>${rem?`<details class="mt-3"><summary class="text-muted" style="cursor:pointer">Học viên đã xóa (${REMOVED.length}) – khôi phục</summary>${rem}</details>`:''}</div></div>`}
function bindRoomAdmin(){const a=$('#xadd');if(a)a.onclick=()=>{const n=$('#xn').value.trim().replace(/\s+/g,' ');if(!n)return;const t={BS:'Bác sĩ',KTV:'KTY PHCN',YS:'Y sĩ YHCT'}[$('#xt').value],x={n,d:'',phone:'',t,tg:'',from:'',to:'',note:'',extra:true};if(students.some(y=>skey(y)===skey(x)))return toast('Học viên này đã có trong danh sách',1);EXTRA.push(x);rebuildStu();saveMeta();audit('Thêm học viên '+n);R.rooms()};
 $$('[data-rs]',view).forEach(b=>b.onclick=()=>{REMOVED=REMOVED.filter(z=>z!==b.dataset.rs);rebuildStu();saveMeta();audit('Khôi phục học viên đã xóa');R.rooms()});
 $$('[data-dx]',view).forEach(b=>b.onclick=async()=>{if(await delStudent(b.dataset.dx))R.rooms()})}
/* --- Danh sách học viên từ file Excel trên Drive --- */
function parseStu(rows){let h=-1;for(let i=0;i<rows.length;i++){if(rows[i].some(c=>fold(String(c)).toLowerCase().replace(/\s+/g,' ').trim()==='ho va ten')){h=i;break}}if(h<0)return[];
 const H=rows[h].map(c=>fold(String(c)).toLowerCase().replace(/\s+/g,' ').trim()),col=re=>H.findIndex(x=>re.test(x)),cN=col(/^ho va ten/),cD=col(/nam sinh|ngay sinh/),cP=col(/^sdt|so dien thoai/),cT=col(/^doi tuong|chuc danh/),cR=col(/^phong/),cG=col(/^thoi gian/),cC=col(/cccd|can cuoc|cmnd|dinh danh/),cK=H.map((x,i)=>/^ghi chu/.test(x)?i:-1).filter(i=>i>=0),out=[];
 for(let i=h+1;i<rows.length;i++){const r=rows[i],n=String(r[cN]||'').trim();if(!n||!(String(r[cT]||'').trim()||String(r[cP]||'').trim()))continue;const tg=String(r[cG]||'').replace(/\s+/g,' ').trim(),m=tg.match(/(\d{1,2}\/\d{1,2}\/\d{4}).*?(\d{1,2}\/\d{1,2}\/\d{4})/);let ph=String(r[cP]||'').replace(/\D/g,'');if(ph.length===9)ph='0'+ph;
  out.push({n,d:String(r[cD]||'').trim(),phone:ph,cccd:cC>=0?String(r[cC]||'').replace(/\s/g,''):'',t:String(r[cT]||'').replace(/\s+/g,' ').trim(),room:String(r[cR]||'').trim(),tg,from:m?m[1]:'',to:m?m[2]:'',note:cK.map(k=>String(r[k]||'').replace(/\s+/g,' ').trim()).filter(x=>x).join('; ')})}return out}
async function loadStudents(){if(!OK||!FILES.length||typeof XLSX==='undefined')return;
 const L=FILES.filter(f=>(/spreadsheet|excel/i.test(f.mime)||/\.xlsx?$/i.test(f.name))&&/(^| )(ds sv|ds hoc vien|danh sach sinh vien|danh sach hoc vien)( |$)/.test(nz(f.name))).sort((a,b)=>(b.modified||0)-(a.modified||0));if(!L.length){STU_SRC='';return}
 try{const r=await stuFetch(L[0].id);const wb=r.wb,o=parseStu(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1,raw:false,defval:''}));if(!o.length)throw new Error('Không đọc được học viên (dòng tiêu đề cần có “Họ và tên”)');STU_RAW=o;STU_SRC=L[0].name;SV('vltl_stu_fid',L[0].id);STU_ERR='';rebuildStu();homeChartRefresh();pruneRooms().catch(()=>{})}catch(e){STU_ERR=String(e.message||e)}}
/* --- Xuất kết quả cuối đợt, tải đề thi --- */
const periodText=(f,t)=>f&&t?'Từ ngày '+f+' đến ngày '+t:f?'Từ ngày '+f:t?'Đến ngày '+t:'';
function scoreFor(name,obj){const l=results.filter(r=>norm(r.n)===norm(name)&&nobj(r.t)===obj&&r.type!=='wheel'&&r.sc!=null&&r.sc!=='—');return l.length?l[l.length-1].sc:''}
async function expEnd(obj){const d=new Date(),mo='THÁNG '+(d.getMonth()+1)+'/'+d.getFullYear(),ngay='TP. Hồ Chí Minh, ngày '+String(d.getDate()).padStart(2,'0')+' tháng '+String(d.getMonth()+1).padStart(2,'0')+' năm '+d.getFullYear(),list=students.filter(s=>nobj(s.t)===obj),ktv=obj==='Cử nhân PHCN',
 title=ktv?'DANH SÁCH KTV VLTL CHỨNG CHỈ HÀNH NGHỀ THI THỰC HÀNH CUỐI ĐỢT '+mo:obj==='Y sĩ'?'DANH SÁCH Y SĨ THỰC HÀNH CHỨNG CHỈ HÀNH NGHỀ THI CUỐI ĐỢT '+mo:'DANH SÁCH BÁC SĨ CHỨNG CHỈ HÀNH NGHỀ THI CUỐI ĐỢT '+mo;
 if(typeof XLSX==='undefined')return toast('Chưa tải thư viện Excel',1);
 if(!list.length&&!await ask({title:'Chưa có học viên',msg:'Chưa có học viên '+obj+' trong danh sách. Vẫn tạo file mẫu trống?',ok:'Tạo file'}))return;
 const rows=[['BỆNH VIỆN Y HỌC CỔ TRUYỀN THÀNH PHỐ HỒ CHÍ MINH','','CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM'],['KHOA VLTL - PHCN','','Độc lập - Tự do - Hạnh phúc'],['','',ngay],[title],[]];
 if(ktv){rows.push(['STT','Họ và tên','Thời gian thực hành','Ký tên','Điểm thi','Người hướng dẫn']);list.forEach((s,i)=>rows.push([i+1,s.n,periodText(s.from,s.to),'',scoreFor(s.n,obj),'']))}
 else{rows.push(['STT','Họ và tên','Thời gian thực tập','Ký tên','','Người hướng dẫn tại khoa'],['','','','Lý thuyết','Thực hành','']);list.forEach((s,i)=>rows.push([i+1,s.n,periodText(s.from,s.to),scoreFor(s.n,obj),'','']))}
 rows.push([],['','','Trưởng khoa'],[],[],[],['','','Nguyễn Thị Ly Châu']);
 const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:6},{wch:28},{wch:40},{wch:14},{wch:14},{wch:22}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'KetQua');
 const fn='Ket_qua_'+(ktv?'KTV':obj==='Y sĩ'?'YSi':'BS')+'_cuoi_dot_'+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+'.xlsx';XLSX.writeFile(wb,fn);audit('Xuất kết quả cuối đợt '+obj);
 if(OK&&ADM){try{const r=await api({action:'saveExport'},{pin:ADM,name:fn,data:XLSX.write(wb,{type:'base64',bookType:'xlsx'})});toast(r&&r.ok?'Đã tải về và lưu lên Drive':'Đã tải về máy. Chưa lưu Drive: '+(r&&r.error||''),!(r&&r.ok))}catch(e){toast('Đã tải về máy. Chưa lưu Drive: '+e.message,1)}}else toast('Đã tải file về máy')}
const paperHTML=r=>`<html><head><meta charset="utf-8"><title>Đề thi</title><style>body{font-family:'Times New Roman';font-size:12pt}.q{margin:8pt 0}.ok{color:#0a7d3a;font-weight:bold}.bad{color:#c00000}</style></head><body><h2 style="text-align:center">ĐỀ THI KẾT THÚC THỰC HÀNH – KHOA VLTL – PHCN</h2><p>Họ tên: <b>${esc(r.n)}</b> – Ngày sinh: ${esc(r.d)}<br>Đối tượng: ${esc(r.t)}${r.ph&&r.t==='Cử nhân PHCN'?' – '+esc(r.ph):''} – Bộ đề số ${r.set}<br>Thời điểm nộp: ${esc(r.at)}<br>Kết quả: ${r.ok}/${r.tot} câu đúng – Điểm: <b>${r.sc}</b>/10</p><hr>${r.qs.map((q,k)=>`<div class="q"><b>Câu ${k+1}.</b> ${esc(q.q)}${q.o.map((t,m)=>`<div class="${m===q.a?'ok':(r.ans[k]===m?'bad':'')}">${'ABCD'[m]}. ${esc(t)}${m===q.a?' ✔':''}${r.ans[k]===m?' ◄ thí sinh chọn':''}</div>`).join('')}</div>`).join('')}</body></html>`;
function dlr(ix){const r=results[ix];if(!r||!r.qs)return toast('Không có dữ liệu đề thi',1);audit('Tải đề thi của '+r.n);const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([paperHTML(r)],{type:'application/msword'}));a.download='de_thi_'+fold(r.n).replace(/\W+/g,'_')+'_de'+r.set+'.doc';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
async function dlPin(ix){const p=await ask({title:'Quản trị viên',msg:'Nhập mật khẩu để tải đề thi của thí sinh.',input:'password',ok:'Tải'});if(!p)return;if(!OK)return toast('Chưa cấu hình kết nối Drive',1);try{const r=await api({action:'auth'},{pin:p});r.ok?dlr(ix):toast('Sai mật khẩu',1)}catch(e){toast('Không kết nối được máy chủ',1)}}
/* --- Trợ lý AI: phân phòng (tên được ẩn danh) --- */
function nameVariants(k){const x=sbyk(k);if(!x)return[];const t=x.n.trim().split(/\s+/),v=[x.n];if(t.length>=3)v.push(t.slice(-2).join(' '));const one=t[t.length-1];if(one.length>=3&&students.filter(y=>fold(y.n).toLowerCase().split(/\s+/).pop()===fold(one).toLowerCase()).length===1)v.push(one);return v}
function maskText(text,items){const orig=text.normalize('NFC'),f=fold(orig).toLowerCase(),g={};items.forEach(it=>{const n=fold(it.name).toLowerCase().trim();if(n.length>=3)(g[n]=g[n]||[]).push(it.id)});const hits=[];
 Object.keys(g).sort((a,b)=>b.length-a.length).forEach(n=>{const re=new RegExp('(^|[^a-z0-9])('+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+')+')(?![a-z0-9])','g');let m;while((m=re.exec(f))){const a=m.index+m[1].length,b=a+m[2].length;if(!hits.some(h=>a<h.b&&b>h.a))hits.push({a,b,t:'học viên '+[...new Set(g[n])].join(' và ')})}});
 hits.sort((x,y)=>y.a-x.a);let out=orig;hits.forEach(h=>{out=out.slice(0,h.a)+h.t+out.slice(h.b)});return out}
function aiEnts(){const L=[],Rm=(ROOMS2&&ROOMS2[TAB])||{};RAI.forEach(([id])=>(Rm[id]||[]).forEach(p=>L.push({k:p.k,note:p.note||'',room:id})));students.filter(x=>!placed(x)).forEach(x=>L.push({k:skey(x),note:'',room:'none'}));return L}
async function aiRooms(){const o=$('#aiw'),raw=($('#air').value||'').trim()||'Chia đều vào các phòng',E=aiEnts();if(!E.length){o.innerHTML='<p class="text-muted">Tab này chưa có học viên để phân.</p>';return}
 o.innerHTML='<span class="text-muted">Đang hỏi trợ lý AI…</span>';
 try{const items=[];E.forEach((e,i)=>nameVariants(e.k).forEach(n=>items.push({name:n,id:'H'+(i+1)})));
  const r=await api({action:'aiRooms'},{pin:ADM,text:maskText(raw,items),rooms:RAI.map(([id,name])=>({id,name})),students:E.map((e,i)=>{const x=sbyk(e.k);return{id:'H'+(i+1),role:x?role(x):'khác',note:e.note,cur:e.room}})});
  if(r.error)throw new Error(r.error);const ids=RAI.map(a=>a[0]),a=r.assign||{};
  for(let i=0;i<E.length;i++){const v=a['H'+(i+1)];if(v!=='none'&&ids.indexOf(v)<0)throw new Error('AI trả kết quả chưa hợp lệ, hãy thử lại')}
  AIR={E,a};const nm=Object.fromEntries(RAI);nm.none='Chưa phân phòng';const mv=E.map((e,i)=>({e,to:a['H'+(i+1)]})).filter(m=>m.e.room!==m.to);
  o.innerHTML=(mv.length?`<p><b>${mv.length}</b> thay đổi:</p><div class="ov"><table class="tbl"><tr><th>Học viên</th><th>Từ</th><th>Sang</th></tr>${mv.map(m=>{const x=sbyk(m.e.k);return `<tr><td>${esc(x?role(x)+' '+x.n:m.e.k)}${m.e.note?' · '+esc(m.e.note):''}</td><td>${nm[m.e.room]}</td><td><b>${nm[m.to]}</b></td></tr>`}).join('')}</table></div><button class="btn btn-primary mt-2" id="aiap">Áp dụng phân phòng này</button>`:'<p class="text-muted">Không có thay đổi nào.</p>')+`<p class="text-muted">${esc(r.note||'')}</p>`;
  const b=$('#aiap');if(b)b.onclick=()=>{const snap=JSON.stringify(ROOMS2),nd={};AIR.E.forEach((e,i)=>{const v=AIR.a['H'+(i+1)];if(v!=='none')(nd[v]=nd[v]||[]).push({k:e.k,note:e.note})});RMD()[TAB]=nd;audit('Áp dụng phân phòng do trợ lý AI đề xuất ('+TABS[TAB]+')');saveRooms();R.rooms();toast('Đã áp dụng phân phòng',0,()=>{ROOMS2=JSON.parse(snap);saveRooms();R.rooms()})}}
 catch(e){o.innerHTML=`<p class="text-danger">${esc(e.message)}</p>`}}
/* --- Trợ lý AI: mở / đóng thi --- */
const EXK=[];[0,1,2].forEach(i=>LB[i].forEach(l=>EXK.push([SUBJ[i]+'|'+l,NSET[i]])));let AIX=[];
async function aiExam(){const t=$('#aiq').value.trim(),o=$('#aio');if(!t)return;o.innerHTML='<span class="text-muted">Đang hỏi trợ lý AI…</span>';
 try{const r=await api({action:'aiExam'},{pin:ADM,text:t,state:open});if(r.error)throw new Error(r.error);
  AIX=(r.actions||[]).filter(a=>{const k=EXK.find(x=>x[0]===a.key);return k&&typeof a.on==='boolean'&&(!a.on||(Number.isInteger(a.set)&&a.set>=1&&a.set<=k[1]))});
  o.innerHTML=(AIX.length?`<table class="tbl"><tr><th>Mục thi</th><th>Thao tác</th></tr>${AIX.map(a=>`<tr><td>${esc(a.key.replace('|',' – '))}</td><td><b>${a.on?'MỞ – đề '+a.set:'ĐÓNG'}</b></td></tr>`).join('')}</table><button class="btn btn-primary mt-2" id="aiap">Áp dụng</button>`:'<p class="text-muted">Không có thay đổi nào được đề xuất.</p>')+`<p class="text-muted">${esc(r.note||'')}</p>`;
  const b=$('#aiap');if(b)b.onclick=()=>{AIX.forEach(a=>{const c=open[a.key]||{on:false,set:1};open[a.key]={on:a.on,set:a.on?a.set:c.set||1}});audit('Áp dụng đề xuất của trợ lý AI (mở/đóng thi): '+AIX.map(a=>a.key.replace('|',' – ')+(a.on?' MỞ đề '+a.set:' ĐÓNG')).join('; '));SV('open',open);api({action:'setConfig'},{pin:ADM,open}).then(r=>{toast(r.ok?'Đã áp dụng và lưu cấu hình thi':'Chưa lưu được: '+(r.error||'lỗi'),!r.ok);R.admin()})}}
 catch(e){o.innerHTML=`<p class="text-danger">${esc(e.message)}</p>`}}
/* --- Vòng quay dạng ô số (slot) --- */
const WHEEL_N={0:3,1:8,2:3},wheelOn=i=>!!(open['wheel|'+SUBJ[i]]&&open['wheel|'+SUBJ[i]].on);
function wheelPool(i){const seen={},L=[];bkFiles(i).forEach((f,k)=>{const name=f.name.replace(/\.[a-z0-9]+$/i,''),m=name.match(/(?:^|[\s_-])(\d{1,3})(?:[\s._-]|$)/)||name.match(/(\d{1,3})/),num=m?String(+m[1]):String(k+1);if(!seen[num]){seen[num]=1;L.push({num,name,id:f.id})}});
 return L.length?L.sort((a,b)=>a.num-b.num):(D.CHECK||[1,2,3,4,5,6,7,8].map(n=>['Bảng kiểm QTKT số '+n])).map((c,k)=>({num:String(k+1),name:c[0],id:null}))}
const wItems=L=>`<ol class="mb-0">${L.map(it=>`<li class="mb-2"><b>${esc(it.num?it.num+'. ':'')}${esc(it.name)}</b>${it.id?` <button class="btn btn-soft btn-sm" data-id="${it.id}" data-n="${esc(it.name)}">Xem</button> <a class="btn btn-soft btn-sm" target="_blank" rel="noopener" href="https://drive.google.com/uc?export=download&id=${it.id}">Tải</a>`:''}</li>`).join('')}</ol>`;
const bindDrive=r=>$$('[data-id]',r).forEach(b=>b.onclick=()=>openDrive(b.dataset.id,b.dataset.n));
function wheelMount(i){const n=WHEEL_N[i]||3;
 view.insertAdjacentHTML('beforeend',(wheelOn(i)?`<div class="card" style="border:2px solid var(--pr)"><div class="card-header">Quay bảng kiểm QTKT – ${SUBJ[i]}</div><div class="card-body text-center"><p class="text-muted">Bấm QUAY: ${n} ô số sẽ chạy và dừng lần lượt, mỗi ô là một bảng kiểm bạn sẽ thi.</p><div class="row justify-content-center"><div class="col-md-4 mb-2"><input class="form-control" id="wn" placeholder="Họ và tên" aria-label="Họ và tên"></div><div class="col-md-3 mb-2"><input class="form-control" id="wd" placeholder="dd/mm/yyyy" aria-label="Ngày sinh"></div></div><div class="slots">${Array.from({length:n},()=>'<div class="slot" aria-live="polite">?</div>').join('')}</div><button class="btn btn-primary btn-lg" id="spin"><i class="fas fa-dice"></i> QUAY</button><div id="wres" class="text-left mt-4"></div></div></div>`:'')+`<div class="card"><div class="card-header">Tra cứu bảng kiểm đã quay</div><div class="card-body"><div class="d-flex flex-wrap" style="gap:8px"><input class="form-control" style="max-width:240px" id="wln" placeholder="Họ tên"><input class="form-control" style="max-width:180px" id="wld" placeholder="dd/mm/yyyy"><button class="btn btn-soft" id="wlk">Xem</button></div><div id="wlo" class="mt-3"></div></div></div>`);
 if(wheelOn(i))$('#spin').onclick=()=>spinSlots(i);
 $('#wlk').onclick=()=>{const nm=norm($('#wln').value),d=norm($('#wld').value),rec=LS('wheel_log',[]).filter(r=>r.t===SUBJ[i]&&norm(r.n)===nm&&(!d||norm(r.d)===d)).pop(),o=$('#wlo');
  o.innerHTML=rec?`<div class="alert alert-info">Kết quả lúc ${esc(rec.at)}</div>${wItems(rec.items)}`:'<p class="text-muted">Chưa có kết quả quay cho học viên này.</p>';bindDrive(o)}}
function spinSlots(i){const n=WHEEL_N[i]||3,pool=wheelPool(i),name=$('#wn').value.trim(),d=$('#wd').value.trim();
 if(!name)return toast('Vui lòng nhập họ tên học viên',1);if(pool.length<n)return toast('Chưa đủ bảng kiểm trên Drive (cần ít nhất '+n+')',1);
 const old=LS('wheel_log',[]).filter(r=>r.t===SUBJ[i]&&norm(r.n)===norm(name)&&(!d||norm(r.d)===norm(d))).pop();
 const go=()=>{const pick=shf(pool,Math.random).slice(0,n),boxes=$$('.slot'),btn=$('#spin');btn.disabled=true;$('#wres').innerHTML='';
  boxes.forEach(b=>{b.classList.remove('hit');b.classList.add('spin')});
  const iv=setInterval(()=>boxes.forEach(b=>{if(b.classList.contains('spin'))b.textContent=pool[Math.floor(Math.random()*pool.length)].num}),70);
  pick.forEach((p,k)=>setTimeout(()=>{boxes[k].textContent=p.num;boxes[k].classList.remove('spin');boxes[k].classList.add('hit');
   if(k===n-1){clearInterval(iv);btn.disabled=false;const items=pick.map(x=>({num:x.num,name:x.name,id:x.id})),rec={n:name,d,t:SUBJ[i],at:new Date().toLocaleString('vi-VN'),items};
    const w=LS('wheel_log',[]);w.push(rec);SV('wheel_log',w);audit('Quay bảng kiểm QTKT ('+SUBJ[i]+'): '+items.map(x=>x.num).join(', '),name);if(OK)api({action:'saveWheel'},{n:name,d,t:SUBJ[i],items:items.map(x=>x.num+'. '+x.name)}).catch(()=>{});
    $('#wres').innerHTML=`<div class="alert alert-success">Kết quả quay cho <b>${esc(name)}</b>: bảng kiểm số <b>${items.map(x=>x.num).join(', ')}</b></div>${wItems(items)}`;bindDrive($('#wres'));toast('Đã lưu kết quả quay')}},1500+k*1100))};
 old?ask({title:'Học viên đã quay trước đó',msg:'Đã có kết quả quay của học viên này. Quay lại sẽ thêm kết quả mới. Tiếp tục?',ok:'Quay lại'}).then(y=>y&&go()):go()}
document.head.insertAdjacentHTML('beforeend','<style>.widget .wn{display:block!important;width:100%;text-align:center!important}</style>');
/* ===================== ĐIỂM DANH ===================== */
document.head.insertAdjacentHTML('beforeend','<style>'+
'.ab{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--bd);background:var(--card);color:inherit;border-radius:6px;padding:5px 10px;font-size:12.5px;cursor:pointer;line-height:1.2;min-height:34px}'+
'.ab:hover{border-color:var(--pr)}.ab.sm{padding:3px 8px;min-height:28px;font-size:12px}'+
'.ab.P{border-left:4px solid #3ac47d}.ab.L{border-left:4px solid #f7b924}.ab.E{border-left:4px solid #16aaff}.ab.U{border-left:4px solid #d92550}'+
'.ab.on{color:#fff;border-color:transparent}.ab.on.P{background:#3ac47d}.ab.on.L{background:#f7b924;color:#1e2a3a}.ab.on.E{background:#16aaff}.ab.on.U{background:#d92550}'+
'.arow{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:9px 0;border-bottom:1px solid var(--bd)}.arow:last-child{border-bottom:0}'+
'.arow .nm{flex:1 1 200px;min-width:150px}.arow .bt{display:flex;flex-wrap:wrap;gap:6px}'+
'.sugt{font-size:11px;color:#0b7bc4;font-weight:600}.rt{font-size:12px;font-weight:700;padding:2px 8px;border-radius:12px;display:inline-block;margin-top:2px}'+
'.att-sticky{position:sticky;bottom:0;z-index:5}@media print{.att-sticky{display:none}}'+
'.att-rh{width:100%;border:0;background:transparent;color:inherit;cursor:pointer;text-align:left;display:flex;align-items:center;justify-content:space-between;gap:10px;transition:background .2s}.att-rh:hover,.att-rh:focus{background:rgba(63,106,216,.07);outline:none}.att-rh[aria-expanded=false]{border-bottom:0}.att-chev{transition:transform .2s}'+
'</style>');

const AST={P:{l:'Có mặt',f:'Có mặt',ic:'fa-check'},L:{l:'Trễ',f:'Trễ',ic:'fa-clock'},E:{l:'Có phép',f:'Vắng có phép',ic:'fa-envelope-open'},U:{l:'Không phép',f:'Vắng không phép',ic:'fa-user-times'}};
const AK=['P','L','E','U'];
const pad2=n=>String(n).padStart(2,'0'),isoD=d=>d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());
const dmyS=s=>{const p=s.split('-');return p[2]+'/'+p[1]+'/'+p[0]};
const dateOf=s=>{const p=s.split('-').map(Number);return new Date(p[0],p[1]-1,p[2])};
const WDN=['Chủ Nhật','Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy'];
const dayTab=s=>{const w=dateOf(s).getDay();return w===6?'t7':w===0?'cn':'w'};   // khớp 3 tab của ROOMS2
const attPin=()=>ADM||STF;
const AT={date:isoD(new Date()),s:new Date().getHours()<12?'S':'C',rows:[],ld:'',open:{},cur:{},dirty:false,err:'',who:LS('vltl_att_who','')||''};
const sesName=s=>s==='S'?'Sáng':'Chiều';

/* --- Đăng nhập: một ô mật khẩu, máy chủ tự xác định Quản trị viên / Nhân viên khoa --- */
async function attLogin(){
 const p=await ask({title:'Điểm danh',msg:'Nhập mật khẩu Quản trị viên hoặc Nhân viên khoa.',input:'password',ok:'Đăng nhập'});
 if(!p)return false;
 if(!OK){toast('Chưa cấu hình kết nối Google Drive (API)',1);return false}
 try{const r=await api({action:'authRole'},{pin:p});
  if(r&&r.ok){
   if(r.role==='admin'){ADM=r.tok||p;try{sessionStorage.setItem('vltl_adm',ADM)}catch(e){}if(r.weak)toast('⚠ Bảo mật: mật khẩu quản trị đang là mặc định. Hãy đặt ADMIN_PIN trong Script properties.',1);buildMenu();audit('Đăng nhập quản trị (từ trang Điểm danh)')}
   else{STF=r.tok||p;try{sessionStorage.setItem('vltl_stf',STF)}catch(e){}audit('Đăng nhập Nhân viên khoa','Nhân viên khoa')}
   toast('Đã đăng nhập');return true}
  if(r&&r.error==='action')toast('Máy chủ chưa cập nhật Apps Script (thiếu action authRole)',1);
  else{audit('Đăng nhập Điểm danh thất bại','Không xác định');toast('Sai mật khẩu',1)}
 }catch(e){toast('Không kết nối được máy chủ',1)}
 return false}
function attPinBad(){return false}   // api() đã xử lý hết phiên (sessionExpired)

/* --- Danh sách học viên theo buổi (ROOMS2[tab của ngày]) --- */
const caOf=note=>{const n=nz(note||''),m=/(^| )sang( |$)/.test(n),c=/(^| )chieu( |$)/.test(n);return m&&!c?'sáng':c&&!m?'chiều':''};
function attRoster(date,ses){
 const Rm=(ROOMS2&&ROOMS2[dayTab(date)])||{},seen={},L=[];
 RAI.forEach(([id,name])=>(Rm[id]||[]).forEach(p=>{
  const x=sbyk(p.k);if(!x||seen[p.k])return;
  const ca=caOf(p.note);if((ses==='S'&&ca==='chiều')||(ses==='C'&&ca==='sáng'))return;   // ghi chú ca "chiều" → không hiện ở buổi sáng và ngược lại
  seen[p.k]=1;L.push({k:p.k,x,room:id,rname:name,note:p.note||''})}));
 return L}
/* Nghỉ phép đã duyệt: META[skey].leaves ('dd/mm/yyyy' hoặc {d,...}); bỏ qua mục có cờ từ chối/chờ duyệt */
const attLeave=(x,s)=>((META[skey(x)]||{}).leaves||[]).some(l=>{
 if(l&&typeof l==='object'&&(l.ok===false||l.approved===false||/tu choi|cho duyet|pending|reject/.test(nz(l.status||''))))return false;
 const D=parseDMY(typeof l==='string'?l:l&&l.d);return !!D&&isoD(D)===s});

/* --- Tải / dựng dữ liệu --- */
async function attLoad(force){
 if(!force&&AT.ld===AT.date)return true;
 const mo=AT.date.slice(0,7);AT.err='';
 if(!OK){AT.err='Chưa cấu hình kết nối Google Drive (API).';AT.rows=[];AT.ld=AT.date;return false}
 try{const r=await api({action:'loadAttend'},{pin:attPin(),from:mo+'-01',to:mo+'-31'});
  if(r&&r.error){if(r.error==='pin')return attPinBad();AT.err=r.error==='action'?'Máy chủ chưa cập nhật Apps Script (thiếu action loadAttend).':'Lỗi tải điểm danh: '+r.error;AT.rows=[];AT.ld=AT.date;return false}
  AT.url=r.url||AT.url||'';AT.rows=(r.rows||[]).map(a=>({d:a[0],s:a[1],room:a[2],k:a[3],n:a[4],st:a[5],note:a[6],by:a[7],at:a[8]}));AT.ld=AT.date;return true}
 catch(e){AT.err='Không kết nối được máy chủ: '+e.message;AT.rows=[];AT.ld=AT.date;return false}}
function attBuild(){
 const idx={};AT.rows.forEach(r=>{if(r.d===AT.date&&r.s===AT.s)idx[r.k]=r});AT.cur={};
 attRoster(AT.date,AT.s).forEach(e=>{const r=idx[e.k];
  if(r)AT.cur[e.k]={s:r.st,note:r.note||''};
  else if(attLeave(e.x,AT.date))AT.cur[e.k]={s:'E',note:'Có đơn xin nghỉ phép',sug:true}})}   // gợi ý, lưu khi bấm Lưu
function attStat(){const m={};AT.rows.forEach(r=>{const o=m[r.k]||(m[r.k]={P:0,L:0,E:0,U:0});if(o[r.st]!=null)o[r.st]++});return m}
/* Chuyên cần = (Có mặt + Trễ) / (Có mặt + Trễ + Vắng không phép); vắng có phép không tính vào mẫu số */
const pct=o=>{if(!o)return null;const d=o.P+o.L+o.U;return d?Math.round((o.P+o.L)/d*100):null};
const rtCol=p=>p>=90?'#15803d':p>=80?'#b45309':'#d92550';

/* --- Giao diện --- */
function attBar(){const b=$('#att-bar');if(!b)return;const d=dateOf(AT.date);
 b.innerHTML=`<div class="card no-print"><div class="card-body d-flex flex-wrap align-items-center" style="gap:8px">
 <button class="btn btn-soft" id="att-prev" aria-label="Ngày trước"><i class="fas fa-chevron-left"></i></button>
 <input type="date" class="form-control" style="width:auto" id="att-date" value="${AT.date}" aria-label="Ngày điểm danh">
 <button class="btn btn-soft" id="att-next" aria-label="Ngày sau"><i class="fas fa-chevron-right"></i></button>
 <button class="btn btn-soft" id="att-today">Hôm nay</button>
 <div class="btn-group" role="group" aria-label="Buổi">${[['S','Sáng'],['C','Chiều']].map(([k,l])=>`<button type="button" class="btn ${AT.s===k?'btn-primary':'btn-soft'}" data-ss="${k}" aria-pressed="${AT.s===k}">${l}</button>`).join('')}</div>
 <span class="text-muted">${WDN[d.getDay()]} ${dmyS(AT.date)} · phân phòng: ${TABS[dayTab(AT.date)]}</span>
 <input class="form-control ml-auto" style="max-width:200px" id="att-who" placeholder="Người điểm danh" value="${esc(AT.who)}" aria-label="Người điểm danh">
 ${AT.url?`<a class="btn btn-soft" target="_blank" rel="noopener" href="${esc(AT.url)}" title="Mở Google Sheet điểm danh" aria-label="Mở Google Sheet điểm danh"><i class="fas fa-table"></i></a>`:''}
 <button class="btn btn-soft" id="att-reload" aria-label="Tải lại dữ liệu"><i class="fas fa-sync"></i></button>
 <button class="btn btn-primary" id="att-aiopen"><i class="fas fa-robot"></i> Trợ lý AI</button></div></div>`}
function attDirty(b){AT.dirty=!!b;const d=$('#att-dirty');if(d){d.textContent=AT.dirty?'● Có thay đổi chưa lưu':'Đã đồng bộ';d.style.color=AT.dirty?'#d92550':''}
 window.onbeforeunload=AT.dirty?(e=>{e.preventDefault();e.returnValue=''}):null}
function attDraw(){
 const sum=$('#att-sum'),g=$('#att-grid');if(!g)return;
 const L=attRoster(AT.date,AT.s),st=attStat(),mo=AT.date.slice(5,7)+'/'+AT.date.slice(0,4),cnt={P:0,L:0,E:0,U:0,N:0};
 L.forEach(e=>{const c=AT.cur[e.k];c&&c.s?cnt[c.s]++:cnt.N++});
 let mp=0,md=0;L.forEach(e=>{const o=st[e.k];if(o){mp+=o.P+o.L;md+=o.P+o.L+o.U}});
 const W=(ic,c,n,l)=>`<div class="col-6 col-md-4 col-xl-2"><div class="card widget"><div class="wi ${c}"><i class="fas ${ic}"></i></div><div><div class="wn">${n}</div><div class="wl">${l}</div></div></div></div>`;
 sum.innerHTML=`<div class="row">${W('fa-check','s-ok',cnt.P,'Có mặt')}${W('fa-clock','s-wa',cnt.L,'Trễ')}${W('fa-envelope-open','s-in',cnt.E,'Vắng có phép')}${W('fa-user-times','s-no',cnt.U,'Vắng không phép')}${W('fa-hourglass-half','s-pr',cnt.N,'Chưa điểm danh')}${W('fa-percentage','s-ok',md?Math.round(mp/md*100)+'%':'—','Chuyên cần tháng '+mo)}</div>
 <div class="card no-print"><div class="card-body d-flex flex-wrap align-items-center" style="gap:8px"><b>Cả buổi:</b>${AK.map(s=>`<button type="button" class="ab sm ${s}" data-bulk="${s}" data-scope="all"><i class="fas ${AST[s].ic}"></i>${AST[s].f} tất cả</button>`).join('')}<button type="button" class="ab sm" data-bulk="" data-scope="all">Xóa chọn</button><button type="button" class="ab sm" data-rt-all="1"><i class="fas fa-expand-alt"></i> Mở / thu gọn tất cả</button><label class="mb-0 ml-auto"><input type="checkbox" id="att-ow"> Ghi đè cả người đã chọn</label></div></div>`;
 const row=e=>{const c=AT.cur[e.k]||{},p=pct(st[e.k]),o=st[e.k]||{P:0,L:0,E:0,U:0},
  rate=p==null?'<span class="rt text-muted">—</span>':`<span class="rt" style="background:${rtCol(p)}22;color:${rtCol(p)}" title="Tháng ${mo}: Có mặt ${o.P} · Trễ ${o.L} · Có phép ${o.E} · Không phép ${o.U}">Chuyên cần ${p}%</span>`;
  return `<div class="arow"><div class="nm"><b>${esc(role(e.x)+' '+e.x.n)}</b>${e.note?` <small class="text-muted">${esc(e.note)}</small>`:''}${c.sug?' <span class="sugt">gợi ý: có đơn xin nghỉ phép</span>':''}<div>${rate}</div></div>
  <div class="bt">${AK.map(s=>`<button type="button" class="ab ${s} ${c.s===s?'on':''}" data-st="${s}" data-k="${esc(e.k)}" aria-pressed="${c.s===s}" aria-label="${AST[s].f} – ${esc(e.x.n)}"><i class="fas ${AST[s].ic}"></i>${AST[s].l}</button>`).join('')}</div>
  ${c.s&&c.s!=='P'?`<input class="form-control form-control-sm" style="max-width:200px" data-note="${esc(e.k)}" placeholder="Ghi chú / lý do" value="${esc(c.note||'')}" aria-label="Ghi chú">`:''}</div>`};
 const cards=RAI.map(([id,name])=>{const es=L.filter(e=>e.room===id);if(!es.length)return'';const op=!!AT.open[id],rc={P:0,L:0,E:0,U:0,N:0};es.forEach(e=>{const c=AT.cur[e.k];c&&c.s?rc[c.s]++:rc.N++});
  return `<div class="card"><button type="button" class="card-header att-rh" data-rt="${esc(id)}" aria-expanded="${op}" aria-controls="att-r-${esc(id)}"><span>${esc(name)} <span class="badge badge-pill bg-ok">${es.length}</span></span><span class="d-flex align-items-center" style="gap:10px"><span class="text-muted" style="font-size:12px;font-weight:400;text-transform:none">CM ${rc.P} · Trễ ${rc.L} · Phép ${rc.E} · KP ${rc.U} · Chưa ${rc.N}</span><i class="fas ${op?'fa-chevron-up':'fa-chevron-down'} att-chev"></i></span></button><div class="card-body pt-2" id="att-r-${esc(id)}" ${op?'':'hidden'}><div class="d-flex flex-wrap align-items-center no-print" style="gap:6px"><small class="text-muted">Cả phòng:</small>${AK.map(s=>`<button type="button" class="ab sm ${s}" data-bulk="${s}" data-scope="${esc(id)}">${AST[s].l}</button>`).join('')}<button type="button" class="ab sm" data-bulk="" data-scope="${esc(id)}">Xóa</button></div>${es.map(row).join('')}</div></div>`}).join('');
 g.innerHTML=(AT.err?`<div class="alert alert-warning">${esc(AT.err)}</div>`:'')+(cards||`<div class="alert alert-primary">Chưa có học viên được phân phòng cho ${WDN[dateOf(AT.date).getDay()]} (tab “${TABS[dayTab(AT.date)]}”) ở buổi ${sesName(AT.s)}. Vào <a href="#/phanphong">Danh sách phân phòng</a>, chọn đúng tab rồi kéo học viên vào phòng.</div>`)}

/* --- Thao tác --- */
function attToggle(id){AT.open[id]=!AT.open[id];const op=AT.open[id],b=$$('[data-rt]').find(x=>x.dataset.rt===id),body=document.getElementById('att-r-'+id);if(!b||!body)return;
 body.hidden=!op;b.setAttribute('aria-expanded',String(op));const c=b.querySelector('.att-chev');if(c)c.className='fas att-chev '+(op?'fa-chevron-up':'fa-chevron-down')}
function attToggleAll(){const ids=[...new Set(attRoster(AT.date,AT.s).map(e=>e.room))],anyClosed=ids.some(id=>!AT.open[id]);ids.forEach(id=>AT.open[id]=anyClosed);attDraw()}
function setSt(k,s){
 const c=AT.cur[k]||{};AT.cur[k]=c.s===s?{s:'',note:'',touched:true}:{s,note:s==='P'?'':(c.note||''),touched:true};
 attDirty(true);const y=scrollY;attDraw();scrollTo(0,y);
 const b=$$('[data-st]').find(x=>x.dataset.k===k&&x.dataset.st===s);if(b)b.focus({preventScroll:true})}
function bulk(scope,st){
 const L=attRoster(AT.date,AT.s).filter(e=>scope==='all'||e.room===scope),ow=($('#att-ow')||{}).checked,snap=JSON.stringify(AT.cur);let n=0;
 L.forEach(e=>{const c=AT.cur[e.k];
  if(st===''){if(c&&c.s){AT.cur[e.k]={s:'',note:'',touched:true};n++}return}
  if(!c||!c.s||ow){AT.cur[e.k]={s:st,note:st==='P'?'':(c&&c.note)||'',touched:true};n++}});
 if(!n)return toast(st===''?'Không có học viên nào đã được chọn.':'Tất cả đã được chọn; tích “Ghi đè” nếu muốn thay đổi.',1);
 attDirty(true);attDraw();
 audit('Điểm danh hàng loạt ('+(scope==='all'?'cả buổi':'phòng '+scope)+', '+dmyS(AT.date)+' '+sesName(AT.s)+'): '+(st?AST[st].f:'xóa chọn')+' – '+n+' học viên (chưa lưu)');
 toast('Đã cập nhật '+n+' học viên (chưa lưu)',0,()=>{AT.cur=JSON.parse(snap);attDirty(true);attDraw()})}
async function attGo(date,s,force){
 const nd=date||AT.date,ns=s||AT.s;
 if(AT.dirty&&(nd!==AT.date||ns!==AT.s||force)){
  if(!await ask({title:'Thay đổi chưa lưu',msg:'Buổi hiện tại có thay đổi chưa lưu. Bỏ thay đổi và tiếp tục?',ok:'Bỏ thay đổi'})){attBar();return}}
 AT.date=nd;AT.s=ns;
 if(force||nd!==AT.ld){$('#att-grid').innerHTML=skeleton();await attLoad(true)}
 attBuild();attBar();attDirty(false);attDraw()}
const shiftDay=n=>{const d=dateOf(AT.date);d.setDate(d.getDate()+n);return isoD(d)};
async function attDiscard(){if(!AT.dirty)return;if(!await ask({title:'Hủy thay đổi',msg:'Khôi phục lưới điểm danh về dữ liệu đã lưu?',ok:'Hủy thay đổi'}))return;attBuild();attDirty(false);attDraw()}
async function attSave(){
 const L=attRoster(AT.date,AT.s),recs=[];
 L.forEach(e=>{const c=AT.cur[e.k];if(c&&(c.touched||c.sug))recs.push({room:e.room,k:e.k,n:e.x.n,s:c.s||'',note:(c.s&&c.s!=='P'?c.note:'')||''})});
 if(!recs.length)return toast('Chưa có thay đổi nào để lưu',1);
 if(!OK)return toast('Chưa cấu hình kết nối Google Drive (API)',1);
 const btn=$('#att-save');btn.disabled=true;
 try{
  const r=await api({action:'saveAttend'},{pin:attPin(),date:AT.date,session:AT.s,records:recs,who:AT.who});
  if(r.error){if(r.error==='pin')return attPinBad();throw new Error(r.error==='action'?'Máy chủ chưa cập nhật Apps Script (thiếu action saveAttend)':r.error)}
  const ks={};recs.forEach(x=>ks[x.k]=1);
  AT.rows=AT.rows.filter(x=>!(x.d===AT.date&&x.s===AT.s&&ks[x.k]));
  const by=ADM?'Quản trị viên':'Nhân viên khoa',at=new Date().toLocaleString('vi-VN');
  recs.forEach(x=>{if(x.s)AT.rows.push({d:AT.date,s:AT.s,room:x.room,k:x.k,n:x.n,st:x.s,note:x.note,by,at})});
  L.forEach(e=>{const c=AT.cur[e.k];if(c){c.touched=false;c.sug=false}});
  const cn={P:0,L:0,E:0,U:0};recs.forEach(x=>{if(cn[x.s]!=null)cn[x.s]++});
  audit('Lưu điểm danh '+dmyS(AT.date)+' '+sesName(AT.s)+': '+recs.length+' bản ghi (CM '+cn.P+', Trễ '+cn.L+', Phép '+cn.E+', KP '+cn.U+')'+(AT.who?' – người ghi: '+AT.who:''));
  toast('Đã lưu điểm danh vào Google Sheet VLTL_DiemDanh (thư mục DAO TAO SINH VIEN)');attDirty(false);attDraw()}
 catch(e){toast('Chưa lưu được: '+e.message,1)}
 finally{btn.disabled=false}}

/* --- Trợ lý AI: tên học viên ẩn danh trước khi gửi (chỉ gửi mã H#, vai trò, phòng, ca) --- */
function attNames(x){const t=x.n.trim().split(/\s+/),v=[x.n];if(t.length>=3)v.push(t.slice(-2).join(' '));
 const one=t[t.length-1],f=fold(one).toLowerCase();if(one.length>=2&&f!=='sang'&&f!=='chieu')v.push(one);return v}   // tên đơn “Sáng/Chiều” trùng từ khóa buổi → dùng họ tên đầy đủ
function maskAtt(text,L){
 const orig=text.normalize('NFC'),f=fold(orig).toLowerCase(),g={};
 students.forEach(x=>{const i=L.findIndex(e=>e.k===skey(x)),id=i>=0?'H'+(i+1):'K'+(students.indexOf(x)+1);   // K# = học viên không thuộc buổi này
  attNames(x).forEach(n=>{const q=fold(n).toLowerCase().trim();if(q.length>=2)(g[q]=g[q]||[]).push(id)})});
 const hits=[];
 Object.keys(g).sort((a,b)=>b.length-a.length).forEach(n=>{
  const re=new RegExp('(^|[^a-z0-9])('+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+')+')(?![a-z0-9])','g');let m;
  while((m=re.exec(f))){const a=m.index+m[1].length,b=a+m[2].length;if(!hits.some(h=>a<h.b&&b>h.a))hits.push({a,b,t:'học viên '+[...new Set(g[n])].join(' hoặc ')})}});
 hits.sort((x,y)=>y.a-x.a);let out=orig;hits.forEach(h=>{out=out.slice(0,h.a)+h.t+out.slice(h.b)});return out}
async function attAI(){
 const o=$('#att-aio'),raw=($('#att-aiq').value||'').trim();if(!raw)return;
 const f=fold(maskAtt(raw,[])).toLowerCase(),ms=/(^|[^a-z])sang([^a-z]|$)/.test(f),mc=/(^|[^a-z])chieu([^a-z]|$)/.test(f);
 if(ms!==mc){const want=ms?'S':'C';if(want!==AT.s){
  if(AT.dirty){o.innerHTML='<p class="text-danger">Yêu cầu nhắc buổi '+sesName(want)+' nhưng buổi hiện tại có thay đổi chưa lưu. Hãy lưu hoặc hủy thay đổi rồi thử lại.</p>';return}
  AT.s=want;attBuild();attBar();attDirty(false);attDraw()}}
 const L=attRoster(AT.date,AT.s);
 if(!L.length){o.innerHTML='<p class="text-muted">Chưa có học viên trong buổi này.</p>';return}
 o.innerHTML='<span class="text-muted">Đang hỏi trợ lý AI…</span>';
 try{
  const rs=RAI.filter(([id])=>L.some(e=>e.room===id));
  const r=await api({action:'aiAttend'},{pin:attPin(),text:maskAtt(raw,L),session:AT.s,date:dmyS(AT.date),rooms:rs.map(([id,name])=>({id,name})),students:L.map((e,i)=>({id:'H'+(i+1),role:role(e.x),room:e.room,ca:caOf(e.note)}))});
  if(r.error){if(r.error==='pin')return attPinBad();throw new Error(r.error==='action'?'Máy chủ chưa cập nhật Apps Script (thiếu action aiAttend)':r.error)}
  audit('Dùng trợ lý AI điểm danh ('+dmyS(AT.date)+' '+sesName(AT.s)+')');
  const prop=JSON.parse(JSON.stringify(AT.cur)),lines=[];let nFill=0;
  if(r.fill)L.forEach(e=>{if(r.fill.rooms.indexOf('all')>=0||r.fill.rooms.indexOf(e.room)>=0){const c=prop[e.k];if(!c||!c.s){prop[e.k]={s:r.fill.status,note:'',touched:true};nFill++}}});   // chỉ điền người chưa chọn
  (r.changes||[]).forEach(c=>{const e=L[+String(c.id).slice(1)-1];if(!e)return;const lv=attLeave(e.x,AT.date);
   let s=c.status;if(s==='A')s=lv?'E':'U';   // “vắng” không nói rõ: có nghỉ phép đã duyệt → Có phép, ngược lại → Không phép
   const note=s==='P'?'':(c.note||(s==='E'&&lv?'Có đơn xin nghỉ phép':''));prop[e.k]={s,note,touched:true};lines.push({e,s,note})});
  const nm=Object.fromEntries(RAI),rooms=r.fill?(r.fill.rooms.indexOf('all')>=0?'tất cả phòng':r.fill.rooms.map(x=>nm[x]).join(', ')):'';
  if(!lines.length&&!nFill){o.innerHTML=`<p class="text-muted">Không có thay đổi nào được đề xuất.</p><p class="text-muted">${esc(r.note||'')}</p>`;return}
  AT.prop=prop;
  o.innerHTML=`<div class="alert alert-info mb-2">${WDN[dateOf(AT.date).getDay()]} ${dmyS(AT.date)} · buổi ${sesName(AT.s)}</div>`+
   (nFill?`<p>Điền <b>${AST[r.fill.status].f}</b> cho <b>${nFill}</b> học viên chưa chọn (${esc(rooms)}).</p>`:'')+
   (lines.length?`<div class="ov"><table class="tbl"><tr><th>Học viên</th><th>Phòng</th><th>Trạng thái</th></tr>${lines.map(l=>`<tr><td>${esc(role(l.e.x)+' '+l.e.x.n)}</td><td>${esc(l.e.rname)}</td><td><b>${AST[l.s].f}</b>${l.note?' · '+esc(l.note):''}</td></tr>`).join('')}</table></div>`:'')+
   `<button class="btn btn-primary mt-2" id="att-apply">Áp dụng vào lưới</button><p class="text-muted mt-2">${esc(r.note||'')}</p>`;
  $('#att-apply').onclick=()=>{const snap=JSON.stringify(AT.cur);AT.cur=AT.prop;attDirty(true);attDraw();
   audit('Áp dụng điểm danh do trợ lý AI đề xuất ('+dmyS(AT.date)+' '+sesName(AT.s)+'): '+lines.length+' thay đổi, điền '+nFill+' (chưa lưu)');
   o.innerHTML='';toast('Đã điền vào lưới. Kiểm tra rồi bấm “Lưu điểm danh”.',0,()=>{AT.cur=JSON.parse(snap);attDirty(true);attDraw()})}}
 catch(e){o.innerHTML=`<p class="text-danger">${esc(e.message)}</p>`}}

/* --- Trang #/diemdanh --- */
R.attend=async()=>{
 if(!attPin())return showLogin();
 head('fa-user-check','Điểm danh','Theo ngày, buổi và phòng · '+(ADM?'Quản trị viên':'Nhân viên khoa'));
 view.innerHTML=crumb()+
 `<div id="att-root"><div id="att-bar"></div>
 <div class="card no-print" id="att-aip" hidden><div class="card-header">Trợ lý AI – điểm danh hàng loạt <span class="badge badge-pill bg-ok">Gemini</span></div><div class="card-body"><p class="text-muted">Tên học viên được ẩn danh trước khi gửi AI (chỉ gửi mã H1, H2…, vai trò, phòng). Ví dụ: “Phòng 208 sáng vắng KTV Hùng, BS Châu”; “Cả phòng 207A có mặt, Mỹ Tú trễ”; “Phòng 6.216 chiều vắng có phép Thư”. AI chỉ đề xuất: bạn xem, bấm Áp dụng rồi bấm Lưu điểm danh.</p><textarea id="att-aiq" rows="2" class="form-control mb-2" placeholder="Nhập yêu cầu…"></textarea><button class="btn btn-primary" id="att-aib">Hỏi trợ lý</button><div id="att-aio" class="mt-3"></div></div></div>
 <div id="att-sum"></div><div id="att-grid">${skeleton()}</div>
 <div class="card att-sticky no-print"><div class="card-body d-flex align-items-center" style="gap:10px"><span id="att-dirty" class="text-muted flex-fill"></span><button class="btn btn-soft" id="att-disc">Hủy thay đổi</button><button class="btn btn-primary" id="att-save"><i class="fas fa-save"></i> Lưu điểm danh</button></div></div></div>`;
 const out=$('#att-out');if(out)out.onclick=()=>{audit('Nhân viên khoa thoát','Nhân viên khoa');STF='';try{sessionStorage.removeItem('vltl_stf')}catch(e){}toast('Đã thoát');location.hash='#/'};
 const root=$('#att-root');
 root.addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;
  if(t.dataset.rt!==undefined)return attToggle(t.dataset.rt);
  if(t.dataset.rtAll!==undefined)return attToggleAll();
  if(t.dataset.st)return setSt(t.dataset.k,t.dataset.st);
  if(t.dataset.bulk!==undefined&&t.dataset.scope)return bulk(t.dataset.scope,t.dataset.bulk);
  if(t.dataset.ss)return attGo(null,t.dataset.ss);
  switch(t.id){
   case'att-prev':return attGo(shiftDay(-1));case'att-next':return attGo(shiftDay(1));case'att-today':return attGo(isoD(new Date()));
   case'att-reload':return attGo(null,null,true);case'att-save':return attSave();case'att-disc':return attDiscard();
   case'att-aiopen':{const p=$('#att-aip');p.hidden=!p.hidden;if(!p.hidden)$('#att-aiq').focus();return}
   case'att-aib':return attAI()}});
 root.addEventListener('change',e=>{if(e.target.id==='att-date'&&e.target.value)attGo(e.target.value)});
 root.addEventListener('input',e=>{const t=e.target;
  if(t.id==='att-who'){AT.who=t.value.slice(0,60);SV('vltl_att_who',AT.who);return}
  if(t.hasAttribute&&t.hasAttribute('data-note')){const c=AT.cur[t.dataset.note];if(c){c.note=t.value;c.touched=true;attDirty(true)}}});
 attBar();attDirty(false);
 await attLoad(true);attBuild();attBar();attDraw()};
/* ===================== HẾT ĐIỂM DANH ===================== */

/* ===================== XIN NGHỈ PHÉP (theo mẫu "SV DON XIN NGHI PHEP.docx") ===================== */
/* Học viên vào Nội quy → ô "Đơn xin nghỉ phép" → "Tạo đơn xin nghỉ phép" (#/nghiphep) */
const lvFmt=d=>pad2(d.getDate())+'/'+pad2(d.getMonth()+1)+'/'+d.getFullYear(),
 lvIso=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v||'');return m?new Date(+m[1],+m[2]-1,+m[3]):null},
 lvToday=()=>{const d=new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())};

/* Danh sách ngày nghỉ (dd/mm/yyyy), tối đa 14 ngày liên tiếp */
function leaveDays(a,b){const s=lvIso(a),e=lvIso(b||a);if(!s||!e||e<s)return null;
 const o=[];for(const d=new Date(s);d<=e&&o.length<15;d.setDate(d.getDate()+1))o.push(lvFmt(d));return o.length>14?null:o}

const LV_ROLES=[['bác sĩ','Bác sĩ'],['kỹ thuật viên','Cử nhân PHCN'],['y sĩ','Y sĩ']];

/* Nội dung đơn: giữ đúng bố cục mẫu của Phòng ĐT-NCKH-CĐT */
function leaveBody(f){const st=f.st||{},now=new Date(),dy=f.days,
 yr=(String(f.d).match(/(19|20)\d{2}/)||[''])[0]||f.d,
 when=dy.length===1?'ngày '+dy[0]:'từ ngày '+dy[0]+' đến ngày '+dy[dy.length-1]+' ('+dy.length+' ngày)',
 prac=(st.from||st.to)?'từ ngày '+(st.from||'………………')+' đến ngày '+(st.to||'………………'):'từ ngày ………………… đến ngày …………………',
 why=String(f.reason||'').trim().replace(/[.\s]+$/,''),
 roles=LV_ROLES.map(r=>r[1]===f.t?`<b style="border:1px solid #000;padding:0 5px">${r[0]}</b>`:r[0]).join(', '),
 back=f.back?esc(f.back):'……………………',mk=f.makeup?esc(f.makeup):'……………………';
 return `<p style="text-align:center;margin:0"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b></p><p style="text-align:center;margin:0"><b>Độc lập – Tự do – Hạnh phúc</b></p><h2 style="text-align:center;margin:14px 0">ĐƠN XIN NGHỈ PHÉP</h2>
<p><b>Kính gửi:</b> - Phòng ĐT-NCKH-CĐT<br>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;- Khoa: Vật lý trị liệu – Phục hồi chức năng</p>
<p>Tôi tên là: <b>${esc(f.n)}</b> &nbsp;&nbsp; Sinh năm: <b>${esc(yr)}</b></p>
<p>Đối tượng: ${roles}</p>
<p>Hiện đang thực hành tại Khoa: <b>VLTL – PHCN</b> &nbsp;&nbsp; Phòng: <b>${esc(f.room)}</b></p>
<p>Thời gian thực tập tại khoa ${esc(prac)}</p>
<p>Nay làm đơn này xin phép nghỉ <b>${esc(when)}</b>.</p>
<p>Lý do: ${esc(why)}.</p>
<p style="text-align:justify">Tôi cam kết sẽ trở lại thực hành vào ngày ${back}, thực hành bù vào ngày ${mk} theo sự phân công và sắp xếp của Khoa theo quy định và chấp hành nghiêm chỉnh nội quy bệnh viện.</p>
<p style="text-align:justify">Kính mong lãnh đạo Khoa VLTL – PHCN xem xét, chấp thuận và nhận xét cho tôi thời gian thực hành tại khoa trong thời gian tôi đi thực hành tại khoa.</p>
<p>Kính mong Phòng ĐT-NCKH-CĐT xem xét và chấp thuận.</p>
<p>Tôi xin chân thành cảm ơn!</p>
<table width="100%" style="border-collapse:collapse;margin-top:10px"><tr><td align="center" width="33%" valign="top"><b>Ý kiến Phòng ĐT-NCKH-CĐT</b></td><td align="center" width="33%" valign="top"><b>Ý kiến Lãnh đạo khoa</b></td><td align="center" width="34%" valign="top">TP.HCM, ngày ${pad2(now.getDate())} tháng ${pad2(now.getMonth()+1)} năm ${now.getFullYear()}<br><b>Người làm đơn</b><br><br><br><br>${esc(f.n)}</td></tr></table>`}

const leaveDoc=f=>`<html><head><meta charset="utf-8"><title>Đơn xin nghỉ phép</title><style>body{font-family:'Times New Roman';font-size:13pt;line-height:1.5}p{margin:6pt 0}</style></head><body>${leaveBody(f)}</body></html>`;

function findStuLeave(n,d){const a=stuMatch(n,d);if(a)return a;
 const L=students.filter(s=>nz(s.n)===nz(n));return L.length===1?L[0]:null}

/* Ghi cục bộ META[skey].leaves = [{d}] (máy chủ là nguồn chính, pull() sẽ ghi đè). Lý do KHÔNG lưu vào META (chỉ nằm trong file đơn trên Drive). */
function addLeaveLocal(f){const e=META[f.key]=META[f.key]||{},L=e.leaves=e.leaves||[];
 f.days.forEach(d=>{if(!L.some(l=>(typeof l==='string'?l:l.d)===d))L.push({d})})}

R.leave=keep=>{keep=keep||{};head('fa-file-signature','Xin nghỉ phép','Tạo đơn xin nghỉ phép theo mẫu của Khoa');
 const OBJ=SUBJ.slice(0,3);
 view.innerHTML=crumb()+`<div class="card" style="max-width:600px;margin:0 auto"><div class="card-header">Đơn xin nghỉ phép</div><div class="card-body">
 <label for="ln">Họ và tên</label><input class="form-control mb-3" id="ln" maxlength="80" placeholder="Nguyễn Văn A" value="${esc(keep.n||'')}">
 <label for="ld">Ngày sinh</label><input class="form-control mb-3" id="ld" maxlength="10" placeholder="dd/mm/yyyy" value="${esc(keep.d||'')}">
 <label for="lo">Đối tượng</label><select class="form-control mb-3" id="lo"><option value="">— Chọn đối tượng —</option>${OBJ.map(o=>`<option ${keep.t===o?'selected':''}>${esc(o)}</option>`).join('')}</select>
 <label for="lr">Phòng đang thực hành</label><select class="form-control mb-3" id="lr"><option value="">— Chọn phòng —</option>${RAI.map(r=>`<option ${keep.room===r[1]?'selected':''}>${r[1]}</option>`).join('')}<option ${keep.room==='Khác'?'selected':''}>Khác</option></select>
 <div class="row"><div class="col-sm-6"><label for="lf">Ngày xin nghỉ</label><input type="date" class="form-control mb-3" id="lf" value="${esc(keep.from||lvToday())}"></div>
 <div class="col-sm-6"><label for="lt">Đến ngày <small class="text-muted">(nếu nghỉ nhiều ngày)</small></label><input type="date" class="form-control mb-3" id="lt" value="${esc(keep.to||'')}"></div></div>
 <label for="ly">Lý do</label><textarea class="form-control mb-3" id="ly" rows="3" maxlength="300" placeholder="Ví dụ: sốt, đau họng, có giấy hẹn khám…">${esc(keep.reason||'')}</textarea>
 <div class="row"><div class="col-sm-6"><label for="lb">Ngày trở lại thực hành <small class="text-muted">(không bắt buộc)</small></label><input class="form-control mb-3" id="lb" maxlength="30" placeholder="dd/mm/yyyy" value="${esc(keep.back||'')}"></div>
 <div class="col-sm-6"><label for="lm">Ngày thực hành bù <small class="text-muted">(không bắt buộc)</small></label><input class="form-control mb-3" id="lm" maxlength="60" placeholder="dd/mm/yyyy" value="${esc(keep.makeup||'')}"></div></div>
 <button class="btn btn-primary btn-block" id="lgo">Tạo đơn</button></div></div>`;
 /* Tự chọn Đối tượng khi họ tên + ngày sinh khớp danh sách học viên */
 const auto=()=>{const st=findStuLeave($('#ln').value.trim(),$('#ld').value.trim());if(st&&!$('#lo').value){const o=nobj(st.t);if(OBJ.indexOf(o)>=0)$('#lo').value=o}};
 $('#ld').onchange=auto;$('#ln').onchange=auto;
 $('#lgo').onclick=()=>{const n=$('#ln').value.trim().replace(/\s+/g,' '),d=$('#ld').value.trim(),t=$('#lo').value,room=$('#lr').value,from=$('#lf').value,to=$('#lt').value,reason=$('#ly').value.trim(),back=$('#lb').value.trim(),makeup=$('#lm').value.trim();
  if(!n||!d||!t||!room||!from||!reason)return toast('Vui lòng nhập đủ họ tên, ngày sinh, đối tượng, phòng, ngày nghỉ và lý do.',1);
  const days=leaveDays(from,to);if(!days)return toast('Khoảng ngày nghỉ không hợp lệ (tối đa 14 ngày, “đến ngày” phải sau “ngày nghỉ”).',1);
  const st=findStuLeave(n,d);
  leavePreview({n,d,t,room,from,to,reason,back,makeup,days,st,key:st?skey(st):n+'|'+d})}};

function leavePreview(f){head('fa-file-signature','Xin nghỉ phép','Xem lại đơn trước khi gửi');
 view.innerHTML=crumb()+`<div class="card" style="max-width:760px;margin:0 auto"><div class="card-header">Xem lại đơn trước khi gửi</div><div class="card-body">
 <div class="mb-3" style="background:#fff;color:#000;padding:24px 28px;border:1px solid var(--bd);border-radius:8px;font-family:'Times New Roman',serif;font-size:15px;line-height:1.7;overflow-x:auto">${leaveBody(f)}</div>
 ${f.st?'':'<div class="alert alert-warning">Không tìm thấy bạn trong danh sách học viên (đối chiếu theo họ tên + ngày sinh). Đơn vẫn được lưu vào Drive nhưng ngày nghỉ có thể chưa hiện trong bảng của Quản trị viên.</div>'}
 <div class="d-flex flex-wrap" style="gap:8px"><button class="btn btn-primary" id="lsend"><i class="fas fa-cloud-upload-alt"></i> Gửi đơn &amp; lưu vào Drive</button><button class="btn btn-soft" id="ldl"><i class="fas fa-download"></i> Tải file (.doc)</button><button class="btn btn-soft ml-auto" id="led">← Sửa lại</button></div>
 <p id="lst" class="text-muted mt-3 mb-0"></p></div></div>`;
 $('#led').onclick=()=>R.leave(f);
 $('#ldl').onclick=()=>{audit('Tải file đơn xin nghỉ phép ('+f.days.join(', ')+')',f.n);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([leaveDoc(f)],{type:'application/msword'}));
  a.download='Don_xin_nghi_'+fold(f.n).replace(/\W+/g,'_')+'_'+f.days[0].replace(/\//g,'-')+'.doc';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)};
 $('#lsend').onclick=async()=>{const b=$('#lsend');b.disabled=true;addLeaveLocal(f);
  audit('Gửi đơn xin nghỉ phép ('+f.days.join(', ')+') – phòng '+f.room,f.n);
  const pay={r:{key:f.key,n:f.n,d:f.d,t:f.t,room:f.room,days:f.days,reason:f.reason,at:new Date().toLocaleString('vi-VN')},html:leaveDoc(f)};
  try{if(!OK)throw new Error('Chưa cấu hình kết nối Drive');const x=await api({action:'leave'},pay);if(x.error)throw new Error(x.error==='action'?'Máy chủ chưa cập nhật Apps Script (thiếu action leave)':x.error);
   $('#lst').textContent='Đã lưu đơn vào Google Drive và ghi nhận ngày nghỉ.';toast('Đã gửi đơn xin nghỉ phép')}
  catch(e){const p=LS('vltl_pending_leaves',[]);p.push({...pay,at:Date.now()});SV('vltl_pending_leaves',p);bellUpdate();
   $('#lst').textContent='Chưa gửi được lên Drive; đơn đã lưu trên máy và sẽ tự gửi lại khi có kết nối.';toast('Chưa gửi được lên Drive. Đã lưu máy, sẽ thử lại sau.',1)}}}

async function flushLeaves(){const q=LS('vltl_pending_leaves',[]);if(!q.length||!OK)return;const left=[];
 for(const it of q){try{const x=await api({action:'leave'},{r:it.r,html:it.html});if(x.error)left.push(it)}catch(e){left.push(it)}}
 SV('vltl_pending_leaves',left);bellUpdate();
 if(left.length<q.length)toast('Đã đồng bộ '+(q.length-left.length)+' đơn xin nghỉ phép')}
addEventListener('online',flushLeaves);
/* ===================== HẾT XIN NGHỈ PHÉP ===================== */

/* ===================== TRANG CHỦ: BIỂU ĐỒ SỐ HỌC VIÊN THEO NHÓM (SVG thuần, không cần thư viện) ===================== */
document.head.insertAdjacentHTML('beforeend','<style>'+
'.hc-wrap{position:relative;max-width:440px;margin:0 auto}.hc-wrap svg{width:100%;height:auto;display:block;overflow:visible}'+
'.hc-t{fill:currentColor;opacity:.7;font-size:12px}.hc-v{fill:currentColor;font-size:14px;font-weight:700}.hc-grid{stroke:var(--bd);stroke-width:1;stroke-dasharray:3 4}'+
'.hc-b,.hc-sa{cursor:pointer;outline:none}.hc-b,.hc-s{transition:opacity .2s}'+
'.hc-br{transition:filter .2s,transform .2s;transform-box:fill-box;transform-origin:bottom center;animation:hcUp .7s cubic-bezier(.2,.8,.2,1) backwards}'+
'.hc-b:hover .hc-br,.hc-b.on .hc-br,.hc-b:focus .hc-br{transform:scale(1.07,1);filter:brightness(1.08) drop-shadow(0 6px 8px rgba(4,9,20,.28))}'+
'.hc-s{transition:stroke-width .2s,filter .2s,opacity .2s}'+
'.hc-sa:hover .hc-s,.hc-sa.on .hc-s,.hc-sa:focus .hc-s{stroke-width:42;filter:drop-shadow(0 4px 8px rgba(4,9,20,.3))}'+
'.hc-donut{transform-box:fill-box;transform-origin:center;animation:hcSpin .8s cubic-bezier(.2,.8,.2,1) backwards}'+
'.hv .hc-b:not(.on),.hv .hc-sa:not(.on){opacity:.45}'+
'.hc-tip{position:absolute;pointer-events:none;background:#1e2a3a;color:#fff;border-radius:6px;padding:6px 10px;font-size:12px;line-height:1.4;opacity:0;transition:opacity .15s;white-space:nowrap;z-index:3;box-shadow:0 .5rem 1rem rgba(4,9,20,.25)}.hc-tip.show{opacity:1}'+
'.hc-lg{display:flex;align-items:center;gap:10px;padding:10px 12px;margin-bottom:8px;border:1px solid var(--bd);border-radius:8px;color:inherit;text-decoration:none!important;transition:transform .2s,box-shadow .2s,border-color .2s,background .2s}'+
'.hc-lg:hover,.hc-lg.on,.hc-lg:focus{transform:translateX(5px);border-color:var(--c);box-shadow:0 .35rem 1rem rgba(4,9,20,.1);background:rgba(63,106,216,.06);color:inherit;outline:none}'+
'.hc-dot{width:12px;height:12px;border-radius:50%;flex:none;transition:transform .2s}.hc-lg:hover .hc-dot,.hc-lg.on .hc-dot{transform:scale(1.35)}.hc-ln{flex:1}'+
'@keyframes hcUp{from{transform:scaleY(0)}to{transform:scaleY(1)}}@keyframes hcSpin{from{opacity:0;transform:rotate(-50deg) scale(.85)}to{opacity:1;transform:none}}'+
'@media (prefers-reduced-motion:reduce){.hc-br,.hc-donut{animation:none}.hc-lg,.hc-br,.hc-s{transition:none}}'+
'</style>');
const HC_COL=['#3f6ad8','#3ac47d','#f7b924','#794c8a'],HC={done:false,sig:'',adm:false};   // màu lấy từ theme: primary / success / warning / tím hero
function hcData(){let c=SUBJ.map(()=>0);   // đếm từ danh sách; lưu riêng SỐ ĐẾM vào localStorage để lần sau hiện ngay (không lưu họ tên/SĐT)
 if(students.length){students.forEach(s=>{const i=SUBJ.indexOf(nobj(s.t));c[i>=0?i:SUBJ.length-1]++});try{localStorage.setItem('vltl_hc_counts',JSON.stringify(c))}catch(e){}}
 else{const k=LS('vltl_hc_counts',null);if(Array.isArray(k)&&k.length===SUBJ.length)c=k}
 return SUBJ.map((n,i)=>({i,n,v:c[i],c:HC_COL[i%HC_COL.length]}))}
const hcLoading=D=>OK&&!HC.done&&!D.some(d=>d.v>0),hcSig=D=>JSON.stringify(D.map(d=>d.v))+(hcLoading(D)?'L':'');
function homeChartRefresh(){const c=$('#hc-card');if(!c)return;const D=hcData();if(hcSig(D)===HC.sig)return;c.outerHTML=homeChartHTML(HC.adm);homeChartBind()}
function hcBar(D,href){const W=420,H=250,L=34,Rt=12,T=28,B=46,iw=W-L-Rt,ih=H-T-B,mx=Math.max(...D.map(d=>d.v),1),
 step=mx<=5?1:mx<=10?2:mx<=50?10:mx<=100?20:Math.ceil(mx/5/10)*10,top=Math.ceil(mx/step)*step||step,y=v=>T+ih-v/top*ih,slot=iw/D.length,bw=Math.min(54,slot*.6);
 let g='';for(let t=0;t<=top;t+=step)g+=`<line class="hc-grid" x1="${L}" x2="${W-Rt}" y1="${y(t)}" y2="${y(t)}"/><text class="hc-t" x="${L-8}" y="${y(t)+4}" text-anchor="end">${t}</text>`;
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Biểu đồ cột số học viên theo nhóm">${g}${D.map((d,k)=>{const x=L+slot*k+(slot-bw)/2,h=d.v/top*ih;
  return `<a class="hc-b" href="${href(d.i)}" data-i="${d.i}" aria-label="${esc(d.n)}: ${d.v} học viên"><rect x="${L+slot*k}" y="${T}" width="${slot}" height="${ih+B}" fill="transparent"/><rect class="hc-br" x="${x}" y="${y(d.v)}" width="${bw}" height="${h}" rx="6" fill="${d.c}" style="animation-delay:${k*90}ms"/><text class="hc-v" x="${x+bw/2}" y="${y(d.v)-8}" text-anchor="middle">${d.v}</text><text class="hc-t" x="${L+slot*k+slot/2}" y="${H-B+22}" text-anchor="middle">${esc(d.n)}</text></a>`}).join('')}</svg>`}
function homeChartHTML(adm){const D=hcData(),tot=D.reduce((a,d)=>a+d.v,0),ld=hcLoading(D),href=i=>adm?'#/daotao/ds/'+i:'#/doituong/'+i;HC.sig=hcSig(D);HC.adm=!!adm;
 return `<div class="card" id="hc-card"><div class="card-header"><span>Số học viên theo nhóm <span class="badge badge-pill bg-ok">${tot}</span></span></div>
 <div class="card-body"><div class="row align-items-center"><div class="col-lg-7 mb-3"><div class="hc-wrap" id="hc-wrap">${ld?'<div class="sk" style="height:240px"></div>':hcBar(D,href)}<div class="hc-tip" id="hc-tip" role="status"></div></div></div>
 <div class="col-lg-5">${D.map(d=>`<a class="hc-lg" href="${href(d.i)}" data-i="${d.i}" style="--c:${d.c}"><span class="hc-dot" style="background:${d.c}"></span><span class="hc-ln">${esc(d.n)}</span><b>${d.v}</b><small class="text-muted">${tot?Math.round(d.v/tot*100):0}%</small></a>`).join('')}
 ${adm?`<a class="hc-lg hc-tot" href="#/daotao/ds/all" style="--c:#343a40"><span class="hc-dot" style="background:#343a40"></span><span class="hc-ln"><b>Tổng học viên</b></span><b>${tot}</b><small class="text-muted">100%</small></a>`:''}
 <p class="text-muted small mb-0">${adm?'Bấm vào cột hoặc dòng bên trên để xem danh sách học viên của nhóm đó; bấm “Tổng học viên” để xem toàn bộ.':'Bấm vào cột, nhóm hoặc dòng bên trên để mở trang của đối tượng đó.'}${tot?'':' Chưa có dữ liệu học viên (danh sách đang tải hoặc chưa được nhập).'}</p></div></div></div></div>`}
function homeChartBind(){const card=$('#hc-card');if(!card)return;const D=hcData(),tot=D.reduce((a,d)=>a+d.v,0),w=$('#hc-wrap'),tip=$('#hc-tip');
 const clear=()=>{card.classList.remove('hv');$$('.on',card).forEach(e=>e.classList.remove('on'));tip.classList.remove('show')};
 const on=(i,t)=>{const d=D[+i];if(!d)return;card.classList.add('hv');$$('.on',card).forEach(e=>e.classList.remove('on'));$$('[data-i="'+i+'"]',card).forEach(e=>e.classList.add('on'));
  const p=tot?Math.round(d.v/tot*100):0;if(w.contains(t)){tip.innerHTML='<b>'+esc(d.n)+'</b><br>'+d.v+' học viên · '+p+'%';tip.classList.add('show')}};
 card.addEventListener('mouseover',e=>{const t=e.target.closest('[data-i]');if(t)on(t.dataset.i,t)});
 card.addEventListener('focusin',e=>{const t=e.target.closest('[data-i]');if(t)on(t.dataset.i,t)});
 card.addEventListener('mouseleave',clear);card.addEventListener('focusout',clear);
 w.addEventListener('mousemove',e=>{const r=w.getBoundingClientRect();tip.style.left=Math.min(e.clientX-r.left+14,r.width-130)+'px';tip.style.top=(e.clientY-r.top-44)+'px'})}
/* ===================== HẾT BIỂU ĐỒ TRANG CHỦ ===================== */

/* ===================== RÀ SOÁT: DỮ LIỆU TỪ MÁY CHỦ, KHỚP HỌC VIÊN, BÀN PHÍM ===================== */
const normD=s=>{const m=/(\d{1,2})\D+(\d{1,2})\D+(\d{4})/.exec(String(s||''));return m?(+m[1])+'/'+(+m[2])+'/'+m[3]:norm(s)};   // 01/01/2000 = 1/1/2000
const stuMatch=(n,d)=>students.find(s=>nz(s.n)===nz(n)&&normD(s.d)===normD(d))||null;                                           // không phân biệt hoa/thường, dấu, số 0 đầu ngày/tháng
let SRV_RES=[],AUD_SRV=[],RES_T=0,AUD_T=0;
const rkey=r=>[norm(r.n),r.t,r.ph||'',r.set,r.ok,r.tot,r.sc].join('|');
function mergeResults(){const sk=new Set(SRV_RES.map(rkey));results=SRV_RES.concat(results.filter(r=>!r.srv&&!sk.has(rkey(r))))}
async function pullResults(){if(!OK||!ADM||Date.now()-RES_T<20000)return;RES_T=Date.now();
 try{const r=await api({action:'loadResults'},{pin:ADM});if(!r||!r.rows)return;
  SRV_RES=r.rows.map(a=>{const wh=a[4]==='Vòng quay QTKT';return{n:a[1],d:a[2],t:a[3],ph:wh?'':a[4],set:wh?'QTKT':a[5],from:a[6],to:a[7],ok:+a[8]||0,tot:+a[9]||0,sc:a[10]===''?'—':+a[10],at:a[0],srv:true,link:a[11],...(wh?{type:'wheel',items:a[5]}:{})}});mergeResults()}catch(e){}}
async function pullAudit(){if(!OK||!ADM||Date.now()-AUD_T<20000)return;AUD_T=Date.now();
 try{const r=await api({action:'loadAudit'},{pin:ADM});if(r&&r.rows)AUD_SRV=r.rows}catch(e){}}
document.addEventListener('keydown',e=>{const t=e.target;if((e.key==='Enter'||e.key===' ')&&t.classList&&t.classList.contains('chp')&&t.getAttribute('role')==='button'){e.preventDefault();t.click()}});
/* ===================== HẾT RÀ SOÁT ===================== */

/* ===================== XIN THI LẠI (học viên xin → Quản trị viên cho phép → thi 1 lần) ===================== */
let RTP=0;
async function examGate(f,t,l){try{return await api({action:'examGate'},{n:f.n,d:f.d,t,l})}catch(e){return{error:String(e.message||e)}}}
async function sendRetake(f,t,l,att,btn){if(!OK)return toast('Chưa cấu hình kết nối Google Drive (API)',1);if(btn)btn.disabled=true;
 try{const x=await api({action:'retakeReq'},{n:f.n,d:f.d,t,l});if(x.error)throw new Error(x.error==='busy'?'máy chủ đang bận, hãy thử lại sau ít phút':x.error);
  audit('Xin thi lại ('+t+' – '+l+')',f.n);toast('Đã gửi yêu cầu thi lại tới Quản trị viên');
  retakeScreen(f,t,l,(x.allow||x.status==='approved')?'approved':(x.status||'pending'),att)}
 catch(e){toast('Chưa gửi được yêu cầu: '+e.message,1);if(btn)btn.disabled=false}}
function retakeScreen(f,t,l,status,att){clearInterval(RTP);const si=S.si,li=S.li,pend=status==='pending',ok=status==='approved',den=status==='denied';
 head('fa-redo','Xin thi lại',t+(l?' · '+l:''));
 view.innerHTML=crumb()+`<div class="card" style="max-width:560px;margin:0 auto;text-align:center"><div class="card-header">${ok?'Đã được cho phép thi lại':pend?'Đợi xác nhận của Quản trị viên':'Cần Quản trị viên cho phép thi lại'}</div><div class="card-body">
  <div class="big" style="font-size:44px"><i class="fas ${ok?'fa-check-circle text-success':pend?'fa-hourglass-half':den?'fa-ban':'fa-lock'}" aria-hidden="true"></i></div>
  <p class="mt-2 mb-1"><b>${esc(f.n)}</b></p><p class="text-muted">${esc(t)}${l?' · '+esc(l):''}</p>
  <p>${ok?'Quản trị viên đã cho phép. Bạn có thể vào thi lại (mỗi lần cho phép chỉ thi được một lần).':pend?'Yêu cầu thi lại đã được gửi tới Quản trị viên. Trang sẽ tự cập nhật khi được cho phép.':den?'Quản trị viên chưa cho phép thi lại. Bạn có thể gửi lại yêu cầu.':'Bạn đã thi mục này'+(att?' ('+att+' lần)':'')+'. Muốn thi lại cần được Quản trị viên cho phép.'}</p>
  <div class="d-flex justify-content-center flex-wrap" style="gap:8px">${ok?'<button class="btn btn-primary" id="rtgo"><i class="fas fa-pen"></i> Vào thi lại</button>':pend?'<button class="btn btn-soft" id="rtchk"><i class="fas fa-sync"></i> Kiểm tra lại</button>':'<button class="btn btn-primary" id="rtreq"><i class="fas fa-paper-plane"></i> Xin thi lại</button>'}<a class="btn btn-soft" href="#/">Về trang chủ</a></div>
  <p id="rtmsg" class="text-muted small mt-3 mb-0" role="status"></p></div></div>`;
 if(ok)$('#rtgo').onclick=()=>R.exam(si,li);
 if(!ok&&!pend)$('#rtreq').onclick=()=>sendRetake(f,t,l,att,$('#rtreq'));
 if(pend){const chk=async()=>{const m=$('#rtmsg');if(!m){clearInterval(RTP);return}const g=await examGate(f,t,l);
   if(g.error){m.textContent='Chưa kiểm tra được: '+g.error;return}
   if(g.allow){clearInterval(RTP);retakeScreen(f,t,l,'approved',g.attempts)}else if(g.status!=='pending'){clearInterval(RTP);retakeScreen(f,t,l,g.status,g.attempts)}
   else m.textContent='Đã kiểm tra lúc '+new Date().toLocaleTimeString('vi-VN')+' – vẫn đang chờ Quản trị viên.'};
  $('#rtchk').onclick=chk;RTP=setInterval(chk,15000)}}
/* --- Quản trị viên: danh sách yêu cầu, Cho phép / Từ chối / Thu hồi --- */
async function renderRetakes(el,compact){if(!el||!OK||!ADM)return;let rows;
 try{const r=await api({action:'retakeList'},{pin:ADM});if(!r||r.error)return;rows=r.rows||[]}catch(e){return}
 if(!rows.length){el.innerHTML=compact?'<p class="text-muted">Không có yêu cầu thi lại nào đang chờ.</p>':'';return}
 const P=rows.filter(x=>x.s==='pending').length,
 row=x=>`<div class="d-flex align-items-center flex-wrap py-2 border-bottom" style="gap:8px"><div class="flex-fill"><b>${esc(x.n)}</b> <small class="text-muted">${esc(x.t)} · ${esc(x.l)} · ${esc(x.at)}</small>${x.s==='approved'?'<div><span class="badge badge-pill bg-ok">Đã cho phép – chờ học viên thi</span></div>':''}</div>${x.s==='pending'?`<button class="btn btn-primary btn-sm" data-rk="approve" data-id="${esc(x.id)}">Cho phép</button><button class="btn btn-soft btn-sm" data-rk="deny" data-id="${esc(x.id)}">Từ chối</button>`:`<button class="btn btn-soft btn-sm" data-rk="revoke" data-id="${esc(x.id)}">Thu hồi</button>`}</div>`;
 el.innerHTML=(compact?'<h6 class="text-muted">YÊU CẦU THI LẠI</h6>':'<div class="card" style="border-left:4px solid var(--warn)"><div class="card-header">Yêu cầu thi lại <span class="badge badge-pill bg-ok">'+P+' chờ</span></div><div class="card-body pt-2">')+rows.map(row).join('')+(compact?'':'</div></div>');
 $$('[data-rk]',el).forEach(b=>b.onclick=async()=>{const dec=b.dataset.rk,x=rows.find(y=>y.id===b.dataset.id);b.disabled=true;
  try{const r=await api({action:'retakeDecide'},{pin:ADM,id:b.dataset.id,decision:dec});if(!r.ok)throw new Error(r.error||'lỗi');
   const lb=dec==='approve'?'Cho phép':dec==='deny'?'Từ chối':'Thu hồi';audit(lb+' thi lại: '+x.n+' ('+x.t+' – '+x.l+')');toast(lb+' thi lại: '+x.n);renderRetakes(el,compact)}
  catch(e){toast('Chưa thực hiện được: '+e.message,1);b.disabled=false}})}
/* ===================== HẾT XIN THI LẠI ===================== */

/* ===================== TỰ XÓA KHỎI PHÒNG HỌC VIÊN KHÔNG CÒN TRONG FILE DANH SÁCH TRÊN DRIVE ===================== */
/* Giữ lại: học viên gõ thêm tay (EXTRA). So khớp theo họ tên + ngày sinh đã chuẩn hóa (không phân biệt hoa/thường, dấu, 01/01 = 1/1). */
let CFG_OK=false,PRUNING=false,PRUNE_ASKED=false;
const nkey=k=>{const i=k.lastIndexOf('|');return nz(i<0?k:k.slice(0,i))+'|'+normD(i<0?'':k.slice(i+1))};
const stuKeys=()=>{const s=new Set();students.forEach(x=>{s.add(skey(x));s.add(nkey(skey(x)))});return s};
const keyOk=(s,k)=>s.has(k)||s.has(nkey(k));
const hideStale=()=>!!(STU_SRC&&CFG_OK&&students.length);   // chỉ khi đã đọc xong file Drive và cấu hình (có danh sách gõ thêm)
async function pruneRooms(){if(!ADM||!OK||!ROOMS2||!hideStale()||PRUNING)return;
 const ks=stuKeys(),days=['w','t7','cn'],stale=[];let placed=0;
 days.forEach(d=>Object.keys(ROOMS2[d]||{}).forEach(r=>(ROOMS2[d][r]||[]).forEach(p=>{placed++;if(!keyOk(ks,p.k))stale.push(p.k)})));
 if(!stale.length)return;
 const names=[...new Set(stale.map(k=>k.split('|')[0]))];
 if(stale.length>Math.max(3,Math.ceil(placed*.2))){   // số lượng lớn bất thường (vd. file đổi định dạng) → hỏi trước
  if(PRUNE_ASKED)return;PRUNE_ASKED=true;PRUNING=true;
  const ok=await ask({title:'Xóa khỏi phòng?',msg:names.length+' học viên đang xếp phòng không còn trong file danh sách sinh viên trên Drive (số lượng khá lớn, có thể do file đổi định dạng). Xóa họ khỏi các phòng? Người gõ thêm tay không bị ảnh hưởng.',ok:'Xóa khỏi phòng'});
  PRUNING=false;if(!ok)return}
 const snap=JSON.stringify(ROOMS2);
 days.forEach(d=>Object.keys(ROOMS2[d]||{}).forEach(r=>{ROOMS2[d][r]=ROOMS2[d][r].filter(p=>keyOk(ks,p.k))}));
 saveRooms();audit('Tự động xóa khỏi phòng '+names.length+' học viên không còn trong danh sách: '+names.slice(0,5).join(', ')+(names.length>5?'…':''));
 toast('Đã xóa khỏi phòng '+names.length+' học viên không còn trong danh sách ('+names.slice(0,2).join(', ')+(names.length>2?'…':'')+')',0,()=>{ROOMS2=JSON.parse(snap);saveRooms();if(/^#\/phanphong/.test(location.hash))R.rooms()});
 if(/^#\/phanphong/.test(location.hash))R.rooms()}
/* ===================== HẾT TỰ XÓA ===================== */

/* ===================== ĐĂNG NHẬP & PHÂN QUYỀN (Quản trị viên / Nhân viên khoa / Học viên) ===================== */
const ROLE_NAME={admin:'Quản trị viên',staff:'Nhân viên khoa',hv:'Học viên'};
const ALLOW={staff:['','khoa','daotao','phanphong','diemdanh'],hv:['','noiquy','phanphong','doituong','kythuat','bangkiem','ontap','thi','nghiphep']};
const allowed=p=>ROLE==='admin'||(ALLOW[ROLE]||[]).indexOf(p)>=0;
let LG_ROLE='';
function showLogin(){document.documentElement.classList.add('is-login');loginPick('')}
function hideLogin(){document.documentElement.classList.remove('is-login')}
function loginPick(r){LG_ROLE=r;$$('.login-role').forEach(b=>{b.classList.toggle('on',b.dataset.role===r);b.setAttribute('aria-pressed',String(b.dataset.role===r))});
 const f=$('#loginForm');if(!f)return;f.hidden=!(r==='admin'||r==='staff');$('#loginErr').textContent='';
 if(!f.hidden){$('#loginLbl').textContent='Mật khẩu '+ROLE_NAME[r];$('#loginPin').value='';$('#loginPin').type='password';setTimeout(()=>$('#loginPin').focus(),0)}}
function enterApp(role,tok,pin){ROLE=role;ADM=role==='admin'?tok:'';STF=role==='staff'?tok:'';KH_PIN=pin||'';
 try{['vltl_adm','vltl_stf','vltl_role'].forEach(k=>sessionStorage.removeItem(k));if(role==='admin')sessionStorage.setItem('vltl_adm',tok);if(role==='staff')sessionStorage.setItem('vltl_stf',tok);if(role==='hv')sessionStorage.setItem('vltl_role','hv')}catch(e){}
 hideLogin();buildMenu();audit('Đăng nhập: '+ROLE_NAME[role],ROLE_NAME[role]);bellUpdate();startApp();
 const to=role==='hv'?'#/':'#/khoa';if(location.hash===to||(to==='#/'&&!location.hash))route();else location.hash=to}
function initLogin(){const L=$('#login');if(!L)return;
 $$('.login-role').forEach(b=>b.onclick=()=>{const r=b.dataset.role;if(r==='hv')enterApp('hv','');else loginPick(r)});
 $('#loginEye').onclick=()=>{const i=$('#loginPin');i.type=i.type==='password'?'text':'password'};
 $('#loginForm').onsubmit=async e=>{e.preventDefault();const p=$('#loginPin').value,btn=$('#loginGo'),er=$('#loginErr');if(!p)return;btn.disabled=true;er.textContent='';
  try{if(!OK)throw new Error('chưa cấu hình kết nối máy chủ');const r=await api({action:'authRole'},{pin:p});
   if(r&&r.ok&&r.role===LG_ROLE)enterApp(r.role,r.tok||p,p);
   else if(r&&r.ok)er.textContent='Mật khẩu này thuộc vai trò '+ROLE_NAME[r.role]+'. Hãy chọn đúng vai trò ở trên.';
   else if(r&&r.error==='action')er.textContent='Máy chủ chưa cập nhật Apps Script (thiếu action authRole).';
   else if(r&&r.error==='busy')er.textContent='Máy chủ đang bận, hãy thử lại sau ít phút.';
   else er.textContent='Sai mật khẩu.'}
  catch(x){er.textContent='Không kết nối được máy chủ: '+(x.message||x)}finally{btn.disabled=false}}}
async function doLogout(){if(!await ask({title:'Đăng xuất',msg:'Bạn muốn đăng xuất khỏi tài khoản '+(ROLE_NAME[ROLE]||'')+'?',ok:'Đăng xuất'}))return;
 audit('Đăng xuất',ROLE_NAME[ROLE]);ADM='';STF='';KH_PIN='';ROLE='';try{['vltl_adm','vltl_stf','vltl_role'].forEach(k=>sessionStorage.removeItem(k))}catch(e){}
 clearInterval(RTP);document.body.classList.remove('open');location.hash='';buildMenu();showLogin()}
$('#btnLogout')&&($('#btnLogout').onclick=doLogout);
/* ===================== HẾT ĐĂNG NHẬP ===================== */

/* ===================== ĐIỀU HÀNH KHOA (dữ liệu từ Google Sheet "QUẢN LÝ KHOA VLTL" qua Apps Script riêng, KHOA_API) ===================== */
const KF2=[{k:'Phòng 201-202',a:'a201',l:'P.201 - 202'},{k:'Phòng 204-206',a:'a204',l:'P.204 · 206'},{k:'Phòng 200',a:'a200',l:'P.200'},{k:'Phòng 208-209',a:'a208',l:'P.208 - 209'},{k:'Phòng 207A',a:'a207a',l:'P.207A'},{k:'Phòng 207B',a:'a207b',l:'P.207B'}];
const KF6=[{k:'Phòng 6.213-6.216',sub:'6.216',l:'P.6.216'},{k:'Phòng 6.215',l:'P.6.215'},{k:'Phòng 6.214',l:'P.6.214'},{k:'Phòng 6.213-6.216',sub:'6.213',l:'P.6.213',noStaff:true}];
const KORD={BS:0,'ĐD':1,CN:2},KWD=['CN','T2','T3','T4','T5','T6','T7'],KTT={'Bác sĩ':'BS','Cử nhân':'CN','Điều dưỡng':'ĐD','KTV VLTL':'KTV','Hộ lý':'HL'};
const kpad=n=>String(n).padStart(2,'0'),kToday=()=>{const d=new Date();return d.getFullYear()+'-'+kpad(d.getMonth()+1)+'-'+kpad(d.getDate())};
const kdmy=i=>String(i||'').split('-').reverse().join('/'),knf=n=>Math.round(Number(n)||0).toLocaleString('vi-VN'),kpc=x=>((Number(x)||0)*100).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1})+'%';
const kfd=n=>String(n).replace('.',','),kSes=()=>new Date().getHours()<12?'Sáng':'Chiều';
const KH={base:null,d:null,view:{iso:kToday(),s:kSes()},ai:false,pending:null,ct:false,lateYear:0};
const kWeekday=iso=>['Chủ nhật','Thứ hai','Thứ ba','Thứ tư','Thứ năm','Thứ sáu','Thứ bảy'][new Date(iso+'T00:00:00Z').getUTCDay()];
async function kcall(action,payload){if(!KAPI)throw new Error('Chưa cấu hình KHOA_API trong data.js');
 const c=new AbortController(),t=setTimeout(()=>c.abort(),30000);
 try{const res=await fetch(KAPI,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,...(payload||{})}),redirect:'follow',signal:c.signal}),text=await res.text();let json;
  try{json=JSON.parse(text)}catch(e){throw new Error('Phản hồi không phải JSON. Kiểm tra Deploy Apps Script của sheet khoa (Who has access = Anyone).')}
  if(!json.ok)throw new Error(json.error||'Lỗi máy chủ');return json.data}
 catch(e){throw e&&e.name==='AbortError'?new Error('Hết thời gian chờ máy chủ khoa'):e}finally{clearTimeout(t)}}
const kqOf=iso=>'Q'+Math.ceil(+iso.slice(5,7)/3)+'/'+iso.slice(0,4);
function klateInfo(B,iso){if(!B.hasLate)return null;const lim=B.lateLimit||3,cnt={},out=[];
 B.late.map((x,i)=>({x,i})).sort((a,b)=>a.x.iso<b.x.iso?-1:a.x.iso>b.x.iso?1:a.i-b.i).forEach(o=>{const x=o.x,k=x.code+'|'+kqOf(x.iso);cnt[k]=(cnt[k]||0)+1;
  if(x.iso===iso)out.push({code:x.code,kind:x.kind,note:x.note,q:kqOf(x.iso),n:cnt[k],lim,over:cnt[k]>lim})});return out}
function kcompute(B,iso,session){const wd=KWD[new Date(iso+'T00:00:00Z').getUTCDay()],bed=B.hasBed?B.bedByDate[iso]||{found:false}:null,tgCode=bed&&bed.found?(session==='Sáng'?bed.sang:bed.chieu).code:'';
 const people=B.staff.map(p=>{let hit=null;B.moves.forEach(m=>{if(m.code!==p.code||m.from>iso||(m.to&&m.to<iso))return;if(m.session!=='Cả ngày'&&m.session!==session)return;if(m.days&&m.days.indexOf(wd)<0)return;hit=m});
  const o={code:p.code,name:p.name,title:KTT[p.title]||'',titleFull:p.title||'',home:p.room,room:p.room,status:'Có mặt',reason:'',note:p.note,phone:p.phone||'',tg:!!tgCode&&p.code===tgCode};
  if(hit){o.reason=hit.note;if(hit.type==='Luân chuyển'&&hit.roomTo){o.room=hit.roomTo;o.status='Luân chuyển'}else if(hit.type){o.room=null;o.status=hit.type}}return o});
 return{iso,session,rooms:B.rooms,statuses:B.statuses,people,machines:B.machines,bed,late:klateInfo(B,iso),target:B.target,updated:B.updated}}
async function kload(force){const st=$('#k-st');if(st)st.textContent='Đang tải…';
 try{KH.base=await kcall('getBaseData',{force:!!force});kbuild();return true}
 catch(e){if(st)st.textContent='Lỗi tải dữ liệu: '+e.message;toast('Lỗi tải dữ liệu khoa: '+e.message,1);return false}}
function kbuild(){if(!KH.base)return;KH.d=kcompute(KH.base,KH.view.iso,KH.view.s);if($('#k-kpi'))krender();const st=$('#k-st');if(st)st.textContent='Cập nhật lúc '+KH.base.updated+' · tự làm mới mỗi 5 phút'}
function kleaveUsed(B,code,year){const hol=new Set(B.holidays||[]),mv=B.moves.filter(m=>m.code===code),today=kToday();let total=0,past=0;
 for(let t=Date.UTC(year,0,1),end=Date.UTC(year,11,31);t<=end;t+=864e5){const d=new Date(t),wd=d.getUTCDay();if(wd===0||wd===6)continue;const iso=d.toISOString().slice(0,10);if(hol.has(iso))continue;
  for(const s of['Sáng','Chiều']){let hit=null;mv.forEach(m=>{const to=m.to||(m.type==='Luân chuyển'?'9999-12-31':m.from);if(m.from>iso||to<iso)return;if(m.session!=='Cả ngày'&&m.session!==s)return;if(m.days&&m.days.indexOf(KWD[wd])<0)return;hit=m});
   if(hit&&hit.type==='Nghỉ phép'){total+=.5;if(iso<=today)past+=.5}}}return{total,past}}
function kshowPerson(code){const B=KH.base,D=KH.d;if(!B||!D)return;const p=B.staff.find(s=>s.code===code),dp=D.people.find(s=>s.code===code),year=+KH.view.iso.slice(0,4),lv=kleaveUsed(B,code,year),fixed=p&&p.leave!=null?p.leave:null,over=fixed!=null&&lv.total>fixed,
  q=kqOf(KH.view.iso),lim=B.lateLimit||3,lateN=B.hasLate?B.late.filter(x=>x.code===code&&kqOf(x.iso)===q).length:null,lateOver=lateN!=null&&lateN>lim,
  tel=p&&p.phone?`<a href="tel:${esc(p.phone.replace(/[^\d+]/g,''))}">${esc(p.phone)}</a>`:'<span class="k-none">Chưa có số điện thoại</span>';
 const m=modal(`<div class="k-pm"><h3>${esc((dp&&dp.title?dp.title+' ':'')+(p?p.name:code))}</h3><div class="sub">${esc(code)}${dp?' · '+esc(dp.home):''}</div>
  <div class="it"><div class="k">1. Số điện thoại</div><div class="v">${tel}</div></div>
  <div class="it"><div class="k">2. Nghỉ phép năm ${year} (đã dùng / cố định)</div><div class="v${over?' bad':''}">${kfd(lv.total)} / ${fixed!=null?kfd(fixed):'—'} ngày${over?' ⚠':''}</div><div class="s">${fixed==null?'Chưa nhập số ngày phép cố định ở sheet NHÂN SỰ. ':''}Đã qua ${kfd(lv.past)} · sắp tới ${kfd(lv.total-lv.past)}${fixed!=null?' · còn lại '+kfd(Math.max(0,fixed-lv.total)):''} (nghỉ sáng hoặc chiều = 0,5 ngày)</div></div>
  <div class="it"><div class="k">3. Vào trễ / ra sớm 1h trong quý ${esc(q)}</div><div class="v${lateOver?' bad':''}">${lateN==null?'—':lateN+' / '+lim+' lần'}${lateOver?' ⚠':''}</div>${lateN==null?'<div class="s">Chưa có sheet VÀO TRỄ RA SỚM.</div>':''}</div>
  <div class="d-flex justify-content-end mt-3"><button class="btn btn-primary" id="kpx">Đóng</button></div></div>`);$('#kpx',m).onclick=()=>m.remove()}
/* ---------- vẽ ---------- */
const kcls=(p,g)=>'k-pill '+(g?'ghost':KORD[p.title]!==undefined?p.title:p.title?'ot':'')+(p.status==='Luân chuyển'&&!g?' in':'');
function kchip(p,g){const tag=g?`<i>${p.room?'→ '+esc(p.room.replace('Phòng ','P.')):esc(p.status.toLowerCase())}</i>`:p.tg?' <span title="Đi tại giường">🛏</span>':'',tip=p.status==='Luân chuyển'?'Luân chuyển từ '+p.home:p.reason||p.note||'';
 return `<span class="${kcls(p,g)}" data-code="${esc(p.code)}" data-q="${esc((p.title+' '+p.name).toLowerCase())}" title="${esc(tip)}">${esc((p.title?p.title+' ':'')+p.name)}${tag}</span>`}
function kcard(def){const D=KH.d,key=def.k,inRoom=key&&!def.noStaff?D.people.filter(p=>p.room===key):[],ghosts=key&&!def.noStaff?D.people.filter(p=>p.home===key&&p.room!==key):[],
 ms=key?D.machines.filter(m=>m.room===key&&(!def.sub||(def.sub==='6.213'?m.sub==='6.213':m.sub!=='6.213'))):[],
 sort=(a,b)=>(KORD[a.title]??3)-(KORD[b.title]??3)||a.name.localeCompare(b.name,'vi'),
 mch=m=>{const w=m.warn&&/quá|sắp/i.test(m.warn),c=m.status==='Hoạt động'?(w?'warn':''):m.status==='Đang bảo trì'?'warn':m.status==='Hỏng'?'bad':'off';
  return `<span class="k-m1 ${c}" data-q="${esc(m.name.toLowerCase())}" title="${esc([m.status,m.warn,m.note].filter(Boolean).join(' · '))}">${esc(m.name)}${m.qty>1?' ×'+m.qty:''}${w?' ⚠':''}</span>`},
 total=ms.reduce((s,m)=>s+m.qty,0),
 staffHtml=def.noStaff?'<span class="k-none">Nhân sự dùng chung với P.6.216 (xem bên cạnh)</span>':inRoom.sort(sort).map(p=>kchip(p)).join('')+ghosts.sort(sort).map(p=>kchip(p,1)).join('')||'<span class="k-none">Không có ai</span>',
 head=def.noStaff?'':inRoom.length+' người';
 return `<div class="k-room" ${def.a?`style="grid-area:${def.a}"`:''}><div class="k-rh"><b>${esc(def.l)}</b><span>${head}${head&&total?' · ':''}${total?total+' máy':''}</span></div><div class="k-rb">${staffHtml}</div>${ms.length?`<div class="k-rb k-mb">${ms.map(mch).join('')}</div>`:''}</div>`}
const kbar=p=>`<div class="k-bar"><i style="width:${Math.min(100,(Number(p)||0)*100)}%"></i><span>${((Number(p)||0)*100).toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2})}%</span></div>`;
const kprogress=(actual,target)=>Number(target)>0?(Number(actual)||0)/Number(target):0;
function kremainingWorkdays(q,year,holidays){const qm=String(q).match(/\d+/);q=qm?Number(qm[0]):NaN;year=Number(year);if(!Number.isInteger(q)||q<1||q>4||!Number.isInteger(year))return 0;
 const start=Date.UTC(year,(q-1)*3,1),end=Date.UTC(year,q*3,0),today=kToday().split('-').map(Number),from=Math.max(start,Date.UTC(today[0],today[1]-1,today[2])),hol=new Set(holidays||[]);let n=0;
 for(let t=from;t<=end;t+=864e5){const d=new Date(t),wd=d.getUTCDay();if(wd!==0&&wd!==6&&!hol.has(d.toISOString().slice(0,10)))n++}return n}
const kfixed=n=>Number(n).toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2});
const kneed=(target,actual,units)=>units>0?Math.max(0,(Number(target)||0)-(Number(actual)||0))/units:null;
function kctBlock(title,b,remainingDays){if(!b)return'';const need=Number.isFinite(remainingDays),weeks=need?remainingDays/5:0,
 visit100=need?kneed(b.l100,b.luot,remainingDays):null,visit120=need?kneed(b.l120,b.luot,remainingDays):null,
 revenue100=need?kneed(b.d100,b.dt,weeks):null,revenue120=need?kneed((Number(b.d100)||0)*1.2,b.dt,weeks):null,
 needVisits=need?`<tr><td colspan="2"><small class="text-muted">Cần bình quân mỗi ngày còn lại (${remainingDays} ngày làm việc): ${visit100===null?'—':kfixed(visit100)+' lượt/ngày để đạt 100%'} · ${visit120===null?'—':kfixed(visit120)+' lượt/ngày để đạt 120%'}</small></td></tr>`:'',
 needRevenue=need?`<tr><td colspan="2"><small class="text-muted">Cần bình quân mỗi tuần làm việc (quy đổi 5 ngày; còn ${kfd(weeks)} tuần): ${revenue100===null?'—':kfixed(revenue100)+' đ/tuần để đạt 100%'} · ${revenue120===null?'—':kfixed(revenue120)+' đ/tuần để đạt 120%'}</small></td></tr>`:'';
 return `<div class="k-cb mb-3"><div class="k-ctt"><h4 class="mb-2">${esc(title)}</h4></div><table class="table table-sm table-borderless mb-0" style="font-size:.8rem">
 <tr><td>Ngày làm việc</td><td class="text-right">${knf(b.days)}</td></tr><tr><td>Lượt (100%)</td><td class="text-right">${knf(b.l100)}</td></tr><tr><td>Lượt (120%)</td><td class="text-right">${knf(b.l120)}</td></tr>
 <tr><td>Đã thực hiện</td><td class="text-right font-weight-bold">${knf(b.luot)}</td></tr><tr><td colspan="2"><small>Tiến độ 100%</small>${kbar(b.pl100)}<small>Tiến độ 120%</small>${kbar(kprogress(b.luot,b.l120))}</td></tr>${needVisits}
 <tr><td>Doanh thu 100%</td><td class="text-right">${knf(b.d100)}</td></tr><tr><td>Doanh thu 120%</td><td class="text-right">${knf((Number(b.d100)||0)*1.2)}</td></tr><tr><td>Đã thu</td><td class="text-right font-weight-bold">${knf(b.dt)}</td></tr><tr><td colspan="2"><small>Tiến độ 100%</small>${kbar(b.pd100)}<small>Tiến độ 120%</small>${kbar(kprogress(b.dt,Number(b.d100)*1.2))}</td></tr>${needRevenue}</table></div>`}
function krenderTarget(){const t=KH.d&&KH.d.target,el=$('#k-ct');if(!el)return;
 if(!t){el.innerHTML='<div class="card"><div class="card-body"><span class="k-none">Chưa có sheet CHỈ TIÊU.</span></div></div>';return}
 const o=KH.ct,remainingDays=kremainingWorkdays(t.quy,t.nam,KH.base&&KH.base.holidays);
 el.innerHTML=`<div class="card k-ctc"><button type="button" class="card-header k-cth" aria-expanded="${o}" aria-controls="k-ct-content" data-kct="1"><span><i class="fas fa-chart-line" aria-hidden="true"></i> Chỉ tiêu quý ${esc(t.quy)}/${esc(t.nam)}</span><span class="d-flex align-items-center" style="gap:12px"><span class="text-muted k-cts">Lượt ${kpc(t.q&&t.q.pl100)} · Doanh thu ${kpc(t.q&&t.q.pd100)}</span><i class="fas ${o?'fa-chevron-up':'fa-chevron-down'}" aria-hidden="true"></i></span></button>
  <div id="k-ct-content" class="card-body"${o?'':' hidden'}><div class="row"><div class="col-md-6">${kctBlock('QUÝ '+t.quy,t.q,remainingDays)}</div><div class="col-md-6">${kctBlock(t.monthLabel||'Tháng hiện tại',t.m)}</div></div></div></div>`}
function krenderLate(){const L=KH.d.late,el=$('#k-late');if(!el)return;
 if(L===null){el.innerHTML='<span class="k-none">Chưa có sheet VÀO TRỄ RA SỚM.</span>';return}
 el.innerHTML=L.length?L.map(x=>{const p=KH.base.staff.find(s=>s.code===x.code),nm=p?(p.title?KTT[p.title]+' ':'')+p.name:x.code,badge=x.over?'bad':x.n>=x.lim?'warn':'ok';
  return `<span class="k-pill ${x.over?'ghost':''}" data-code="${esc(x.code)}" data-q="${esc((p?p.title+' '+p.name:x.code).toLowerCase())}" title="${esc(x.note||'')}">${esc(nm)} · ${esc(x.kind)} <span class="k-bc ${badge}">${x.n}/${x.lim}</span>${x.over?' <b class="text-danger">⚠ vượt</b>':''}</span>`}).join(''):'<span class="k-none">Không có ai xin vào trễ / ra sớm trong ngày này</span>'}
function krenderBed(){const b=KH.d.bed,el=$('#k-bed');if(!el)return;
 if(b===null){el.innerHTML='<span class="k-none">Chưa có sheet TẠI GIƯỜNG.</span>';return}
 if(!b.found){el.innerHTML='<span class="k-none">Chưa có phân công tại giường ngày '+kdmy(KH.d.iso)+'. Bấm "Trợ lý AI" và dán tin nhắn của Trưởng khoa.</span>';return}
 const bd=$('#k-bd');if(bd)bd.textContent=kdmy(KH.d.iso);
 el.innerHTML=[['Sáng',b.sang],['Chiều',b.chieu]].map(a=>{const x=a[1],p=KH.d.people.find(pp=>pp.code===x.code),cnt=(x.phieu!=null?x.phieu+' phiếu':'')+(x.bn!=null?' · '+x.bn+' BN':'');
  const who=p?`<span class="${kcls(p)}" data-code="${esc(p.code)}" data-q="${esc((p.title+' '+p.name).toLowerCase())}">${esc((p.title?p.title+' ':'')+p.name)}<i>${esc(p.home.replace('Phòng ','P.'))}</i></span>`:x.code?esc(x.code):'<span class="k-none">Chưa phân công người</span>';
  return `<div class="k-room${a[0]===KH.d.session?' cur':''}"><div class="k-rh"><b>${a[0]}</b><span>${cnt}</span></div><div class="k-rb">${who}</div></div>`}).join('')}
function kcounts(D){const here=D.people.filter(p=>p.status==='Có mặt'||p.status==='Luân chuyển'),gone=D.people.filter(p=>p.status!=='Có mặt'&&p.status!=='Luân chuyển'),
 mOk=D.machines.filter(m=>m.status==='Hoạt động').reduce((s,m)=>s+m.qty,0),mBad=D.machines.filter(m=>m.status!=='Hoạt động').reduce((s,m)=>s+m.qty,0),
 bedCode=D.bed&&D.bed.found?(KH.view.s==='Sáng'?D.bed.sang:D.bed.chieu).code:'',lateN=D.late?D.late.length:0;return{here,gone,mOk,mBad,bedCode,lateN}}
function krender(){const D=KH.d,c=kcounts(D);
 const K=(h,cls,ic,n,l)=>`<div class="col-6 col-lg-4"><a class="card widget link" href="#/khoa/ds/${h}" style="text-decoration:none"><div class="wi ${cls}"><i class="fas ${ic}" aria-hidden="true"></i></div><div><div class="wn">${n}</div><div class="wl">${l}</div></div></a></div>`;
 $('#k-kpi').innerHTML=K('present','s-ok','fa-user-check',c.here.length,'Có mặt')+K('absent','s-no','fa-user-times',c.gone.length,'Vắng')+K('bed','s-in','fa-bed',c.bedCode?1:0,'Tại giường')+K('machines','s-ok','fa-cogs',c.mOk,'Máy hoạt động')+K('repair','s-wa','fa-tools',c.mBad,'Bảo trì / hỏng')+K('late',c.lateN>2?'s-no':'s-pr','fa-clock',c.lateN,'Trễ / sớm');
 $('#k-abs').innerHTML=c.gone.length?c.gone.map(p=>`<span class="k-pill" data-code="${esc(p.code)}" data-q="${esc((p.title+' '+p.name).toLowerCase())}">${esc((p.title?p.title+' ':'')+p.name)} · ${esc(p.status)}${p.reason?' ('+esc(p.reason)+')':''}</span>`).join(''):'<span class="k-none">Không ai vắng</span>';
 krenderLate();krenderTarget();krenderBed();
 $('#k-f2').innerHTML=KF2.map(kcard).join('')+'<div class="k-hall">HÀNH LANG</div>';$('#k-f6').innerHTML=KF6.map(kcard).join('');
 const known=new Set([...KF2,...KF6].map(x=>x.k)),extra=(D.rooms||[]).filter(r=>!known.has(r));
 $('#k-fx').innerHTML=extra.length?'<h5 class="k-h5 mt-3">Phòng khác</h5><div class="k-fx">'+extra.map(r=>kcard({k:r,l:r.replace('Phòng ','P.')})).join('')+'</div>':'';
 ksearch();ksync()}
function ksync(){const d=$('#k-d');if(d)d.value=KH.view.iso;const bs=$('#k-bs'),bc=$('#k-bc');if(bs){bs.className='btn '+(KH.view.s==='Sáng'?'btn-primary':'btn-soft');bc.className='btn '+(KH.view.s==='Chiều'?'btn-primary':'btn-soft')}
 const ab=$('#k-ab');if(ab)ab.classList.toggle('active',KH.ai)}
function clearKSearch(){$$('.k-pill.hit,.k-m1.hit,.k-room.hit',view).forEach(e=>e.classList.remove('hit'))}
function ksearch(query=''){clearKSearch();const q=String(query||'').trim().toLowerCase();let first=null;
 $$('.k-pill,.k-m1',view).forEach(e=>{const h=q&&(e.dataset.q||'').includes(q);e.classList.toggle('hit',!!h);if(h&&!first)first=e});
 $$('.k-room',view).forEach(r=>r.classList.toggle('hit',!!r.querySelector('.hit')));if(first&&q.length>1)first.scrollIntoView({block:'center',behavior:'smooth'})}
const KSEC={'tong-quan':'k-top',vang:'k-sec-absent',tre:'k-sec-late',chitieu:'k-sec-chitieu',phong:'k-sec-phong'};
function kscroll(sec){const id=KSEC[sec||'tong-quan'];if(sec==='chitieu'&&!KH.ct){KH.ct=true;krenderTarget()}const el=document.getElementById(id);if(el)el.scrollIntoView({behavior:'smooth',block:'start'})}
function khoaHTML(){return `<div id="k-top" class="k-anchor"></div>
 <div class="card no-print"><div class="card-body d-flex flex-wrap align-items-center" style="gap:8px">
  <input type="date" class="form-control" style="width:auto" id="k-d" aria-label="Chọn ngày">
  <div class="btn-group" role="group" aria-label="Chọn buổi"><button type="button" class="btn btn-soft" id="k-bs">Sáng</button><button type="button" class="btn btn-soft" id="k-bc">Chiều</button></div>
  <button type="button" class="btn btn-soft" id="k-today">Hôm nay</button>
  <button type="button" class="btn btn-soft" id="k-rf" aria-label="Tải lại dữ liệu khoa" title="Tải lại"><i class="fas fa-sync"></i></button></div></div>
 <div class="row" id="k-kpi">${[1,2,3,4,5,6].map(()=>'<div class="col-6 col-lg-4"><div class="sk" style="height:92px;margin-bottom:24px"></div></div>').join('')}</div>
 <div class="card" id="k-cmdbar" hidden><div class="card-header"><span><i class="fas fa-robot"></i> Trợ lý AI – nhập lệnh tiếng Việt</span></div><div class="card-body">
  <textarea id="k-cmd" rows="3" class="form-control" placeholder="VD: Quyến nghỉ phép chiều mai · Thêm 2 máy siêu âm ở phòng 6.214" aria-label="Lệnh trợ lý AI"></textarea>
  <div class="k-chips">${['Trúc nghỉ bù sáng thứ sáu','Quyến xin vào trễ 1h sáng nay','Hương công tác thứ 3 và thứ 5 hàng tuần trong 3 tháng từ 3/11','Thêm 2 máy siêu âm ở phòng 6.214','Xóa máy M-005'].map(t=>`<button type="button" class="k-chip" data-cmd="${esc(t)}">${esc(t.length>34?t.slice(0,32)+'…':t)}</button>`).join('')}</div>
  <div><button type="button" class="btn btn-primary" id="k-parse">Phân tích</button> <button type="button" class="btn btn-soft ml-1" id="k-undo">Hoàn tác lần ghi vừa rồi</button></div><div id="k-res" class="mt-3"></div></div></div>
 <div class="card k-anchor" id="k-sec-absent"><div class="card-header"><span>Vắng trong buổi đang xem</span></div><div class="card-body"><div class="k-rb" id="k-abs" style="padding:0"></div></div></div>
 <div class="card k-anchor" id="k-sec-late"><div class="card-header"><span>Vào trễ / ra sớm 1h trong ngày <small class="text-muted font-weight-normal">(hạn mức 3 lần/quý)</small></span></div><div class="card-body"><div class="k-rb" id="k-late" style="padding:0"></div></div></div>
 <div class="k-anchor" id="k-sec-chitieu"><div id="k-ct"></div></div>
 <div class="k-anchor" id="k-sec-phong"><h5 class="k-h5">Khu N4</h5><div class="k-f2 mb-4" id="k-f2"></div><h5 class="k-h5">Khu N6</h5><div class="k-f6 mb-4" id="k-f6"></div>
  <h5 class="k-h5">Tại giường <small id="k-bd" class="font-weight-normal"></small></h5><div class="k-bedgrid mb-3" id="k-bed"></div><div id="k-fx"></div></div>
 <p id="k-st" class="text-muted small"></p>`}
function kkbox(c,t){const d=document.createElement('div');d.className='k-msg '+c;d.textContent=t;$('#k-res').appendChild(d)}
async function kEnsurePin(){if(KH_PIN)return true;
 const v=await ask({title:'Nhập mật khẩu để dùng Trợ lý AI',msg:'Dùng mật khẩu đã đăng nhập (Quản trị viên / Nhân viên khoa).',input:'password',ok:'Xác nhận'});if(!v)return false;
 try{await kcall('webVerifyPin',{pin:v});KH_PIN=v;return true}catch(e){toast(e.message,1);return false}}
function kbadPin(e){if(/PIN/i.test(e.message||'')){KH_PIN='';return true}return false}
function kbind(){
 $('#k-d').onchange=e=>{if(e.target.value){KH.view.iso=e.target.value;kbuild()}};
 $('#k-bs').onclick=()=>{KH.view.s='Sáng';kbuild()};$('#k-bc').onclick=()=>{KH.view.s='Chiều';kbuild()};
 $('#k-today').onclick=()=>{KH.view.iso=kToday();KH.view.s=kSes();kbuild()};$('#k-rf').onclick=()=>kload(true).then(ok=>ok&&toast('Đã tải lại dữ liệu khoa'));
 $$('.k-chip',view).forEach(c=>c.onclick=()=>{$('#k-cmd').value=c.dataset.cmd||c.textContent;$('#k-cmd').focus()});
 const ab=$('#k-ab');if(ab)ab.onclick=async()=>{if(KH.ai){KH.ai=false;$('#k-cmdbar').hidden=true;ksync();return}if(!await kEnsurePin())return;KH.ai=true;$('#k-cmdbar').hidden=false;ksync();$('#k-cmd').focus()};
 $('#k-parse').onclick=async()=>{const t=$('#k-cmd').value.trim(),res=$('#k-res'),pb=$('#k-parse');res.innerHTML='';KH.pending=null;if(!t)return;pb.disabled=true;pb.textContent='Đang xử lý…';kkbox('a','Đang phân tích lệnh…');
  try{const r=await kcall('webParse',{pin:KH_PIN,text:t});res.innerHTML='';r.questions.forEach(q=>kkbox('a','Cần làm rõ: '+q));r.errors.forEach(e=>kkbox('e',e));
   if(r.actions.length){const tb=document.createElement('div');tb.className='k-msg k-plan';tb.innerHTML=r.actions.map(a=>`<b${a.nguy_hiem?' style="color:#d92550"':''}>${esc(a.nhan)}</b>: ${esc(a.mo_ta)}`).join('<hr>');res.appendChild(tb);
    if(!r.errors.length&&!r.questions.length){KH.pending=r.actions;const b=document.createElement('button');b.className='btn btn-primary mt-2';b.textContent='Xác nhận thực hiện';
     b.onclick=async()=>{b.disabled=true;b.textContent='Đang ghi…';try{const x=await kcall('webCommit',{pin:KH_PIN,actions:KH.pending});res.innerHTML='';$('#k-cmd').value='';kkbox('o','Đã thực hiện '+x.n+' thao tác:\n- '+x.messages.join('\n- '));audit('Điều hành khoa – Trợ lý AI: ghi '+x.n+' thao tác');kload(true);toast('Đã ghi '+x.n+' thao tác')}catch(e){b.disabled=false;b.textContent='Xác nhận thực hiện';if(kbadPin(e))kkbox('e','Mật khẩu không đúng với sheet khoa. Bấm Phân tích lần nữa để nhập lại.');else kkbox('e',e.message)}};res.appendChild(b)}}
   else if(!r.questions.length&&!r.errors.length)kkbox('e','Không tạo được thao tác nào. Hãy viết lại lệnh.')}
  catch(e){res.innerHTML='';if(kbadPin(e))kkbox('e','Mật khẩu không đúng với sheet khoa. Bấm Phân tích lần nữa để nhập lại.');else kkbox('e',e.message)}
  finally{pb.disabled=false;pb.textContent='Phân tích'}};
 $('#k-undo').onclick=async()=>{$('#k-res').innerHTML='';try{const r=await kcall('webUndo',{pin:KH_PIN});kkbox('o','Đã hoàn tác '+r.n+' dòng vừa ghi (điều động / vào trễ - ra sớm).');audit('Điều hành khoa: hoàn tác lần ghi gần nhất');kload(true);toast('Đã hoàn tác')}catch(e){if(kbadPin(e))kkbox('e','Mật khẩu không đúng với sheet khoa.');else kkbox('e',e.message)}};
 view.addEventListener('click',e=>{const h=e.target.closest('[data-kct]');if(h){const focused=document.activeElement===h;KH.ct=!KH.ct;krenderTarget();if(focused)$('#k-ct [data-kct]')?.focus({preventScroll:true})}});
 ksync()}
R.khoa=async sec=>{
 if(!$('#k-kpi')){head('fa-clinic-medical','Điều hành khoa','Phân công nhân sự · máy móc · chỉ tiêu khoa VLTL – PHCN','<button type="button" class="btn btn-primary no-print" id="k-ab"><i class="fas fa-robot"></i> Trợ lý AI</button>');buildMenu();
  view.innerHTML=khoaHTML();kbind();if(KH.base){kbuild();await kload()}else await kload()}
 if(entitySearch&&entitySearch.kind==='khoa'){const search=entitySearch.value;entitySearch=null;ksearch(search)}
 if(sec)setTimeout(()=>kscroll(sec),120)};
/* ---------- Trang chi tiết khi bấm từng ô: Có mặt / Vắng / Tại giường / Máy / Bảo trì / Trễ-sớm ---------- */
const KTITLES={present:['Có mặt','fa-user-check'],absent:['Vắng','fa-user-times'],bed:['Tại giường','fa-bed'],machines:['Máy hoạt động','fa-cogs'],repair:['Bảo trì / Hỏng','fa-tools'],late:['Trễ / Sớm','fa-clock']};
const ksortP=(a,b)=>(KORD[a.title]??3)-(KORD[b.title]??3)||a.name.localeCompare(b.name,'vi');
const ktel=p=>p.phone?`<a href="tel:${esc(String(p.phone).replace(/[^\d+]/g,''))}">${esc(p.phone)}</a>`:'<span class="text-muted">—</span>';
const kth=a=>`<thead><tr>${a.map(x=>`<th>${x}</th>`).join('')}</tr></thead>`;
function ktool(kind){const withS=kind==='present'||kind==='absent';
 return `<div class="card no-print"><div class="card-body d-flex flex-wrap align-items-center" style="gap:8px">
  <button type="button" class="btn btn-soft" data-kd="-1" aria-label="Ngày trước"><i class="fas fa-chevron-left"></i></button>
  <input type="date" class="form-control" style="width:auto" id="k-d" value="${KH.view.iso}" aria-label="Chọn ngày">
  <button type="button" class="btn btn-soft" data-kd="1" aria-label="Ngày sau"><i class="fas fa-chevron-right"></i></button>
  <button type="button" class="btn btn-soft" id="k-today">Hôm nay</button>
  ${withS?`<div class="btn-group" role="group" aria-label="Chọn buổi"><button type="button" class="btn ${KH.view.s==='Sáng'?'btn-primary':'btn-soft'}" data-ks="Sáng">Sáng</button><button type="button" class="btn ${KH.view.s==='Chiều'?'btn-primary':'btn-soft'}" data-ks="Chiều">Chiều</button></div>`:''}
  <span class="text-muted">${kWeekday(KH.view.iso)} ${kdmy(KH.view.iso)}${withS?' · buổi '+KH.view.s:''}</span></div></div>`}
function kpeopleTable(L,extra){return `<div class="ov"><table class="tbl cards">${kth(['STT','Họ và tên','Chức danh','Phòng'].concat(extra?extra.map(e=>e[0]):['Số điện thoại']))}<tbody>${L.map((p,i)=>`<tr class="click" data-code="${esc(p.code)}"><td data-l="STT">${i+1}</td><td data-l="Họ và tên"><span class="av-sm">${esc(initials(p.name))}</span><b>${esc((p.title?p.title+' ':'')+p.name)}</b></td><td data-l="Chức danh">${esc(p.titleFull||'—')}</td><td data-l="Phòng">${esc((p.room||p.home||'—').replace('Phòng ','P.'))}${p.status==='Luân chuyển'?' <small class="text-muted">(từ '+esc(p.home.replace('Phòng ','P.'))+')</small>':''}</td>${extra?extra.map(e=>`<td data-l="${e[0]}">${e[1](p)}</td>`).join(''):`<td data-l="Số điện thoại">${ktel(p)}</td>`}</tr>`).join('')||'<tr><td colspan="5" class="text-muted">Không có ai.</td></tr>'}</tbody></table></div>`}
function kmachRoom(m){return m.room.replace('Phòng ','P.')+(m.sub?' ('+m.sub+')':'')}
function klateSummary(){const B=KH.base;if(!B.hasLate)return '<div class="card"><div class="card-body text-muted">Chưa có sheet VÀO TRỄ RA SỚM.</div></div>';
 const years=[...new Set(B.late.map(x=>x.iso.slice(0,4)).concat([KH.view.iso.slice(0,4)]))].sort(),yr=String(KH.lateYear||KH.view.iso.slice(0,4)),lim=B.lateLimit||3,by={};
 B.late.filter(x=>x.iso.slice(0,4)===yr).forEach(x=>{const q=Math.ceil(+x.iso.slice(5,7)/3)-1,o=by[x.code]||(by[x.code]=[[],[],[],[]]);o[q].push(x)});
 const rows=Object.keys(by).map(code=>{const p=B.staff.find(s=>s.code===code);return{code,name:p?(p.title?KTT[p.title]+' ':'')+p.name:code,q:by[code],tot:by[code].reduce((s,a)=>s+a.length,0)}}).sort((a,b)=>b.tot-a.tot||a.name.localeCompare(b.name,'vi'));
 const cell=a=>a.length?`<span class="k-bc ${a.length>lim?'bad':a.length===lim?'warn':'ok'}">${a.length}/${lim}</span><div class="k-dates">${a.slice().sort((x,y)=>x.iso<y.iso?-1:1).map(x=>`<span title="${esc(x.kind)}">${x.iso.slice(8,10)}/${x.iso.slice(5,7)}</span>`).join(', ')}</div>`:'<span class="text-muted">—</span>';
 return `<div class="card"><div class="card-header"><span>Tổng hợp vào trễ / ra sớm 1h năm ${yr} <small class="text-muted font-weight-normal">(hạn mức ${lim} lần/quý)</small></span><select id="k-y" class="form-control form-control-sm" style="width:auto" aria-label="Chọn năm">${years.map(y=>`<option ${y===yr?'selected':''}>${y}</option>`).join('')}</select></div>
  <div class="ov"><table class="tbl cards">${kth(['Nhân viên','Quý I','Quý II','Quý III','Quý IV','Cả năm'])}<tbody>${rows.map(r=>`<tr class="click" data-code="${esc(r.code)}"><td data-l="Nhân viên"><b>${esc(r.name)}</b></td>${r.q.map((a,i)=>`<td data-l="Quý ${['I','II','III','IV'][i]}">${cell(a)}</td>`).join('')}<td data-l="Cả năm"><b>${r.tot}</b> lần</td></tr>`).join('')||'<tr><td colspan="6" class="text-muted">Chưa có ai xin vào trễ / ra sớm trong năm '+yr+'.</td></tr>'}</tbody></table></div>
  <div class="card-body text-muted small">Bấm vào dòng để xem chi tiết nhân viên. Ngày hiển thị dạng ngày/tháng; rê chuột vào ngày để xem nội dung.</div></div>`}
function kdraw(kind){const T=KTITLES[kind],B=KH.base;KH.d=kcompute(B,KH.view.iso,KH.view.s);const D=KH.d;let body='';
 if(kind==='present'){const L=D.people.filter(p=>p.status==='Có mặt'||p.status==='Luân chuyển').sort(ksortP);
  body=`<div class="card"><div class="card-header"><span>Có mặt <span class="badge badge-pill bg-ok">${L.length}</span></span></div>${kpeopleTable(L)}</div>`}
 else if(kind==='absent'){const L=D.people.filter(p=>p.status!=='Có mặt'&&p.status!=='Luân chuyển').sort(ksortP);
  body=`<div class="card"><div class="card-header"><span>Vắng ${kdmy(D.iso)} · buổi ${D.session} <span class="badge badge-pill bg-mut">${L.length}</span></span></div>${kpeopleTable(L,[['Tình trạng',p=>`<span class="badge badge-pill bg-mut">${esc(p.status)}</span>`],['Lý do / ghi chú',p=>esc(p.reason||'—')]])}</div>`}
 else if(kind==='bed'){const b=D.bed;
  if(b===null)body='<div class="alert alert-primary">Chưa có sheet TẠI GIƯỜNG.</div>';
  else if(!b.found)body=`<div class="alert alert-primary">Chưa có phân công tại giường ngày ${kdmy(D.iso)}. Dùng “Trợ lý AI” ở trang Điều hành khoa và dán tin nhắn của Trưởng khoa.</div>`;
  else body=`<div class="card"><div class="card-header"><span>Phân công tại giường ${kdmy(D.iso)}</span></div><div class="ov"><table class="tbl cards">${kth(['Buổi','Người đi tại giường','Chức danh','Phòng biên chế','Số điện thoại','Số phiếu','Số BN'])}<tbody>${[['Sáng',b.sang],['Chiều',b.chieu]].map(a=>{const x=a[1],p=D.people.find(pp=>pp.code===x.code);
   return `<tr${p?` class="click" data-code="${esc(p.code)}"`:''}><td data-l="Buổi"><b>${a[0]}</b></td><td data-l="Người">${p?`<b>${esc((p.title?p.title+' ':'')+p.name)}</b>`:esc(x.code||'Chưa phân công')}</td><td data-l="Chức danh">${esc(p?p.titleFull||'—':'—')}</td><td data-l="Phòng">${esc(p?p.home.replace('Phòng ','P.'):'—')}</td><td data-l="SĐT">${p?ktel(p):'—'}</td><td data-l="Số phiếu">${x.phieu!=null?x.phieu:'—'}</td><td data-l="Số BN">${x.bn!=null?x.bn:'—'}</td></tr>`}).join('')}</tbody></table></div></div>`}
 else if(kind==='machines'){const act=D.machines.filter(m=>m.status==='Hoạt động'),order=(D.rooms||[]).concat([...new Set(act.map(m=>m.room))].filter(r=>!(D.rooms||[]).includes(r))),tot=act.reduce((s,m)=>s+m.qty,0);
  body=`<div class="card"><div class="card-header"><span>Máy đang hoạt động <span class="badge badge-pill bg-ok">${tot} máy</span></span></div><div class="ov"><table class="tbl cards">${kth(['Phòng','Các máy trong phòng','Số máy'])}<tbody>${order.map(r=>{const ms=act.filter(m=>m.room===r);if(!ms.length)return'';
   return `<tr><td data-l="Phòng"><b>${esc(r.replace('Phòng ','P.'))}</b></td><td data-l="Các máy">${ms.map(m=>`<span class="k-m1" title="${esc([m.code,m.note].filter(Boolean).join(' · '))}">${esc(m.name)}${m.qty>1?' ×'+m.qty:''}${m.sub?' <small class="text-muted">('+m.sub+')</small>':''}</span>`).join('')}</td><td data-l="Số máy"><b>${ms.reduce((s,m)=>s+m.qty,0)}</b></td></tr>`}).join('')||'<tr><td colspan="3" class="text-muted">Chưa có máy nào.</td></tr>'}</tbody></table></div></div>`}
 else if(kind==='repair'){const bad=D.machines.filter(m=>m.status!=='Hoạt động'),tot=bad.reduce((s,m)=>s+m.qty,0);
  body=`<div class="card"><div class="card-header"><span>Máy đang bảo trì / hỏng <span class="badge badge-pill bg-mut">${tot} máy</span></span></div><div class="ov"><table class="tbl cards">${kth(['Phòng','Tên máy','Mã','SL','Tình trạng','Ghi chú / cảnh báo'])}<tbody>${bad.map(m=>`<tr><td data-l="Phòng">${esc(kmachRoom(m))}</td><td data-l="Tên máy"><b>${esc(m.name)}</b></td><td data-l="Mã">${esc(m.code)}</td><td data-l="SL">${m.qty}</td><td data-l="Tình trạng"><span class="k-m1 ${m.status==='Hỏng'?'bad':'warn'}">${esc(m.status)}</span></td><td data-l="Ghi chú">${esc([m.warn,m.note].filter(Boolean).join(' · ')||'—')}</td></tr>`).join('')||'<tr><td colspan="6" class="text-muted">Không có máy nào đang bảo trì hoặc hỏng.</td></tr>'}</tbody></table></div></div>`}
 else if(kind==='late'){const L=D.late;
  body=(L===null?'<div class="alert alert-primary">Chưa có sheet VÀO TRỄ RA SỚM.</div>':`<div class="card"><div class="card-header"><span>Xin vào trễ / ra sớm 1h ngày ${kdmy(D.iso)} <span class="badge badge-pill bg-mut">${L.length}</span></span></div><div class="ov"><table class="tbl cards">${kth(['STT','Nhân viên','Nội dung','Lần thứ trong quý','Ghi chú'])}<tbody>${L.map((x,i)=>{const p=B.staff.find(s=>s.code===x.code);return `<tr class="click" data-code="${esc(x.code)}"><td data-l="STT">${i+1}</td><td data-l="Nhân viên"><b>${esc(p?(p.title?KTT[p.title]+' ':'')+p.name:x.code)}</b></td><td data-l="Nội dung">${esc(x.kind)}</td><td data-l="Lần">${x.n}/${x.lim} ${x.over?'<b class="text-danger">⚠ vượt</b>':''}</td><td data-l="Ghi chú">${esc(x.note||'—')}</td></tr>`}).join('')||'<tr><td colspan="5" class="text-muted">Không có ai xin vào trễ / ra sớm trong ngày này.</td></tr>'}</tbody></table></div></div>`)+klateSummary()}
 const tools=(kind==='machines'||kind==='repair')?'':ktool(kind);
 view.innerHTML=crumb('<a class="btn btn-soft" href="#/khoa">Điều hành khoa</a>')+tools+body+`<p class="text-muted small">Cập nhật lúc ${esc(B.updated)}</p>`;
 const redo=()=>kdraw(kind),setD=v=>{if(v){KH.view.iso=v;redo()}};
 const di=$('#k-d');if(di)di.onchange=e=>setD(e.target.value);
 $$('[data-kd]',view).forEach(b=>b.onclick=()=>{const d=new Date(KH.view.iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+(+b.dataset.kd));setD(d.toISOString().slice(0,10))});
 const td=$('#k-today');if(td)td.onclick=()=>{KH.view.iso=kToday();KH.view.s=kSes();redo()};
 $$('[data-ks]',view).forEach(b=>b.onclick=()=>{KH.view.s=b.dataset.ks;redo()});
 const ys=$('#k-y');if(ys)ys.onchange=e=>{KH.lateYear=+e.target.value;redo()}}
R.khoaList=async kind=>{const T=KTITLES[kind];if(!T)return location.hash='#/khoa';
 head(T[1],T[0],'Điều hành khoa');buildMenu();
 if(!KH.base){view.innerHTML=skeleton();const ok=await kload();if(!ok||!KH.base){view.innerHTML=crumb()+'<div class="alert alert-danger">Chưa tải được dữ liệu khoa.<br><button class="btn btn-primary mt-2" id="k-retry">Thử lại</button></div>';$('#k-retry').onclick=()=>R.khoaList(kind);return}}
 kdraw(kind)};
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-code]');if(t&&KH.base&&KH.d&&ROLE&&ROLE!=='hv'&&/^#\/khoa/.test(location.hash))kshowPerson(t.getAttribute('data-code'))});
setInterval(()=>{if(ROLE&&ROLE!=='hv'&&!document.hidden&&/^#\/khoa/.test(location.hash)&&!document.querySelector('.md'))kload()},300000);
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches&&e.target.matches('tr.click[data-code]')){kshowPerson(e.target.getAttribute('data-code'))}});
/* ===================== HẾT ĐIỀU HÀNH KHOA ===================== */

/* ===== Router (hash) — #/doituong/1, #/thi/1/0 … ===== */
function showErr(e){console.error(e);view.innerHTML=`<div class="alert alert-danger"><b>Lỗi hiển thị:</b> ${esc(e&&e.message||e)}<br><small>Nhấn Ctrl+F5 để tải lại. Nếu vẫn lỗi, chụp dòng này gửi người phát triển.</small></div>`}
function route(){const h=location.hash.replace(/^#\/?/,''),[path,qs]=h.split('?'),[p0,a,b]=path.split('/'),n=v=>v===undefined?0:+v;
 if(!ROLE){showLogin();return}
 clearKSearch();
 const p=p0==='quantri'?'daotao':p0;
 if(!allowed(p)){toast('Bạn không có quyền vào trang này',1);location.hash=ROLE==='hv'?'#/':'#/khoa';return}
 if(p===''&&ROLE!=='hv'){location.hash='#/khoa';return}
 const m={'':()=>R.home(),noiquy:()=>R.rules(),phanphong:()=>R.rooms(),doituong:()=>R.subj(n(a)),kythuat:()=>R.tech(n(a),0,qs&&decodeURIComponent(qs.replace(/^q=/,''))),bangkiem:()=>R.bk(n(a)),ontap:()=>R.rev(n(a)),thi:()=>R.exam(n(a),n(b)),khoa:()=>a==='ds'?R.khoaList(b):R.khoa(a),daotao:()=>a==='ds'?R.stuList(b):R.admin(a),nghiphep:()=>R.leave(),diemdanh:()=>R.attend()};
 if(S.tm&&S.hash){if(location.hash===S.hash)return;if(!confirm('Bạn đang làm bài thi. Rời trang sẽ MẤT bài làm hiện tại và không được nộp. Bạn có chắc muốn rời?')){location.hash=S.hash;return}window.onbeforeunload=null}
 clearInterval(S.tm);S.tm=0;S.hash='';clearInterval(RTP);document.body.classList.remove('open');if(!(p==='khoa'&&a&&a!=='ds'))window.scrollTo(0,0);
 buildMenu();const cur=p==='khoa'?'#/khoa/'+((a&&a!=='ds')?a:'tong-quan'):p==='daotao'?'#/daotao'+((a&&a!=='ds')?'/'+a:''):'#/'+p+(p==='doituong'?'/'+a:'');$$('#menu a').forEach(x=>x.classList.toggle('on',x.dataset.h===cur));
 try{Promise.resolve((m[p]||m[''])()).catch(showErr)}catch(e){showErr(e)}view.focus({preventScroll:true})}

addEventListener('hashchange',route);

/* ===== Khởi động: đăng nhập → tải dữ liệu → hiển thị ===== */
function startApp(){pull().catch(()=>{}).finally(()=>{HC.done=true;if(ROLE&&!S.tm&&!/^#\/(thi|khoa)/.test(location.hash))(/^#?\/?$/.test(location.hash)?homeChartRefresh():route());flush();flushLeaves();bellUpdate()})}
initLogin();route();if(ROLE)startApp();
setInterval(()=>{if(ROLE&&document.visibilityState==='visible'&&OK&&!S.tm&&!DRAG&&Date.now()>RM_LOCK&&!document.querySelector('.md')&&/^#\/(doituong|phanphong)/.test(location.hash)){
 const sig=()=>JSON.stringify([open,ROOMS2,META,students.length]),b0=sig(),ae=document.activeElement;   // chỉ vẽ lại khi dữ liệu THỰC SỰ đổi, giữ vị trí cuộn, không ngắt lúc đang gõ
 api({action:'config'}).then(v=>{if(v.error)return;applyCfg(v);if(sig()!==b0&&!(ae&&/INPUT|TEXTAREA|SELECT/.test(ae.tagName)&&document.activeElement===ae)){const y=scrollY;route();scrollTo(0,y)}}).catch(()=>{})}},30000);
})();
