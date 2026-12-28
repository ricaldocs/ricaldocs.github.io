(() => {
  const root = document.getElementById('rd');
  const $ = (s) => root.querySelector(s);
  const drop = $('.drop');
  const input = drop.querySelector('input');
  const editor = $('#rd-editor');
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d');
  const MAX_PIXELS = 16000000;
  const picked = (name) => root.querySelector(`input[name="${name}"]:checked`).value;
  const say = (text) => { $('#rd-status').textContent = text; };
  let base = null;
  let shapes = [];
  let draft = null;
  let frame = 0;
  let ticket = 0;
  let dirty = false;
  const changed = () => { dirty = shapes.length > 0; render(); say(`${shapes.length} blok sensor.`); };

  function paint(target, s) {
    target.fillStyle = s.color;
    const x = Math.floor(Math.min(s.x1, s.x2));
    const y = Math.floor(Math.min(s.y1, s.y2));
    const w = Math.ceil(Math.max(s.x1, s.x2)) - x;
    const h = Math.ceil(Math.max(s.y1, s.y2)) - y;
    if (s.type === 'rect') return target.fillRect(x, y, w, h);
    for (let row = 0; row < h; row++) {
      const t = Math.max(0, Math.abs(row + 0.5 - h / 2) - 0.5) / (h / 2);
      const half = (w / 2) * Math.sqrt(1 - t * t);
      const left = Math.floor(x + w / 2 - half);
      target.fillRect(left, y + row, Math.ceil(x + w / 2 + half) - left, 1);
    }
  }

  function render() {
    frame = 0;
    if (!base) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    shapes.forEach((s) => paint(ctx, s));
    if (draft) paint(ctx, draft);
    $('[data-act="undo"]').disabled = $('[data-act="reset"]').disabled = !shapes.length;
  }
  const schedule = () => { frame ||= requestAnimationFrame(render); };

  function close() {
    ticket += 1;
    if (base) base.width = base.height = 0;
    base = draft = null;
    shapes = [];
    dirty = false;
    canvas.width = canvas.height = 0;
    editor.hidden = true;
    drop.hidden = false;
    say('');
  }

  async function load(file) {
    if (!file) return;
    if (file.type && !file.type.startsWith('image/')) return say('Berkas itu bukan gambar.');
    if (dirty && !confirm('Ganti gambar? Blok yang belum diunduh akan hilang.')) return;
    close();
    const mine = ticket;
    say('Membuka gambar...');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      if (mine !== ticket) return;
      const width = img.naturalWidth || 1024;
      const height = img.naturalHeight || 1024;
      const scale = Math.min(1, Math.sqrt(MAX_PIXELS / (width * height)));
      const copy = document.createElement('canvas');
      copy.width = canvas.width = Math.max(1, Math.floor(width * scale));
      copy.height = canvas.height = Math.max(1, Math.floor(height * scale));
      copy.getContext('2d').drawImage(img, 0, 0, copy.width, copy.height);
      base = copy;
      editor.hidden = false;
      drop.hidden = true;
      say(scale < 1 ? `Gambar diperkecil ke ${copy.width} × ${copy.height} agar stabil.` : '');
      render();
    } catch {
      if (mine === ticket) say('Gambar tidak bisa dibuka. Coba format JPG atau PNG.');
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function point(e) {
    const box = canvas.getBoundingClientRect();
    const clamp = (v, max) => Math.min(max, Math.max(0, v));
    return [
      clamp((e.clientX - box.left) * canvas.width / box.width, canvas.width),
      clamp((e.clientY - box.top) * canvas.height / box.height, canvas.height),
    ];
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!base || draft || !e.isPrimary || e.button !== 0 || picked('rd-mode') === 'pan') return;
    canvas.setPointerCapture(e.pointerId);
    const [x, y] = point(e);
    draft = { id: e.pointerId, type: picked('rd-shape'), color: picked('rd-color'), x1: x, y1: y, x2: x, y2: y, sx: e.clientX, sy: e.clientY };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (draft?.id !== e.pointerId) return;
    [draft.x2, draft.y2] = point(e);
    schedule();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (draft?.id !== e.pointerId) return;
    [draft.x2, draft.y2] = point(e);
    const big = Math.abs(e.clientX - draft.sx) >= 3 && Math.abs(e.clientY - draft.sy) >= 3;
    if (big) shapes.push(draft);
    draft = null;
    if (big) return changed();
    render();
    say('Area terlalu kecil. Geser untuk membuat blok.');
  });
  canvas.addEventListener('pointercancel', () => { draft = null; render(); });

  function save(type, ext) {
    draft = null;
    render();
    const out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = canvas.height;
    const o = out.getContext('2d');
    if (type === 'image/jpeg') {
      o.fillStyle = '#ffffff';
      o.fillRect(0, 0, out.width, out.height);
    }
    o.drawImage(canvas, 0, 0);
    out.toBlob((blob) => {
      if (!blob) return say('Gagal membuat berkas. Coba gambar yang lebih kecil.');
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `gambar-tersensor.${ext}` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      dirty = false;
      say(shapes.length ? 'Unduhan dibuat.' : 'Unduhan dibuat tanpa blok sensor.');
    }, type, 0.92);
  }

  const actions = {
    undo: () => { shapes.pop(); changed(); },
    reset: () => { shapes = []; changed(); },
    close: () => { if (!dirty || confirm('Tutup gambar ini? Blok yang belum diunduh akan hilang.')) close(); },
    png: () => save('image/png', 'png'),
    jpg: () => save('image/jpeg', 'jpg'),
  };
  canvas.addEventListener('keydown', (e) => {
    const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const { width: w, height: h } = canvas;
    if (e.key === 'Enter') {
      e.preventDefault();
      shapes.push({ type: picked('rd-shape'), color: picked('rd-color'), x1: w * 0.4, y1: h * 0.4, x2: w * 0.6, y2: h * 0.6 });
      return changed();
    }
    const last = shapes.at(-1);
    if (!last || !moves[e.key]) return;
    e.preventDefault();
    const dx = moves[e.key][0] * Math.max(1, w / 100);
    const dy = moves[e.key][1] * Math.max(1, h / 100);
    last.x2 += dx;
    last.y2 += dy;
    if (!e.shiftKey) { last.x1 += dx; last.y1 += dy; }
    changed();
  });
  root.addEventListener('change', () => {
    $('.stage').classList.toggle('zoom', picked('rd-view') === 'zoom');
    canvas.classList.toggle('pan', picked('rd-mode') === 'pan');
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  root.addEventListener('click', (e) => actions[e.target.closest('[data-act]')?.dataset.act]?.());
  input.addEventListener('change', () => { load(input.files[0]); input.value = ''; });
  for (const type of ['dragover', 'drop'])
    window.addEventListener(type, (e) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      drop.classList.toggle('over', type === 'dragover' && drop.contains(e.target));
      if (type === 'drop') load(e.dataTransfer.files[0]);
    });
  drop.addEventListener('dragleave', (e) => { if (!drop.contains(e.relatedTarget)) drop.classList.remove('over'); });
  document.addEventListener('paste', (e) => {
    const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith('image/'));
    if (file) { e.preventDefault(); load(file); }
  });
})();
