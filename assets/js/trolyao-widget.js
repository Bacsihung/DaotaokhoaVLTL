/**
 * Khung chat Trợ lý ảo - Khoa VLTL - PHCN
 * Cách dùng: thêm 1 dòng vào index.html của web app:
 *   <script src="trolyao-widget.js"></script>
 * Chỉ cần sửa API_URL bên dưới.
 */
(function () {
  'use strict';

  var API_URL = 'https://script.google.com/macros/s/AKfycbwa9vAbnm5e3Z_q4c0e1YXbTBpAzG8U5Ac8IHizMYtufGBx5PGjBSwphpjIvBcpM57W-A/exec';
  var TIEU_DE = 'Trợ lý ảo Khoa VLTL - PHCN';
  var CHAO = 'Xin chào, bạn có thể hỏi về chỉ định, chống chỉ định và thanh toán BHYT của các kỹ thuật PHCN.';
  var LUU_Y = 'Câu hỏi được lưu để thống kê. Không nhập tên hoặc thông tin định danh người bệnh.';

  var lichSu = [];
  var dangGui = false;

  // ---------- Giao diện ----------
  var css = document.createElement('style');
  css.textContent =
    '#tla-nut{position:fixed;right:18px;bottom:18px;z-index:99999;width:56px;height:56px;border-radius:50%;border:0;' +
    'background:#0b6e4f;color:#fff;font-size:26px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.3)}' +
    '#tla-khung{position:fixed;right:18px;bottom:84px;z-index:99999;width:min(380px,calc(100vw - 36px));height:min(560px,calc(100vh - 110px));' +
    'background:#fff;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.3);display:none;flex-direction:column;overflow:hidden;' +
    'font:14px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1a1a1a}' +
    '#tla-khung.mo{display:flex}' +
    '#tla-dau{background:#0b6e4f;color:#fff;padding:10px 14px;font-weight:600;display:flex;justify-content:space-between;align-items:center}' +
    '#tla-dau button{background:none;border:0;color:#fff;font-size:20px;cursor:pointer}' +
    '#tla-noidung{flex:1;overflow-y:auto;padding:12px;background:#f5f7f6}' +
    '.tla-tin{max-width:88%;padding:8px 11px;border-radius:10px;margin-bottom:9px;word-wrap:break-word}' +
    '.tla-tin ul{margin:4px 0;padding-left:18px}' +
    '.tla-nguoi{background:#0b6e4f;color:#fff;margin-left:auto;white-space:pre-wrap}' +
    '.tla-bot{background:#fff;border:1px solid #dde3e0}' +
    '.tla-loi{background:#fdecea;border:1px solid #f5c2bd;color:#8a1f17}' +
    '#tla-luuy{font-size:11.5px;color:#666;padding:6px 12px;background:#fff;border-top:1px solid #e6e6e6}' +
    '#tla-nhap{display:flex;gap:6px;padding:8px;background:#fff;border-top:1px solid #e6e6e6}' +
    '#tla-nhap textarea{flex:1;resize:none;border:1px solid #c9d1ce;border-radius:8px;padding:7px 9px;font:inherit;height:40px}' +
    '#tla-nhap button{border:0;background:#0b6e4f;color:#fff;border-radius:8px;padding:0 14px;cursor:pointer;font-weight:600}' +
    '#tla-nhap button:disabled{opacity:.5;cursor:default}';
  document.head.appendChild(css);

  var nut = document.createElement('button');
  nut.id = 'tla-nut';
  nut.title = TIEU_DE;
  nut.textContent = '💬';

  var khung = document.createElement('div');
  khung.id = 'tla-khung';
  khung.innerHTML =
    '<div id="tla-dau"><span></span><button type="button" aria-label="Đóng">×</button></div>' +
    '<div id="tla-noidung"></div>' +
    '<div id="tla-luuy"></div>' +
    '<div id="tla-nhap"><textarea maxlength="600" placeholder="Nhập câu hỏi..."></textarea>' +
    '<button type="button">Gửi</button></div>';

  document.body.appendChild(nut);
  document.body.appendChild(khung);

  khung.querySelector('#tla-dau span').textContent = TIEU_DE;
  khung.querySelector('#tla-luuy').textContent = LUU_Y;

  var vung = khung.querySelector('#tla-noidung');
  var o = khung.querySelector('textarea');
  var nutGui = khung.querySelector('#tla-nhap button');

  themTin(CHAO, 'bot');

  nut.addEventListener('click', function () {
    khung.classList.toggle('mo');
    if (khung.classList.contains('mo')) o.focus();
  });
  khung.querySelector('#tla-dau button').addEventListener('click', function () {
    khung.classList.remove('mo');
  });
  nutGui.addEventListener('click', gui);
  o.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); gui(); }
  });

  // ---------- Hiển thị ----------
  function thoat(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Hiển thị tối thiểu: **đậm**, gạch đầu dòng, xuống dòng. Đã thoát HTML trước nên an toàn.
  function dinhDang(text) {
    var dong = thoat(text).split('\n'), html = '', trongDS = false;
    dong.forEach(function (d) {
      var m = d.match(/^\s*[-*•]\s+(.*)$/);
      d = (m ? m[1] : d).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      if (m) {
        if (!trongDS) { html += '<ul>'; trongDS = true; }
        html += '<li>' + d + '</li>';
      } else {
        if (trongDS) { html += '</ul>'; trongDS = false; }
        html += d.trim() ? '<div>' + d + '</div>' : '';
      }
    });
    if (trongDS) html += '</ul>';
    return html;
  }

  function themTin(text, loai) {
    var d = document.createElement('div');
    d.className = 'tla-tin tla-' + (loai === 'nguoi' ? 'nguoi' : loai === 'loi' ? 'loi' : 'bot');
    if (loai === 'nguoi') d.textContent = text; else d.innerHTML = dinhDang(text);
    vung.appendChild(d);
    vung.scrollTop = vung.scrollHeight;
    return d;
  }

  // ---------- Gửi câu hỏi ----------
  function gui() {
    var cau = o.value.trim();
    if (!cau || dangGui) return;
    if (API_URL.indexOf('http') !== 0) {
      themTin('Chưa cấu hình địa chỉ máy chủ (API_URL).', 'loi');
      return;
    }
    dangGui = true; nutGui.disabled = true; o.value = '';
    themTin(cau, 'nguoi');
    var cho = themTin('Đang trả lời...', 'bot');

    // text/plain để trình duyệt không gửi yêu cầu kiểm tra trước (preflight), Apps Script xử lý được
    fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ question: cau, history: lichSu })
    })
      .then(function (r) { return r.json(); })
      .then(function (kq) {
        vung.removeChild(cho);
        if (kq.ok) {
          themTin(kq.answer, 'bot');
          lichSu.push({ role: 'user', text: cau }, { role: 'model', text: kq.answer });
          if (lichSu.length > 6) lichSu = lichSu.slice(-6);
        } else {
          themTin(kq.error || 'Có lỗi xảy ra.', 'loi');
        }
      })
      .catch(function () {
        vung.removeChild(cho);
        themTin('Không kết nối được máy chủ. Vui lòng thử lại.', 'loi');
      })
      .then(function () { dangGui = false; nutGui.disabled = false; o.focus(); });
  }
})();
