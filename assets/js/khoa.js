/* Điều hành khoa – gọi API Apps Script (map), vẽ trong shell đào tạo */
(() => {
  'use strict';
  const API_URL = 'https://script.google.com/macros/s/AKfycbz1iD18hCu4NySf6-9RsHQV79R2cmHUsw4trWKZHL9B0Vebq2xiw6FcfNiAjOxYYMYV3g/exec';
  const X = () => window.VLTLX;
  const esc = s => X().esc(s);
  const $ = id => document.getElementById(id);
  const F2 = [
    { k: 'Phòng 201-202', a: 'a201', l: 'P.201 - 202' },
    { k: 'Phòng 204-206', a: 'a204', l: 'P.204 · 206' },
    { k: 'Phòng 200', a: 'a200', l: 'P.200' },
    { k: 'Phòng 208-209', a: 'a208', l: 'P.208 - 209' },
    { k: 'Phòng 207A', a: 'a207a', l: 'P.207A' },
    { k: 'Phòng 207B', a: 'a207b', l: 'P.207B' }
  ];
  const F6 = [
    { k: 'Phòng 6.213-6.216', sub: '6.216', l: 'P.6.216' },
    { k: 'Phòng 6.215', l: 'P.6.215' },
    { k: 'Phòng 6.214', l: 'P.6.214' },
    { k: 'Phòng 6.213-6.216', sub: '6.213', l: 'P.6.213', noStaff: true }
  ];
  const ORD = { BS: 0, 'ĐD': 1, CN: 2 };
  const TT = { 'Bác sĩ': 'BS', 'Cử nhân': 'CN', 'Điều dưỡng': 'ĐD', 'KTV VLTL': 'KTV', 'Hộ lý': 'HL' };
  const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const pad = n => String(n).padStart(2, '0');
  const todayIso = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const dmy = i => i.split('-').reverse().join('/');
  const nf = n => Math.round(Number(n) || 0).toLocaleString('vi-VN');
  const pc = x => ((Number(x) || 0) * 100).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  let BASE = null, pin = '', ai = false, pending = null;
  let view = { iso: todayIso(), s: new Date().getHours() < 12 ? 'Sáng' : 'Chiều' };
  let D = null, sec = 'tong-quan';

  async function call(action, payload) {
    const body = Object.assign({ action }, payload || {});
    const res = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch (e) { throw new Error('API điều hành khoa không trả JSON. Hãy Deploy lại Map.gs (Anyone).'); }
    if (!json.ok) throw new Error(json.error || 'Lỗi server');
    return json.data;
  }
  function qOf(iso) { return 'Q' + Math.ceil(+iso.slice(5, 7) / 3) + '/' + iso.slice(0, 4); }
  function lateInfo(B, iso) {
    if (!B.hasLate) return null;
    const lim = B.lateLimit || 3, cnt = {}, out = [];
    B.late.map((x, i) => ({ x, i })).sort((a, b) => (a.x.iso < b.x.iso ? -1 : a.x.iso > b.x.iso ? 1 : a.i - b.i)).forEach(o => {
      const x = o.x, k = x.code + '|' + qOf(x.iso);
      cnt[k] = (cnt[k] || 0) + 1;
      if (x.iso === iso) out.push({ code: x.code, kind: x.kind, note: x.note, q: qOf(x.iso), n: cnt[k], lim, over: cnt[k] > lim });
    });
    return out;
  }
  function compute(B, iso, session) {
    const wd = WD[new Date(iso + 'T00:00:00Z').getUTCDay()];
    const bed = B.hasBed ? B.bedByDate[iso] || { found: false } : null;
    const tgCode = bed && bed.found ? (session === 'Sáng' ? bed.sang : bed.chieu).code : '';
    const people = B.staff.map(p => {
      let hit = null;
      B.moves.forEach(m => {
        if (m.code !== p.code || m.from > iso || (m.to && m.to < iso)) return;
        if (m.session !== 'Cả ngày' && m.session !== session) return;
        if (m.days && m.days.indexOf(wd) < 0) return;
        hit = m;
      });
      const o = { code: p.code, name: p.name, title: TT[p.title] || '', fullTitle: p.title, phone: p.phone, home: p.room, room: p.room, status: 'Có mặt', reason: '', note: p.note, tg: !!tgCode && p.code === tgCode };
      if (hit) {
        o.reason = hit.note;
        if (hit.type === 'Luân chuyển' && hit.roomTo) { o.room = hit.roomTo; o.status = 'Luân chuyển'; }
        else if (hit.type) { o.room = null; o.status = hit.type; }
      }
      return o;
    });
    return { iso, session, people, machines: B.machines, bed, late: lateInfo(B, iso), target: B.target, updated: B.updated, rooms: B.rooms };
  }
  function cls(p, g) {
    return 'badge-pill-role ' + (g ? 'ghost' : (ORD[p.title] !== undefined ? p.title : p.title ? 'ot' : '')) + (p.status === 'Luân chuyển' && !g ? ' in' : '');
  }
  function chip(p, g) {
    const tag = g ? `<i>${p.room ? '→ ' + esc(p.room.replace('Phòng ', 'P.')) : esc(p.status.toLowerCase())}</i>` : p.tg ? ' <span title="Đi tại giường">🛏</span>' : '';
    return `<span class="${cls(p, g)}" data-code="${esc(p.code)}" title="${esc(p.reason || p.note || '')}">${esc((p.title ? p.title + ' ' : '') + p.name)}${tag}</span>`;
  }
  function card(def) {
    const key = def.k;
    const inRoom = key && !def.noStaff ? D.people.filter(p => p.room === key) : [];
    const ghosts = key && !def.noStaff ? D.people.filter(p => p.home === key && p.room !== key) : [];
    const ms = key ? D.machines.filter(m => m.room === key && (!def.sub || (def.sub === '6.213' ? m.sub === '6.213' : m.sub !== '6.213'))) : [];
    const sort = (a, b) => (ORD[a.title] ?? 3) - (ORD[b.title] ?? 3) || a.name.localeCompare(b.name, 'vi');
    const mch = m => {
      const w = m.warn && /quá|sắp/i.test(m.warn);
      const c = m.status === 'Hoạt động' ? (w ? 'warn' : '') : m.status === 'Đang bảo trì' ? 'warn' : m.status === 'Hỏng' ? 'bad' : 'off';
      return `<span class="m1 ${c}" title="${esc([m.status, m.warn, m.note].filter(Boolean).join(' · '))}">${esc(m.name)}${m.qty > 1 ? ' ×' + m.qty : ''}</span>`;
    };
    const total = ms.reduce((s, m) => s + m.qty, 0);
    const staffHtml = def.noStaff ? '<span class="none">Nhân sự dùng chung với P.6.216</span>' : (inRoom.sort(sort).map(p => chip(p)).join('') + ghosts.sort(sort).map(p => chip(p, 1)).join('') || '<span class="none">Không có ai</span>');
    return `<div class="room-card" ${def.a ? `style="grid-area:${def.a}"` : ''}><div class="rh"><b>${esc(def.l)}</b><span>${def.noStaff ? '' : inRoom.length + ' người'}${total ? ' · ' + total + ' máy' : ''}</span></div><div class="rb">${staffHtml}</div>${ms.length ? `<div class="rb m">${ms.map(mch).join('')}</div>` : ''}</div>`;
  }
  const bar = p => `<div class="bar"><i style="width:${Math.min(100, (Number(p) || 0) * 100)}%"></i><span>${pc(p)}</span></div>`;

  function absentOn(iso) {
    const c = compute(BASE, iso, view.s);
    return c.people.filter(p => p.status !== 'Có mặt' && p.status !== 'Luân chuyển');
  }

  function draw() {
    if (!BASE) return;
    D = compute(BASE, view.iso, view.s);
    const here = D.people.filter(p => p.status === 'Có mặt' || p.status === 'Luân chuyển');
    const gone = D.people.filter(p => p.status !== 'Có mặt' && p.status !== 'Luân chuyển');
    const mOk = D.machines.filter(m => m.status === 'Hoạt động').reduce((s, m) => s + m.qty, 0);
    const mBad = D.machines.filter(m => m.status !== 'Hoạt động').reduce((s, m) => s + m.qty, 0);
    const bedCode = D.bed && D.bed.found ? (view.s === 'Sáng' ? D.bed.sang : D.bed.chieu).code : '';
    const lateN = D.late ? D.late.length : 0;
    const kpis = [
      { id: 'present', c: 'success', icon: 'fa-user-check', n: here.length, l: 'Có mặt' },
      { id: 'vang', c: 'danger', icon: 'fa-user-times', n: gone.length, l: 'Vắng' },
      { id: 'bed', c: 'info', icon: 'fa-bed', n: bedCode ? 1 : 0, l: 'Tại giường' },
      { id: 'may', c: 'success', icon: 'fa-cogs', n: mOk, l: 'Máy hoạt động' },
      { id: 'hong', c: 'warning', icon: 'fa-tools', n: mBad, l: 'Bảo trì / hỏng' },
      { id: 'tre', c: lateN > 2 ? 'danger' : 'primary', icon: 'fa-clock', n: lateN, l: 'Trễ / sớm hôm nay' }
    ];
    const kpi = kpis.map(k => `<button type="button" class="card widget kpi-hit" data-k="${k.id}"><div class="wi s-${k.c === 'success' ? 'ok' : k.c === 'danger' ? 'no' : k.c === 'warning' ? 'wa' : k.c === 'info' ? 'in' : 'pr'}"><i class="fas ${k.icon}"></i></div><div><div class="wn">${k.n}</div><div class="wl">${k.l}</div></div></button>`).join('');
    const abs = gone.length ? gone.map(p => `<span class="badge-pill-role" data-code="${esc(p.code)}">${esc((p.title ? p.title + ' ' : '') + p.name)} · ${esc(p.status)}</span>`).join('') : '<span class="none">Không ai vắng</span>';
    const late = D.late === null ? '<span class="none">Chưa có sheet VÀO TRỄ RA SỚM.</span>' : (D.late.length ? D.late.map(x => {
      const p = BASE.staff.find(s => s.code === x.code);
      const nm = p ? ((TT[p.title] ? TT[p.title] + ' ' : '') + p.name) : x.code;
      return `<span class="badge-pill-role" data-code="${esc(x.code)}">${esc(nm)} · ${esc(x.kind)} <b>${x.n}/${x.lim}</b></span>`;
    }).join('') : '<span class="none">Không có ai xin vào trễ / ra sớm trong ngày này</span>');
    const t = D.target;
    const ct = !t ? '<span class="none">Chưa có sheet CHỈ TIÊU.</span>' : `<button type="button" class="btn btn-soft btn-block text-left mb-2" id="tgTog"><i class="fas fa-chart-line"></i> Chỉ tiêu quý ${esc(t.quy)}/${esc(t.nam)} – ${esc(t.monthLabel || '')} <span class="float-right">${pc(t.q && t.q.pl100)}</span></button><div id="tgBox" hidden class="row"><div class="col-md-6">${ctBlock('QUÝ ' + t.quy, t.q)}</div><div class="col-md-6">${ctBlock(t.monthLabel || 'Tháng', t.m)}</div></div>`;
    const known = new Set([...F2, ...F6].map(x => x.k));
    const extra = (D.rooms || []).filter(r => !known.has(r));
    const rooms = `<h5 class="text-muted text-uppercase mb-2" style="font-size:.8rem">Khu N4</h5><div class="f2 mb-3">${F2.map(card).join('')}<div class="hall">HÀNH LANG</div></div><h5 class="text-muted text-uppercase mb-2" style="font-size:.8rem">Khu N6</h5><div class="f6 mb-3">${F6.map(card).join('')}</div>` + (extra.length ? `<div class="fx">${extra.map(r => card({ k: r, l: r.replace('Phòng ', 'P.') })).join('')}</div>` : '');
    const bed = renderBed();
    const show = id => sec === 'tong-quan' || sec === id ? '' : 'hidden';
    X().head('fa-clinic-medical', 'Điều hành khoa', 'Nhân sự · máy móc · chỉ tiêu · ' + dmy(view.iso) + ' · ' + view.s);
    X().view.innerHTML = `<div class="d-flex flex-wrap mb-3" style="gap:8px">
      <input type="date" class="form-control" style="max-width:180px" id="kd" value="${view.iso}">
      <div class="btn-group"><button class="btn ${view.s === 'Sáng' ? 'btn-primary' : 'btn-soft'}" id="ks">Sáng</button><button class="btn ${view.s === 'Chiều' ? 'btn-primary' : 'btn-soft'}" id="kc">Chiều</button></div>
      <button class="btn btn-soft" id="ktoday">Hôm nay</button>
      <input class="form-control" style="max-width:220px" id="kq" placeholder="Tìm người / máy" value="">
      <button class="btn btn-primary ml-auto" id="kai"><i class="fas fa-robot"></i> Trợ lý AI</button>
    </div>
    <div id="sec-tong" ${show('tong-quan')}><div class="row mb-3">${kpi}</div></div>
    <div class="card mb-3" id="sec-vang" ${show('vang')}><div class="card-header">Vắng trong buổi đang xem</div><div class="card-body">${abs}</div></div>
    <div class="card mb-3" id="sec-tre" ${show('tre')}><div class="card-header">Vào trễ / ra sớm</div><div class="card-body">${late}</div></div>
    <div class="card mb-3" id="sec-chitieu" ${show('chitieu')}><div class="card-body">${ct}</div></div>
    <div id="sec-sodo" ${show('sodo')}>${rooms}<h5 class="text-muted text-uppercase mt-3" style="font-size:.8rem">Tại giường <small id="kbd"></small></h5><div class="bed-grid">${bed}</div></div>
    <div class="card mt-3" id="kaibar" ${ai ? '' : 'hidden'}><div class="card-header">Trợ lý AI – nhập lệnh tiếng Việt</div><div class="card-body"><textarea id="kcmd" class="form-control" rows="3" placeholder="VD: Quyến nghỉ phép chiều mai"></textarea><div class="mt-2"><button class="btn btn-primary" id="kparse">Phân tích</button> <button class="btn btn-soft" id="kundo">Hoàn tác</button></div><div id="kres" class="mt-2"></div></div></div>
    <p class="text-muted small mt-2">Cập nhật ${esc(BASE.updated || '')}</p>
    <div id="kdetail"></div>`;
    bind();
  }
  function ctBlock(title, b) {
    if (!b) return '';
    return `<div class="card"><div class="card-header">${esc(title)}</div><div class="card-body"><table class="tbl"><tr><td>Ngày làm việc</td><td>${nf(b.days)}</td></tr><tr><td>Lượt 100%</td><td>${nf(b.l100)}</td></tr><tr><td>Đã thực hiện</td><td><b>${nf(b.luot)}</b></td></tr><tr><td colspan="2">${bar(b.pl100)}</td></tr><tr><td>Doanh thu 100%</td><td>${nf(b.d100)}</td></tr><tr><td>Đã thu</td><td><b>${nf(b.dt)}</b></td></tr><tr><td colspan="2">${bar(b.pd100)}</td></tr></table></div></div>`;
  }
  function renderBed() {
    const b = D.bed;
    if (b === null) return '<span class="none">Chưa có sheet TẠI GIƯỜNG.</span>';
    if (!b.found) return '<span class="none">Chưa phân công tại giường ngày ' + dmy(D.iso) + '.</span>';
    return [['Sáng', b.sang], ['Chiều', b.chieu]].map(a => {
      const x = a[1], p = D.people.find(pp => pp.code === x.code);
      const who = p ? esc((p.title ? p.title + ' ' : '') + p.name) : (x.code || 'Chưa phân công');
      return `<div class="room-card"><div class="rh"><b>${a[0]}</b><span>${x.phieu != null ? x.phieu + ' phiếu' : ''} ${x.bn != null ? '· ' + x.bn + ' BN' : ''}</span></div><div class="rb">${who}</div></div>`;
    }).join('');
  }
  function panel(html) {
    const d = $('kdetail');
    d.innerHTML = `<div class="card"><div class="card-header d-flex">Chi tiết <button class="btn btn-soft btn-sm ml-auto" id="kclose">Đóng</button></div><div class="card-body">${html}</div></div>`;
    $('kclose').onclick = () => { d.innerHTML = ''; };
    d.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function openKpi(id) {
    if (id === 'present') {
      const rows = D.people.filter(p => p.status === 'Có mặt' || p.status === 'Luân chuyển');
      panel(`<table class="tbl cards"><thead><tr><th>Họ tên</th><th>Chức danh</th><th>Điện thoại</th><th>Phòng</th></tr></thead><tbody>${rows.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.fullTitle || p.title)}</td><td>${p.phone ? `<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : '—'}</td><td>${esc(p.room || '')}</td></tr>`).join('')}</tbody></table>`);
    } else if (id === 'vang') {
      const box = iso => absentOn(iso).map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.fullTitle || '')}</td><td>${esc(p.status)}</td><td>${esc(p.reason || '')}</td></tr>`).join('') || '<tr><td colspan="4">Không ai vắng</td></tr>';
      panel(`<label>Ngày</label><input type="date" id="kvdate" class="form-control mb-2" value="${view.iso}" style="max-width:200px"><table class="tbl" id="kvtab"><thead><tr><th>Họ tên</th><th>Chức danh</th><th>Trạng thái</th><th>Lý do</th></tr></thead><tbody>${box(view.iso)}</tbody></table>`);
      $('kvdate').onchange = e => { $('kvtab').querySelector('tbody').innerHTML = box(e.target.value); };
    } else if (id === 'bed') {
      const list = iso => {
        const b = BASE.bedByDate[iso];
        if (!b) return '<p class="text-muted">Không có phân công ngày này.</p>';
        const who = code => { const p = BASE.staff.find(s => s.code === code); return p ? esc(p.name) : esc(code || '—'); };
        return `<p><b>Sáng:</b> ${who(b.sang.code)} · ${b.sang.phieu || 0} phiếu</p><p><b>Chiều:</b> ${who(b.chieu.code)} · ${b.chieu.phieu || 0} phiếu</p>`;
      };
      panel(`<input type="date" id="kbdate" class="form-control mb-2" value="${view.iso}" style="max-width:200px"><div id="kbbox">${list(view.iso)}</div>`);
      $('kbdate').onchange = e => { $('kbbox').innerHTML = list(e.target.value); };
    } else if (id === 'may' || id === 'hong') {
      const rooms = {};
      D.machines.filter(m => id === 'may' ? m.status === 'Hoạt động' : m.status !== 'Hoạt động').forEach(m => { (rooms[m.room] = rooms[m.room] || []).push(m); });
      panel(`<table class="tbl"><thead><tr><th>Phòng</th><th>Máy</th></tr></thead><tbody>${Object.keys(rooms).map(r => `<tr><td>${esc(r)}</td><td>${rooms[r].map(m => esc(m.name) + (m.qty > 1 ? ' ×' + m.qty : '') + ' (' + esc(m.status) + ')').join(', ')}</td></tr>`).join('') || '<tr><td colspan="2">Không có</td></tr>'}</tbody></table>`);
    } else if (id === 'tre') {
      const by = {};
      (BASE.late || []).forEach(x => {
        const p = BASE.staff.find(s => s.code === x.code);
        const nm = p ? p.name : x.code;
        const q = qOf(x.iso), y = x.iso.slice(0, 4);
        const o = by[x.code] || (by[x.code] = { nm, n: 0, qs: {}, y: {} });
        o.n++; (o.qs[q] = o.qs[q] || []).push(dmy(x.iso)); (o.y[y] = o.y[y] || 0); o.y[y]++;
      });
      const today = (D.late || []).map(x => { const p = BASE.staff.find(s => s.code === x.code); return `<li>${esc(p ? p.name : x.code)} – ${esc(x.kind)}</li>`; }).join('') || '<li>Không có hôm nay</li>';
      const rows = Object.values(by).map(o => `<tr><td>${esc(o.nm)}</td><td>${o.n}</td><td>${Object.keys(o.qs).map(q => esc(q) + ': ' + o.qs[q].join(', ')).join('<br>')}</td><td>${Object.keys(o.y).map(y => y + ': ' + o.y[y]).join(', ')}</td></tr>`).join('');
      panel(`<h6>Hôm nay</h6><ul>${today}</ul><h6>Tổng hợp</h6><div class="ov"><table class="tbl"><thead><tr><th>Nhân viên</th><th>Tổng lần</th><th>Theo quý</th><th>Theo năm</th></tr></thead><tbody>${rows || '<tr><td colspan="4">Chưa có dữ liệu</td></tr>'}</tbody></table></div>`);
    }
  }
  function bind() {
    $('kd').onchange = e => { view.iso = e.target.value; location.hash = '#/khoa/' + (sec === 'tong-quan' ? '' : sec); draw(); };
    $('ks').onclick = () => { view.s = 'Sáng'; draw(); };
    $('kc').onclick = () => { view.s = 'Chiều'; draw(); };
    $('ktoday').onclick = () => { view.iso = todayIso(); view.s = new Date().getHours() < 12 ? 'Sáng' : 'Chiều'; draw(); };
    document.querySelectorAll('.kpi-hit').forEach(b => b.onclick = () => openKpi(b.dataset.k));
    const tg = $('tgTog'); if (tg) tg.onclick = () => { $('tgBox').hidden = !$('tgBox').hidden; };
    $('kq').oninput = () => {
      const q = $('kq').value.trim().toLowerCase();
      document.querySelectorAll('.badge-pill-role,.m1').forEach(e => { const h = q && (e.textContent || '').toLowerCase().includes(q); e.classList.toggle('hit', !!h); });
    };
    $('kai').onclick = () => { if (pin) { ai = !ai; $('kaibar').hidden = !ai; } else pinModal(); };
    $('kparse').onclick = parseCmd;
    $('kundo').onclick = () => call('webUndo', { pin }).then(r => { X().toast('Đã hoàn tác ' + r.n); load(true); }).catch(e => X().toast(e.message, 1));
    document.querySelectorAll('[data-code]').forEach(el => el.onclick = () => showPerson(el.getAttribute('data-code')));
  }
  function showPerson(code) {
    const p = BASE.staff.find(s => s.code === code);
    if (!p) return;
    panel(`<h5>${esc(p.name)}</h5><p>${esc(p.title || '')} · ${esc(p.room || '')}</p><p>Điện thoại: ${p.phone ? `<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : 'chưa có'}</p><p>Phép năm (cố định): ${p.leave != null ? p.leave : '—'}</p>`);
  }
  function pinModal() {
    X().ask({ title: 'Mã PIN điều hành khoa', msg: 'Nhập PIN đã đặt trong Apps Script (EDIT_PIN).', input: 'password', ok: 'Vào' }).then(v => {
      if (!v) return;
      call('webVerifyPin', { pin: v }).then(() => { pin = v; ai = true; draw(); }).catch(e => X().toast(e.message, 1));
    });
  }
  function parseCmd() {
    const t = $('kcmd').value.trim(); if (!t) return;
    $('kres').innerHTML = 'Đang phân tích…';
    call('webParse', { pin, text: t }).then(r => {
      let h = (r.errors || []).map(e => `<div class="alert alert-danger">${esc(e)}</div>`).join('') + (r.questions || []).map(q => `<div class="alert alert-warning">${esc(q)}</div>`).join('');
      h += (r.actions || []).map(a => `<div><b>${esc(a.nhan)}</b>: ${esc(a.mo_ta)}</div>`).join('');
      if (r.actions && r.actions.length && !(r.errors || []).length && !(r.questions || []).length) {
        pending = r.actions;
        h += `<button class="btn btn-primary mt-2" id="kgo">Xác nhận</button>`;
      }
      $('kres').innerHTML = h || '<div class="text-muted">Không có thao tác.</div>';
      const go = $('kgo'); if (go) go.onclick = () => call('webCommit', { pin, actions: pending }).then(x => { X().toast('Đã ghi ' + x.n); load(true); }).catch(e => X().toast(e.message, 1));
    }).catch(e => { $('kres').innerHTML = `<div class="alert alert-danger">${esc(e.message)}</div>`; });
  }
  async function load(force) {
    X().view.innerHTML = '<div class="card"><div class="card-body">Đang tải dữ liệu khoa…</div></div>';
    try { BASE = await call('getBaseData', { force: !!force }); draw(); }
    catch (e) { X().head('fa-clinic-medical', 'Điều hành khoa', ''); X().view.innerHTML = `<div class="alert alert-danger">${esc(e.message)}</div>`; }
  }
  function page(name) {
    const role = X().roleNow();
    if (role !== 'admin' && role !== 'staff') { location.hash = '#/'; return; }
    sec = name || 'tong-quan';
    if (!BASE) load(false); else draw();
  }

  function gate() {
    if (X().roleNow()) return;
    const el = document.createElement('div');
    el.id = 'roleGate';
    el.innerHTML = `<div class="gate-card"><img src="logo.png" alt="Logo bệnh viện" width="84" height="84"><h1>Bệnh viện Y học cổ truyền TP.HCM</h1><p class="slogan">Thân thiện – Tận tâm – Hiệu quả</p><h2>Khoa Vật lý trị liệu – Phục hồi chức năng</h2><p class="text-muted">Chọn vai trò để vào hệ thống</p><div class="gate-btns"><button class="btn btn-primary" data-r="admin">Quản trị viên</button><button class="btn btn-primary" data-r="staff">Nhân viên khoa</button><button class="btn btn-soft" data-r="student">Học viên</button></div><p id="gateErr" class="text-danger mt-2"></p></div>`;
    document.body.appendChild(el);
    el.querySelectorAll('button').forEach(b => b.onclick = async () => {
      const r = b.dataset.r;
      if (r === 'student') { sessionStorage.setItem('vltl_role', 'student'); el.remove(); X().buildMenu(); X().route(); return; }
      const p = await X().ask({ title: r === 'admin' ? 'Quản trị viên' : 'Nhân viên khoa', msg: 'Nhập mật khẩu.', input: 'password', ok: 'Đăng nhập' });
      if (!p) return;
      try {
        const res = await X().api({ action: 'authRole' }, { pin: p });
        if (!res || !res.ok) { $('gateErr').textContent = 'Sai mật khẩu hoặc máy chủ chưa có authRole.'; return; }
        if (r === 'admin' && res.role !== 'admin') { $('gateErr').textContent = 'Mật khẩu này không phải quản trị viên.'; return; }
        if (r === 'staff' && res.role === 'admin') { /* admin pin cũng được vào với vai trò đã chọn? keep strict */ }
        if (r === 'admin') X().setADM(res.tok || p); else X().setSTF(res.tok || p);
        sessionStorage.setItem('vltl_role', res.role === 'admin' && r === 'admin' ? 'admin' : 'staff');
        if (r === 'admin' && res.role !== 'admin') return;
        el.remove(); X().buildMenu(); location.hash = '#/khoa'; X().route();
      } catch (e) { $('gateErr').textContent = 'Không kết nối được máy chủ đào tạo.'; }
    });
  }
  window.KHOA = { page, load };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', gate); else gate();
})();
