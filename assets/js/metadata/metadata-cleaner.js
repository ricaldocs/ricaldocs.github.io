(() => {
  const base = document.currentScript?.src || new URL('/assets/js/metadata/metadata-cleaner.js', location.href).href;
  const str = (b, o, n) => String.fromCharCode(...b.subarray(o, o + n));
  const join = (parts) => {
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  };
  const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);

  function exif(t, found) {
    try {
      const v = view(t), le = t[0] === 0x49;
      const u16 = (o) => v.getUint16(o, le), u32 = (o) => v.getUint32(o, le);
      const names = { 0x10f: 'merek kamera', 0x110: 'model kamera', 0x131: 'perangkat lunak', 0x132: 'waktu', 0x13b: 'pembuat', 0x8298: 'hak cipta', 0x8825: 'lokasi GPS', 0x8769: 'detail pemotretan' };
      let orient = 1;
      const o = u32(4);
      for (let i = 0; i < u16(o); i++) {
        const e = o + 2 + i * 12, tag = u16(e);
        if (tag === 0x112) orient = u16(e + 8);
        if (names[tag]) found.add(names[tag]);
      }
      return orient;
    } catch { found.add('EXIF rusak'); return 1; }
  }

  const orientSegment = (n) => new Uint8Array([0xff, 0xe1, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1, 1, 18, 0, 3, 0, 0, 0, 1, 0, n, 0, 0, 0, 0, 0, 0]);

  function jpeg(b, opt, found) {
    const parts = [b.subarray(0, 2)];
    let p = 2, orient = 1;
    while (p < b.length) {
      if (b[p] !== 0xff) throw new Error('Struktur JPEG tidak valid');
      const m = b[p + 1];
      if (m === 0xff) { p++; continue; }
      if (m === 0xda) {

        let q = p + 2 + ((b[p + 2] << 8) | b[p + 3]);
        while (q < b.length - 1) {
          if (b[q] !== 0xff) { q++; continue; }
          const n = b[q + 1];
          if (n === 0xd9) break;
          if (n === 0 || n === 0xff || (n >= 0xd0 && n <= 0xd7)) { q += n === 0xff ? 1 : 2; continue; }
          q += 2 + ((b[q + 2] << 8) | b[q + 3]);
        }
        parts.push(b.subarray(p, q + 2));
        if (b.length > q + 2) found.add('data tambahan di akhir berkas');
        break;
      }
      const len = 2 + ((b[p + 2] << 8) | b[p + 3]);
      const seg = b.subarray(p, p + len);
      const icc = m === 0xe2 && str(seg, 4, 11) === 'ICC_PROFILE';
      const keep = m === 0xe0 ? str(seg, 4, 4) === 'JFIF' : m === 0xee || (icc && !opt.icc) || (!(m >= 0xe1 && m <= 0xef) && m !== 0xfe);
      if (keep) parts.push(seg);
      else if (m === 0xe1 && str(seg, 4, 4) === 'Exif') orient = exif(seg.subarray(10), found);
      else found.add(m === 0xfe ? 'komentar' : icc ? 'profil warna' : m === 0xe1 ? 'XMP' : m === 0xed ? 'IPTC' : 'data aplikasi');
      p += len;
    }
    if (opt.orient && orient > 1 && orient < 9) parts.splice(1, 0, orientSegment(orient));
    return join(parts);
  }

  function png(b, opt, found) {
    const drop = ['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME', ...(opt.icc ? ['iCCP'] : [])];
    const parts = [b.subarray(0, 8)];
    let p = 8;
    while (p + 12 <= b.length) {
      const len = view(b).getUint32(p), type = str(b, p + 4, 4);
      if (drop.includes(type)) found.add(type === 'eXIf' ? 'EXIF' : type === 'tIME' ? 'waktu' : type === 'iCCP' ? 'profil warna' : 'teks tersemat');
      else parts.push(b.subarray(p, p + len + 12));
      p += len + 12;
      if (type === 'IEND') break;
    }
    return join(parts);
  }

  function webp(b, opt, found) {
    const parts = [];
    let p = 12;
    while (p + 8 <= b.length) {
      const type = str(b, p, 4), len = view(b).getUint32(p + 4, true), end = p + 8 + len + (len & 1);
      if (type === 'EXIF' || type === 'XMP ' || (opt.icc && type === 'ICCP')) found.add(type.trim());
      else {
        const c = b.slice(p, end);
        if (type === 'VP8X') c[8] &= ~(0x0c | (opt.icc ? 0x20 : 0));
        parts.push(c);
      }
      p = end;
    }
    const head = b.slice(0, 12), body = join(parts);
    view(head).setUint32(4, body.length + 4, true);
    return join([head, body]);
  }

  function gif(b, opt, found) {
    const table = (flags) => (flags & 0x80 ? 3 << ((flags & 7) + 1) : 0);
    const skip = (q) => { while (b[q]) q += b[q] + 1; return q + 1; };
    let p = 13 + table(b[10]);
    const parts = [b.subarray(0, p)];
    while (p < b.length && b[p] !== 0x3b) {
      let end, keep = true;
      if (b[p] === 0x2c) end = skip(p + 11 + table(b[p + 9]));
      else if (b[p] === 0x21) {
        end = skip(p + 2);
        keep = b[p + 1] !== 0xfe && !(b[p + 1] === 0xff && !/NETSCAPE|ANIMEXTS/.test(str(b, p + 3, 11)));
      } else throw new Error('Struktur GIF tidak valid');
      if (keep) parts.push(b.subarray(p, end));
      else found.add('komentar atau XMP');
      p = end;
    }
    parts.push(new Uint8Array([0x3b]));
    return join(parts);
  }

  function mp3(b, opt, found) {
    let s = 0, e = b.length;
    while (str(b, s, 3) === 'ID3') {
      s += 10 + ((b[s + 6] << 21) | (b[s + 7] << 14) | (b[s + 8] << 7) | b[s + 9]) + (b[s + 5] & 0x10 ? 10 : 0);
      found.add('tag ID3v2');
    }
    if (str(b, e - 128, 3) === 'TAG') { e -= 128; found.add('tag ID3v1'); }
    if (str(b, e - 32, 8) === 'APETAGEX') {
      const v = view(b);
      e -= v.getUint32(e - 20, true) + (v.getUint32(e - 12, true) & 0x80000000 ? 32 : 0);
      found.add('tag APE');
    }
    return b.subarray(s, e);
  }

  function svg(b, opt, found) {
    const doc = new DOMParser().parseFromString(new TextDecoder().decode(b), 'image/svg+xml');
    if (doc.querySelector('parsererror')) throw new Error('SVG tidak valid');
    const walk = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT), junk = [];
    while (walk.nextNode()) junk.push(walk.currentNode);
    junk.push(...doc.querySelectorAll('metadata'));
    for (const el of doc.querySelectorAll('*'))
      for (const a of [...el.attributes])
        if (/^(inkscape|sodipodi):/.test(a.name)) { el.removeAttributeNode(a); found.add('data editor'); }
    if (junk.length) found.add('metadata atau komentar');
    junk.forEach((n) => n.remove());
    return new TextEncoder().encode(new XMLSerializer().serializeToString(doc));
  }

  async function pdf(b, opt, found) {
    const { PDFDocument, PDFName, PDFDict, PDFRef } = PDFLib;
    const doc = await PDFDocument.load(b, { updateMetadata: false });
    const ctx = doc.context;
    const info = ctx.trailerInfo.Info;
    if (info) { ctx.delete(info); delete ctx.trailerInfo.Info; found.add('info dokumen'); }
    delete ctx.trailerInfo.ID;
    for (const [, obj] of ctx.enumerateIndirectObjects()) {
      const dict = obj instanceof PDFDict ? obj : obj.dict;
      if (!dict) continue;
      for (const key of ['Metadata', 'PieceInfo']) {
        const name = PDFName.of(key), val = dict.get(name);
        if (!val) continue;
        if (val instanceof PDFRef) ctx.delete(val);
        dict.delete(name);
        found.add(key === 'Metadata' ? 'XMP' : 'data aplikasi');
      }
    }
    return doc.save();
  }

  async function office(b, opt, found) {
    const zip = await JSZip.loadAsync(b), out = new JSZip();
    const date = new Date(Date.UTC(1980, 0, 1));
    for (const f of Object.values(zip.files)) {
      if (f.dir) continue;
      let data = await f.async('uint8array');
      if (/^docProps\/(core|app|custom)\.xml$|^meta\.xml$/.test(f.name)) {

        const doc = new DOMParser().parseFromString(new TextDecoder().decode(data), 'application/xml');
        doc.documentElement.replaceChildren();
        data = new TextEncoder().encode(new XMLSerializer().serializeToString(doc));
        found.add('properti dokumen');
      } else if (/^docProps\/thumbnail|^Thumbnails\//.test(f.name)) {
        found.add('pratinjau (thumbnail)');
        data = new Uint8Array();
      } else {
        const ext = f.name.split('.').pop().toLowerCase();
        if (images[ext]) data = opt.anon ? await repaint(data, ext, found) : images[ext](data, opt, found);
        else if (opt.anon && /^(xml|vml)$/.test(ext)) data = scrubXml(data, found);
        else if (opt.anon && /embeddings\/|\.(tiff?|emf|wmf|bin|mp4|m4a)$/i.test(f.name)) found.add(`lampiran TIDAK dibersihkan: ${f.name}`);
      }
      out.file(f.name, data, { date, createFolders: false, compression: f.name === 'mimetype' ? 'STORE' : 'DEFLATE' });
    }
    return out.generateAsync({ type: 'uint8array' });
  }

  const toBytes = (canvas, type) => new Promise((ok, no) => canvas.toBlob(async (bl) => (bl ? ok(new Uint8Array(await bl.arrayBuffer())) : no(new Error('Gagal membuat gambar'))), type, 0.92));
  const strict = { icc: true, orient: false };

  async function repaint(b, ext, found) {
    const animated = /acTL|ANIM/.test(str(b, 0, Math.min(b.length, 4096)));
    const fn = { jpg: jpeg, jpeg, png, webp, gif }[ext];
    if (ext === 'gif' || animated) return fn(b, strict, found);
    const type = `image/${ext === 'jpg' ? 'jpeg' : ext}`;
    const bmp = await createImageBitmap(new Blob([b], { type }));
    const canvas = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
    canvas.getContext('2d').drawImage(bmp, 0, 0);
    const out = await toBytes(canvas, type);
    found.add('gambar dibangun ulang dari piksel');
    const real = out[0] === 0xff ? jpeg : str(out, 1, 3) === 'PNG' ? png : webp;
    return real(out, strict, found);
  }

  async function flatten(b, opt, found) {
    const lib = await import(new URL('lib/pdf.min.mjs', base).href);
    lib.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.mjs', base).href;
    const src = await lib.getDocument({ data: b.slice(), isEvalSupported: false }).promise;
    const out = await PDFLib.PDFDocument.create({ updateMetadata: false });
    for (let i = 1; i <= src.numPages; i++) {
      const page = await src.getPage(i);
      const size = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 2 });
      const canvas = Object.assign(document.createElement('canvas'), { width: Math.ceil(vp.width), height: Math.ceil(vp.height) });
      await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp, intent: 'print' }).promise;
      const img = await out.embedJpg(await toBytes(canvas, 'image/jpeg'));
      out.addPage([size.width, size.height]).drawImage(img, { x: 0, y: 0, width: size.width, height: size.height });
    }
    await src.destroy();
    found.add('PDF dibangun ulang sebagai gambar');
    return out.save();
  }

  function scrubXml(data, found) {
    const before = new TextDecoder().decode(data);
    const after = before
      .replace(/<w:rsids>[\s\S]*?<\/w:rsids>/g, '')
      .replace(/ (w:rsid\w*|w:date|w15:userId|w15:providerId|dt)="[^"]*"/g, '')
      .replace(/ (w:author|w:initials|w15:author)="[^"]*"/g, ' $1="Anonim"')
      .replace(/(<(?:p:)?cmAuthor\b[^>]*? name=")[^"]*/g, '$1Anonim')
      .replace(/(<(?:p:)?cmAuthor\b[^>]*? initials=")[^"]*/g, '$1A')
      .replace(/<(author|dc:creator)>[^<]*<\//g, '<$1>Anonim</')
      .replace(/<dc:date>[^<]*<\/dc:date>/g, '');
    if (after === before) return data;
    found.add('nama penulis dan jejak revisi');
    return new TextEncoder().encode(after);
  }

  const images = { jpg: jpeg, jpeg, png, webp, gif };
  const cleaners = { ...images, svg, pdf, mp3, docx: office, xlsx: office, pptx: office, odt: office, ods: office, odp: office };

  const root = document.getElementById('mc');
  const drop = root.querySelector('.drop'), input = drop.querySelector('input');
  const list = root.querySelector('ul'), all = document.getElementById('mc-all');
  const done = [];
  let count = 0;
  let total = 0;

  const link = (blob, name, text) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.textContent = text;
    return a;
  };

  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };

  function report(card, file, hash, before, after) {
    const left = new Map();
    after.forEach((r) => { const k = JSON.stringify(r); left.set(k, (left.get(k) || 0) + 1); });
    const groups = new Map([['Berkas', [['Nama', file.name], ['Tipe', file.type || 'tidak diketahui'], ['Ukuran', `${file.size.toLocaleString('id-ID')} byte`], ['Diubah di perangkat', new Date(file.lastModified).toLocaleString('id-ID')], ['SHA-256', hash]].map(([k, v]) => [k, v, 'info'])]]);
    for (const r of before) {
      const k = JSON.stringify(r), kept = left.get(k) > 0;
      if (kept) left.set(k, left.get(k) - 1);
      if (!groups.has(r[0])) groups.set(r[0], []);
      groups.get(r[0]).push([r[1], r[2], kept ? 'tetap' : 'hilang']);
    }
    for (const [name, rows] of groups) {
      const box = card.appendChild(el('details'));
      box.open = name !== 'Struktur' && name !== 'Isi arsip';
      box.append(el('summary', `${name} (${rows.length})`));
      const dl = box.appendChild(el('dl'));
      for (const [k, v, state] of rows) {
        const row = dl.appendChild(el('div'));
        row.append(el('dt', k), el('dd', v || '(kosong)'), el('span', { hilang: 'Dihapus', tetap: 'Tetap ada', info: 'Info' }[state], `tag ${state}`));
      }
    }
    const json = JSON.stringify([...groups].map(([group, rows]) => ({ group, rows: rows.map(([name, value, status]) => ({ name, value, status })) })), null, 2);
    return link(new Blob([json], { type: 'application/json' }), `${file.name}.metadata.json`, 'Laporan JSON');
  }

  async function handle(files) {
    for (const file of files) {
      const card = list.appendChild(el('li'));
      const title = card.appendChild(el('h2', file.name));
      const status = card.appendChild(el('p', 'Memproses…'));
      try {
        const ext = file.name.split('.').pop().toLowerCase();
        if (!cleaners[ext]) throw new Error('Format belum didukung');
        const anon = document.getElementById('mc-anon').checked;
        const opt = { anon, icc: anon || document.getElementById('mc-icc').checked, orient: !anon && document.getElementById('mc-orient').checked };
        const bytes = new Uint8Array(await file.arrayBuffer());
        const before = await mcInspect(bytes, ext);
        const found = new Set();
        const run = anon && ext === 'pdf' ? flatten : anon && images[ext] ? (b) => repaint(b, ext, found) : cleaners[ext];
        const out = await run(bytes, opt, found);
        const after = await mcInspect(out, ext);

        const hash = crypto.subtle ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((x) => x.toString(16).padStart(2, '0')).join('') : 'perlu HTTPS';
        const name = anon || document.getElementById('mc-rename').checked ? `berkas-${++count}.${ext}` : file.name;
        const blob = new Blob([out], { type: file.type });
        done.push([`${done.length + 1}-${name}`, blob]);

        const meta = (rows) => rows.filter(([g]) => !/(Struktur|Isi arsip|Dokumen)$/.test(g));
        const pool = meta(after).map((r) => JSON.stringify(r));
        const left = pool.length;
        const removed = meta(before).filter((r) => {
          const i = pool.indexOf(JSON.stringify(r));
          if (i >= 0) pool.splice(i, 1);
          return i < 0;
        }).length;
        total += removed;
        document.getElementById('mc-total').textContent = `Total ${total} metadata dihapus dari ${done.length} berkas.`;
        card.insertBefore(el('p', `${removed} metadata dihapus`, 'count'), status);
        status.textContent = `${left ? `PERIKSA: ${left} entri metadata masih ada.` : 'Tidak ada metadata yang terbaca pada hasil.'} ${found.size ? `Tindakan: ${[...found].join(', ')}.` : ''} ${file.size.toLocaleString('id-ID')} → ${blob.size.toLocaleString('id-ID')} byte.`;
        if (file.type.startsWith('image/')) {
          const img = el('img');
          img.src = URL.createObjectURL(blob);
          img.alt = `Pratinjau hasil ${name}`;
          title.after(img);
        }
        const actions = card.appendChild(el('div', undefined, 'act'));
        actions.append(link(blob, name, 'Unduh berkas bersih'));
        actions.append(report(card, file, hash, before, after));
        all.hidden = done.length < 2;
      } catch (err) {
        status.textContent = `Gagal: ${err.message}`;
      }
    }
  }

  document.getElementById('mc-filter').addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase();
    list.querySelectorAll('dl > div').forEach((row) => { row.hidden = !row.textContent.toLowerCase().includes(q); });
    if (q) list.querySelectorAll('details').forEach((d) => { d.open = true; });
  });

  input.addEventListener('change', () => { handle([...input.files]); input.value = ''; });
  for (const type of ['dragover', 'dragleave', 'drop'])
    drop.addEventListener(type, (e) => {
      e.preventDefault();
      drop.classList.toggle('over', type === 'dragover');
      if (type === 'drop') handle([...e.dataTransfer.files]);
    });
  all.addEventListener('click', async () => {
    const zip = new JSZip();
    done.forEach(([n, blob]) => zip.file(n, blob));
    link(await zip.generateAsync({ type: 'blob' }), 'berkas-bersih.zip', '').click();
  });
})();
