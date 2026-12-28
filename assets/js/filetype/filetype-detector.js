(() => {
  const root = document.getElementById('ft');
  const $ = (s) => root.querySelector(s);
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text || '', className: cls || '' });
  const type = (label, exts, exec) => ({ label, exts: exts.split(' '), exec });
  const bytes = (hex) => hex.split(' ').map((h) => parseInt(h, 16));
  const str = (b, from, len) => String.fromCharCode(...b.subarray(from, from + len));
  const has = (b, sig, at = 0) => sig.every((v, i) => b[at + i] === v);

  const signatures = [
    ['89 50 4e 47 0d 0a 1a 0a', type('Gambar PNG', 'png apng')],
    ['ff d8 ff', type('Gambar JPEG', 'jpg jpeg jfif')],
    ['47 49 46 38', type('Gambar GIF', 'gif')],
    ['49 49 2a 00', type('Gambar TIFF', 'tif tiff dng nef arw cr2')],
    ['4d 4d 00 2a', type('Gambar TIFF', 'tif tiff dng nef')],
    ['00 00 01 00', type('Ikon ICO', 'ico')],
    ['38 42 50 53', type('Dokumen Photoshop', 'psd psb')],
    ['52 61 72 21 1a 07', type('Arsip RAR', 'rar cbr')],
    ['37 7a bc af 27 1c', type('Arsip 7-Zip', '7z')],
    ['1f 8b', type('Arsip Gzip', 'gz tgz svgz')],
    ['42 5a 68', type('Arsip Bzip2', 'bz2 tbz2')],
    ['fd 37 7a 58 5a 00', type('Arsip XZ', 'xz txz')],
    ['28 b5 2f fd', type('Arsip Zstandard', 'zst')],
    ['d0 cf 11 e0 a1 b1 1a e1', type('Dokumen Office lama atau installer MSI', 'doc dot xls xlt ppt pps pot msi msp mst msg vsd pub db')],
    ['7b 5c 72 74 66', type('Dokumen RTF', 'rtf doc')],
    ['7f 45 4c 46', type('Program Linux (ELF)', 'elf so o bin ko appimage node axf out', true)],
    ['4d 5a', type('Program Windows (PE)', 'exe dll scr sys com cpl ocx efi pyd drv mui ax', true)],
    ['cf fa ed fe', type('Program macOS (Mach-O)', 'dylib bundle o so node', true)],
    ['64 65 78 0a', type('Kode Android (DEX)', 'dex', true)],
    ['4c 00 00 00 01 14 02 00', type('Pintasan Windows (LNK)', 'lnk', true)],
    ['23 21', { ...type('Skrip dengan shebang', 'sh bash zsh py pl rb js mjs cjs ts lua awk php ps1 command tool run', true), text: true }],
    ['00 61 73 6d', type('WebAssembly', 'wasm', true)],
    ['66 4c 61 43', type('Audio FLAC', 'flac')],
    ['4f 67 67 53', type('Media Ogg', 'ogg oga ogv opus')],
    ['49 44 33', type('Audio MP3', 'mp3')],
    ['4d 54 68 64', type('Musik MIDI', 'mid midi')],
    ['1a 45 df a3', type('Video Matroska atau WebM', 'mkv webm mka')],
    ['53 51 4c 69 74 65 20 66 6f 72 6d 61 74 20 33 00', type('Basis data SQLite', 'db sqlite sqlite3')],
    ['77 4f 46 46', type('Font WOFF', 'woff')],
    ['77 4f 46 32', type('Font WOFF2', 'woff2')],
    ['00 01 00 00 00', type('Font TrueType', 'ttf')],
    ['4f 54 54 4f', type('Font OpenType', 'otf')],
  ].map(([hex, t]) => [bytes(hex), t]);

  const zipExts = 'zip xpi whl cbz kmz vsix nupkg';
  const zipKinds = [
    [(n) => n.includes('word/document.xml'), type('Dokumen Word', 'docx docm dotx zip')],
    [(n) => n.includes('xl/workbook.xml'), type('Lembar kerja Excel', 'xlsx xlsm xltx zip')],
    [(n) => n.includes('ppt/presentation.xml'), type('Presentasi PowerPoint', 'pptx pptm ppsx zip')],
    [(n) => n.includes('AndroidManifest.xml'), type('Aplikasi Android (APK)', 'apk zip', true)],
    [(n) => n.includes('META-INF/MANIFEST.MF'), type('Arsip Java (JAR)', 'jar war ear zip', true)],
  ];

  async function zipNames(file) {
    const tail = new Uint8Array(await file.slice(-65557).arrayBuffer());
    const view = new DataView(tail.buffer);
    for (let i = tail.length - 22; i >= 0; i--) {
      if (view.getUint32(i, true) !== 0x06054b50) continue;
      const size = view.getUint32(i + 12, true);
      const offset = view.getUint32(i + 16, true);
      const dir = new Uint8Array(await file.slice(offset, offset + Math.min(size, 4e6)).arrayBuffer());
      const d = new DataView(dir.buffer);
      const names = [];
      for (let p = 0; p + 46 <= dir.length && d.getUint32(p, true) === 0x02014b50;) {
        const len = d.getUint16(p + 28, true);
        names.push(new TextDecoder().decode(dir.subarray(p + 46, p + 46 + len)));
        p += 46 + len + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
      }
      return names;
    }
    return [];
  }

  async function detect(file) {
    const b = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
    if (has(b, bytes('50 4b 03 04')) || has(b, bytes('50 4b 05 06'))) {
      const head = str(b, 30, 90);
      if (head.startsWith('mimetypeapplication/epub+zip')) return type('E-book EPUB', 'epub zip');
      const odf = head.match(/^mimetypeapplication\/vnd\.oasis\.opendocument\.(text|spreadsheet|presentation)/);
      if (odf) return type('Dokumen OpenDocument', `${{ text: 'odt', spreadsheet: 'ods', presentation: 'odp' }[odf[1]]} zip`);
      const names = await zipNames(file);
      return zipKinds.find(([test]) => test(names))?.[1] || type('Arsip ZIP', zipExts);
    }
    if (str(b, 0, 4) === 'RIFF') {
      const kind = str(b, 8, 4);
      if (kind === 'WEBP') return type('Gambar WebP', 'webp');
      if (kind === 'WAVE') return type('Audio WAV', 'wav');
      if (kind === 'AVI ') return type('Video AVI', 'avi');
    }
    if (str(b, 4, 4) === 'ftyp') {
      const brand = str(b, 8, 4);
      if (brand === 'crx ') return type('Foto RAW Canon', 'cr3');
      if (/^(mif1|msf1)/.test(brand) && /avi[fs]/.test(str(b, 16, 32))) return type('Gambar AVIF', 'avif');
      if (/^(heic|heix|mif1|msf1)/.test(brand)) return type('Gambar HEIF', 'heic heif');
      if (/^avi[fs]/.test(brand)) return type('Gambar AVIF', 'avif');
      if (brand.startsWith('M4A')) return type('Audio MP4', 'm4a m4b mp4');
      if (brand === 'qt  ') return type('Video QuickTime', 'mov qt');
      return type('Video atau audio MP4', 'mp4 m4v m4a mov 3gp 3g2');
    }
    if (b.length >= 8 && has(b, bytes('ca fe ba be'))) {
      return new DataView(b.buffer).getUint32(4) < 20 ? type('Program macOS universal', 'dylib bundle', true) : type('Kelas Java', 'class', true);
    }
    const found = signatures.find(([sig]) => has(b, sig));
    if (found) return found[1];
    if (str(b, 0, 1024).includes('%PDF-')) return type('Dokumen PDF', 'pdf ai');
    if (str(b, 0, 2) === 'BM' && str(b, 6, 4) === '\0\0\0\0') return type('Gambar BMP', 'bmp dib');
    if (str(b, 257, 5) === 'ustar') return type('Arsip TAR', 'tar');
    if (str(new Uint8Array(await file.slice(32769, 32774).arrayBuffer()), 0, 5) === 'CD001') return type('Citra disk ISO', 'iso');
    if (b[0] === 0xff && (b[1] & 0xe6) === 0xe2) return type('Audio MP3', 'mp3');
    const utf16 = has(b, [0xff, 0xfe]) || has(b, [0xfe, 0xff]);
    if (!utf16) {
      if (b.includes(0)) return null;
      try { new TextDecoder('utf-8', { fatal: true }).decode(b, { stream: true }); } catch { return null; }
    }
    const encoding = has(b, [0xff, 0xfe]) ? 'utf-16le' : has(b, [0xfe, 0xff]) ? 'utf-16be' : 'utf-8';
    const text = new TextDecoder(encoding).decode(b).trimStart().toLowerCase();
    if (/^(<!doctype html|<html)/.test(text)) return { ...type('Halaman HTML', 'html htm'), text: true };
    if (/^(<\?xml[^>]*>\s*)?<svg/.test(text)) return { ...type('Gambar SVG', 'svg'), text: true };
    return { ...type('Teks biasa', 'txt csv tsv md json xml yml yaml toml ini cfg conf log css js mjs ts py sh bat cmd ps1 vbs sql c h cpp java go rs php rb srt vtt html htm svg eml ics vcf'), text: true };
  }

  const known = new Set([...signatures.flatMap(([, t]) => t.exts), ...'docx xlsx pptx odt ods odp epub apk jar zip pdf bmp tar iso webp wav avi mp4 m4a mov heic avif'.split(' ')]);
  for (const generic of 'bin o so ko db out node sys com bundle run tool command sh bash zsh py pl rb js mjs cjs ts lua awk php ps1'.split(' ')) known.delete(generic);
  const decoys = new Set([...known, ...'txt csv rtf doc xls ppt'.split(' ')]);
  const risky = /^(exe|scr|com|bat|cmd|ps1|vbs|js|jar|msi|lnk|apk|sh|hta)$/;

  function judge(file, t, ext, parts) {
    if (!file.size) return ['Berkas kosong', true];
    const warn = [];
    if (/[\u202a-\u202e\u2066-\u2069]/.test(file.name)) warn.push('Nama memakai karakter pembalik arah teks.');
    if (parts.length > 2 && risky.test(ext) && decoys.has(parts.at(-2))) warn.push('Ekstensi ganda menyamarkan berkas yang bisa dijalankan.');
    let verdict;
    let bad = false;
    if (t && ext && t.exts.includes(ext)) verdict = 'Ekstensi cocok';
    else if (t?.exec && ext && (!t.text || known.has(ext))) [verdict, bad] = ['Berbahaya: program dengan ekstensi menyamar', true];
    else if (t && !t.text && ext) [verdict, bad] = ['Ekstensi tidak cocok', true];
    else if (ext && known.has(ext)) [verdict, bad] = [`Isi tidak sesuai format .${ext}`, true];
    else verdict = t && !ext ? 'Tanpa ekstensi' : 'Tidak bisa dipastikan';
    if (warn.length && !bad) [verdict, bad] = ['Waspada', true];
    return [verdict, bad, warn];
  }

  let generation = 0;
  let count = 0;
  let flagged = 0;
  let queue = Promise.resolve();

  async function inspect(file, card, mine) {
    try {
      const t = await detect(file);
      const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      if (mine !== generation) return;
      const clean = file.name.toLowerCase().replace(/[. ]+$/, '').replace(/^\.+/, '').replace(/\.so(\.\d+)+$/, '.so');
      const parts = clean.split('.').map((part) => part.trim());
      const ext = parts.length > 1 ? parts.at(-1) : '';
      const [verdict, bad, warn = []] = judge(file, t, ext, parts);
      if (bad) flagged += 1;
      card.append(el('span', verdict, bad ? 'count bad' : 'count'));
      const dl = card.appendChild(el('dl'));
      const rows = [
        ['Tipe asli', file.size ? t?.label || 'Tidak dikenali' : '-'],
        ['Ekstensi nama', ext ? `.${ext}` : 'tidak ada'],
        ['Ekstensi wajar', t ? t.exts.slice(0, 5).map((e) => `.${e}`).join(', ') : '-'],
        ['Byte awal', Array.from(head, (v) => v.toString(16).padStart(2, '0')).join(' ') || '-'],
      ];
      for (const [k, v] of rows) dl.appendChild(el('div')).append(el('dt', k), el('dd', v));
      warn.forEach((w) => card.append(el('p', w)));
    } catch {
      card.append(el('p', 'Gagal: berkas tidak bisa dibaca (folder, sudah dipindah, atau tanpa izin).'));
    }
    if (mine === generation) $('#ft-total').textContent = `${++count} berkas diperiksa, ${flagged} perlu diwaspadai.`;
  }

  function add(files) {
    const mine = generation;
    for (const file of files) {
      const card = $('ul').appendChild(el('li'));
      const name = file.name.replace(/[\u202a-\u202e\u2066-\u2069]/g, (c) => `[U+${c.charCodeAt(0).toString(16).toUpperCase()}]`);
      card.append(el('h2', name), el('small', `${file.size.toLocaleString('id-ID')} byte`));
      $('#ft-clear').hidden = false;
      queue = queue.then(() => mine === generation && inspect(file, card, mine));
    }
  }

  const drop = $('.drop');
  const input = drop.querySelector('input');
  input.addEventListener('change', () => { add([...input.files]); input.value = ''; });
  for (const name of ['dragover', 'drop'])
    window.addEventListener(name, (e) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      e.preventDefault();
      drop.classList.toggle('over', name === 'dragover' && drop.contains(e.target));
      if (name === 'drop') add([...e.dataTransfer.files]);
    });
  drop.addEventListener('dragleave', (e) => { if (!drop.contains(e.relatedTarget)) drop.classList.remove('over'); });
  $('#ft-clear').addEventListener('click', () => {
    generation += 1;
    count = 0;
    flagged = 0;
    $('ul').replaceChildren();
    $('#ft-total').textContent = '';
    $('#ft-clear').hidden = true;
  });
})();
