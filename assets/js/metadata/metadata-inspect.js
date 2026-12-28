
window.mcInspect = (() => {
  const T = {};
  '10e:Deskripsi,10f:Merek kamera,110:Model kamera,112:Orientasi,11a:Resolusi X,11b:Resolusi Y,128:Satuan resolusi,131:Perangkat lunak,132:Waktu diubah,13b:Pembuat,8298:Hak cipta,829a:Waktu pajan (dtk),829d:Bukaan (f),8822:Program pajanan,8827:ISO,9000:Versi EXIF,9003:Waktu pemotretan,9004:Waktu digitalisasi,9010:Zona waktu,9201:Kecepatan rana,9202:Bukaan APEX,9204:Kompensasi pajanan,9207:Mode pengukuran,9209:Lampu kilat,920a:Panjang fokus (mm),927c:MakerNote,9286:Komentar pengguna,a001:Ruang warna,a002:Lebar,a003:Tinggi,a402:Mode pajanan,a403:White balance,a405:Fokus setara 35mm,a420:ID unik gambar,a430:Pemilik kamera,a431:Nomor seri bodi,a433:Merek lensa,a434:Model lensa,a435:Nomor seri lensa'
    .split(',').forEach((s) => { const [k, v] = s.split(':'); T[parseInt(k, 16)] = v; });
  const G = ['Versi GPS', 'Arah lintang', 'Lintang', 'Arah bujur', 'Bujur', 'Acuan ketinggian', 'Ketinggian (m)', 'Waktu GPS (UTC)', 'Satelit', 'Status', 'Mode ukur', 'DOP', 'Satuan kecepatan', 'Kecepatan', 'Acuan arah gerak', 'Arah gerak', 'Acuan arah gambar', 'Arah gambar', 'Datum peta'];
  G[29] = 'Tanggal GPS';
  const str = (b, o = 0, n = b.length - o) => new TextDecoder().decode(b.subarray(o, o + n)).replace(/\0+$/, '');
  const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
  const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
  const inflate = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());

  function exif(t, add) {
    const v = view(t), le = t[0] === 0x49, seen = new Set();
    const u16 = (o) => v.getUint16(o, le), u32 = (o) => v.getUint32(o, le);
    const size = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8, 4, 8];
    const ifd = (off, group) => {
      if (!off || seen.has(off) || off + 2 > t.length) return 0;
      seen.add(off);
      const n = u16(off);
      const gps = {};
      for (let i = 0; i < n; i++) {
        const e = off + 2 + i * 12, tag = u16(e), type = u16(e + 2), count = u32(e + 4);
        const len = (size[type] || 1) * count, at = len > 4 ? u32(e + 8) : e + 8;
        if (tag === 0x8769) { ifd(u32(e + 8), 'EXIF'); continue; }
        if (tag === 0x8825) { ifd(u32(e + 8), 'GPS'); continue; }
        let val;
        if (at + len > t.length) val = '(rusak)';
        else if (type === 2) val = str(t, at, len);
        else if (type === 7 || count > 16) val = len <= 16 ? [...t.subarray(at, at + len)].join(' ') : `${len} byte data biner`;
        else {
          const nums = Array.from({ length: count }, (_, k) => {
            const p = at + k * size[type];
            if (type === 5) return u32(p) / (u32(p + 4) || 1);
            if (type === 10) return v.getInt32(p, le) / (v.getInt32(p + 4, le) || 1);
            return type === 3 ? u16(p) : type === 4 ? u32(p) : type === 9 ? v.getInt32(p, le) : t[p];
          });
          if (group === 'GPS') gps[tag] = nums;
          val = nums.map((x) => +x.toFixed(6)).join(', ');
        }
        if (group === 'GPS' && type === 2) gps[tag] = val;
        add(group, (group === 'GPS' ? G[tag] : T[tag]) || `Tag 0x${tag.toString(16)}`, val);
      }
      const deg = (a, ref) => ((a[0] + a[1] / 60 + a[2] / 3600) * (/[SW]/.test(ref) ? -1 : 1)).toFixed(6);
      if (gps[2] && gps[4]) add('GPS', 'Koordinat desimal', `${deg(gps[2], gps[1])}, ${deg(gps[4], gps[3])}`);
      return u32(off + 2 + n * 12);
    };
    try { ifd(ifd(u32(4), 'Kamera'), 'Thumbnail EXIF'); } catch { add('Kamera', 'EXIF', 'rusak atau tidak lengkap'); }
  }

  function tree(text, group, add) {
    for (const el of xml(text).getElementsByTagName('*')) {
      for (const a of el.attributes) if (!/^(xmlns|xml:|rdf:|xsi:)/.test(a.name)) add(group, a.name, a.value);
      if (!el.children.length && el.textContent.trim()) add(group, el.nodeName === 'rdf:li' ? el.parentNode.parentNode.nodeName : el.nodeName, el.textContent.trim());
    }
  }

  const read = {
    async jpg(b, add) {
      for (let p = 2; p + 4 <= b.length && b[p] === 0xff;) {
        const m = b[p + 1];
        if (m === 0xff) { p++; continue; }
        if (m === 0xda) break;
        const len = (b[p + 2] << 8) | b[p + 3], d = b.subarray(p + 4, p + 2 + len), head = str(d, 0, 40);
        add('Struktur', `Segmen FF${m.toString(16).toUpperCase()}`, `${len} byte ${head.split('\0')[0].replace(/[^ -~]/g, '')}`);
        if (head.startsWith('Exif')) exif(d.subarray(6), add);
        else if (head.startsWith('http://ns.adobe.com/xap')) tree(str(d, d.indexOf(0) + 1), 'XMP', add);
        else if (head.startsWith('ICC_PROFILE')) add('Profil warna', 'ICC', `${len} byte`);
        else if (m === 0xfe) add('Komentar', 'Komentar JPEG', str(d));
        else if (m === 0xed)
          for (let i = 0; i + 5 < d.length; i++)
            if (d[i] === 0x1c && d[i + 1] === 2) {
              const n = (d[i + 3] << 8) | d[i + 4], k = d[i + 2];
              if (k) add('IPTC', { 5: 'Judul', 25: 'Kata kunci', 55: 'Tanggal', 80: 'Pembuat', 90: 'Kota', 101: 'Negara', 116: 'Hak cipta', 120: 'Keterangan' }[k] || `Data 2:${k}`, str(d, i + 5, n));
              i += 4 + n;
            }
        p += 2 + len;
      }
    },
    async png(b, add) {
      for (let p = 8; p + 12 <= b.length;) {
        const n = view(b).getUint32(p), type = str(b, p + 4, 4), d = b.subarray(p + 8, p + 8 + n);
        if (type !== 'IDAT') add('Struktur', `Chunk ${type}`, `${n} byte`);
        if (/^(tEXt|zTXt|iTXt)$/.test(type)) {
          const z = d.indexOf(0), key = str(d, 0, z);
          let val = d.subarray(z + 1), packed = type === 'zTXt';
          if (packed) val = val.subarray(1);
          if (type === 'iTXt') { packed = val[0] === 1; val = val.subarray(val.indexOf(0, val.indexOf(0, 2) + 1) + 1); }
          const out = str(packed ? await inflate(val) : val);
          if (key.startsWith('XML:')) tree(out, 'XMP', add);
          else add('Teks PNG', key, out);
        }
        if (type === 'eXIf') exif(d, add);
        if (type === 'tIME') add('Waktu', 'Terakhir diubah', `${view(d).getUint16(0)}-${d[2]}-${d[3]} ${d[4]}:${d[5]}:${d[6]}`);
        p += n + 12;
      }
    },
    async webp(b, add) {
      for (let p = 12; p + 8 <= b.length;) {
        const type = str(b, p, 4), n = view(b).getUint32(p + 4, true), d = b.subarray(p + 8, p + 8 + n);
        add('Struktur', `Chunk ${type}`, `${n} byte`);
        if (type === 'EXIF') exif(str(d, 0, 4) === 'Exif' ? d.subarray(6) : d, add);
        if (type === 'XMP ') tree(str(d), 'XMP', add);
        p += 8 + n + (n & 1);
      }
    },
    async gif(b, add) {
      for (let p = 13; p + 2 < b.length; p++)
        if (b[p] === 0x21 && b[p + 1] === 0xfe) add('Komentar', 'Komentar GIF', str(b, p + 3, b[p + 2]));
      const s = new TextDecoder().decode(b), x = s.match(/<x:xmpmeta[\s\S]*<\/x:xmpmeta>/);
      if (x) tree(x[0], 'XMP', add);
    },
    async mp3(b, add) {
      if (str(b, 0, 3) === 'ID3') {
        const big = (o) => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3];
        const end = 10 + big(6);
        for (let p = 10; p + 10 < end && b[p];) {
          const n = b[3] === 4 ? big(p + 4) : view(b).getUint32(p + 4), id = str(b, p, 4), d = b.subarray(p + 10, p + 10 + n);
          const enc = ['latin1', 'utf-16', 'utf-16be', 'utf-8'][d[0]];
          add('ID3v2', id, id[0] === 'T' && enc ? new TextDecoder(enc).decode(d.subarray(1)).replace(/\0/g, ' ') : `${n} byte`);
          p += 10 + n;
        }
      }
      const t = b.length - 128;
      if (str(b, t, 3) === 'TAG') [['Judul', 3, 30], ['Artis', 33, 30], ['Album', 63, 30], ['Tahun', 93, 4], ['Komentar', 97, 30]].forEach(([k, o, n]) => add('ID3v1', k, str(b, t + o, n)));
    },
    async svg(b, add) {
      const doc = xml(str(b));
      doc.querySelectorAll('metadata, title, desc').forEach((el) => add('SVG', el.nodeName, el.textContent.trim()));
      const walk = doc.createTreeWalker(doc, NodeFilter.SHOW_COMMENT);
      while (walk.nextNode()) add('SVG', 'komentar', walk.currentNode.data);
      for (const el of doc.getElementsByTagName('*'))
        for (const a of el.attributes) if (/^(inkscape|sodipodi):/.test(a.name)) add('Data editor', a.name, a.value);
    },
    async pdf(b, add) {
      const { PDFDocument, PDFName, PDFDict, PDFRawStream, decodePDFRawStream } = PDFLib;
      const doc = await PDFDocument.load(b, { updateMetadata: false }), ctx = doc.context;
      add('Dokumen', 'Versi PDF', str(b, 5, 3));
      add('Dokumen', 'Jumlah halaman', doc.getPageCount());
      const info = ctx.trailerInfo.Info && ctx.lookup(ctx.trailerInfo.Info, PDFDict);
      if (info) for (const [k, raw] of info.entries()) {
        const v = ctx.lookup(raw);
        add('Info PDF', k.decodeText(), v.decodeText ? v.decodeText() : String(v));
      }
      for (const [, obj] of ctx.enumerateIndirectObjects()) {
        const meta = obj.dict?.get(PDFName.of('Type')) === PDFName.of('Metadata') && obj instanceof PDFRawStream;
        if (meta) tree(str(decodePDFRawStream(obj).decode()), 'XMP', add);
      }
    },
    async office(b, add) {
      const zip = await JSZip.loadAsync(b);
      for (const f of Object.values(zip.files)) {
        if (f.dir) continue;
        const ext = f.name.split('.').pop().toLowerCase();
        add('Isi arsip', f.name, f.date.toISOString().slice(0, 19).replace('T', ' '));
        if (/^docProps\/.*\.xml$|^meta\.xml$/.test(f.name)) tree(await f.async('string'), f.name, add);
        else if (/^(jpe?g|png|webp|gif)$/.test(ext))
          await read[ext === 'jpeg' ? 'jpg' : ext](await f.async('uint8array'), (g, k, v) => add(`${f.name}: ${g}`, k, v));
      }
    },
  };

  return async (bytes, ext) => {
    const rows = [];
    const key = ext === 'jpeg' ? 'jpg' : /^(docx|xlsx|pptx|odt|ods|odp)$/.test(ext) ? 'office' : ext;
    try { await read[key](bytes, (g, k, v) => rows.push([g, k, String(v).slice(0, 2000)])); }
    catch (e) { rows.push(['Peringatan', 'Pembacaan tidak lengkap', e.message]); }
    return rows;
  };
})();
