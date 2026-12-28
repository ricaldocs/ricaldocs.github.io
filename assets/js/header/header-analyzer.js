(() => {
  const root = document.getElementById('mh');
  const $ = (s) => root.querySelector(s);
  const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text || '', className: cls || '' });
  const input = $('#mh-input');

  const headerBlock = (raw) => raw.replace(/\r\n?/g, '\n').replace(/^\s+/, '').split(/\n[ \t]*\n/)[0];

  function parse(raw) {
    const headers = [];
    let current = null;
    for (const line of headerBlock(raw).split('\n')) {
      if (/^[ \t]/.test(line)) {
        if (current) current.value = `${current.value} ${line.trim()}`.trim();
        continue;
      }
      const m = line.match(/^([!-9;-~]+):[ \t]*(.*)$/);
      current = m ? { name: m[1].toLowerCase(), value: m[2].trim() } : null;
      if (current) headers.push(current);
    }
    return headers;
  }

  // Kata berurutan dengan charset sama digabung per byte agar karakter multibyte yang terbelah tetap utuh.
  function decode(value) {
    const word = /=\?([^?*]+)(?:\*[^?]*)?\?([bq])\?([^?]*)\?=/gi;
    return value.replace(/(?:=\?[^?]+\?[bq]\?[^?]*\?=\s*)*=\?[^?]+\?[bq]\?[^?]*\?=/gi, (run) => {
      try {
        const groups = [];
        for (const [, charset, kind, data] of run.matchAll(word)) {
          const binary = kind.toLowerCase() === 'b' ? atob(data) : data.replace(/_/g, ' ').replace(/=([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
          const key = charset.toLowerCase();
          if (groups.at(-1)?.key === key) groups.at(-1).binary += binary;
          else groups.push({ key, binary });
        }
        return groups.map((g) => new TextDecoder(g.key).decode(Uint8Array.from(g.binary, (c) => c.charCodeAt(0)))).join('');
      } catch {
        return run;
      }
    });
  }

  function address(value = '') {
    const angle = [...value.matchAll(/<([^<>]*)>/g)].at(-1);
    const email = (angle ? angle[1] : value.match(/[^\s<>",;]+@[^\s<>",;]+/)?.[0] || '').trim();
    const domain = email.includes('@') ? email.split('@').pop().toLowerCase().replace(/\.$/, '') : '';
    return { email, domain, name: angle ? decode(value.slice(0, angle.index)).replace(/"/g, '').trim() : '' };
  }

  const org = (domain) => {
    const p = domain.split('.');
    const second = p.length > 2 && p.at(-1).length === 2 && /^(co|com|ac|or|go|web|net|org|sch|my|biz|mil|desa|ponpes|gov|edu)$/.test(p.at(-2));
    return p.slice(second ? -3 : -2).join('.');
  };
  const same = (a, b) => org(a) === org(b);
  // Komentar (dalam kurung) diganti spasi sepanjang aslinya, sehingga posisi karakter tidak bergeser.
  const mask = (v) => {
    let out = v;
    let before;
    do { before = out; out = out.replace(/\([^()]*\)/g, (c) => ' '.repeat(c.length)); } while (out !== before);
    return out;
  };

  function authentication(headers) {
    const first = (name) => headers.find((h) => h.name === name)?.value;
    const main = first('authentication-results') || first('arc-authentication-results') || '';
    const parts = mask(main).replace(/\s*=\s*/g, '=').split(';').map((p) => p.trim()).filter(Boolean);
    if (/^i=\d+$/.test(parts[0])) parts.shift();
    const read = (method) => parts.filter((p) => p.toLowerCase().startsWith(`${method}=`)).map((p) => ({
      result: p.slice(method.length + 1).match(/^\w*/)[0].toLowerCase(),
      domain: (p.match(/header\.(?:d|i|from)="?(?:[^\s@;]*@)?([^\s;"]+)/i)?.[1] || '').toLowerCase(),
    }));
    const found = { spf: read('spf'), dkim: read('dkim'), dmarc: read('dmarc') };
    const spf = first('received-spf')?.match(/^\w+/)?.[0].toLowerCase();
    if (!found.spf.length && spf) found.spf = [{ result: spf, domain: '' }];
    // Microsoft 365 tidak mencantumkan nama server: bagian pertama langsung berupa hasil.
    return { ...found, server: parts[0]?.includes('=') ? '' : parts[0]?.split(/\s+/)[0] || '' };
  }

  const duration = (s) => {
    if (s < 60) return `${s} detik`;
    if (s < 3600) return `${Math.floor(s / 60)} menit ${s % 60} detik`;
    return `${Math.floor(s / 3600)} jam ${Math.floor((s % 3600) / 60)} menit`;
  };

  function hops(headers) {
    let last = null;
    return headers.filter((h) => h.name === 'received').reverse().map((h) => {
      const cut = mask(h.value).lastIndexOf(';');
      const route = cut < 0 ? h.value : h.value.slice(0, cut);
      const bare = mask(route);
      const time = cut < 0 ? NaN : Date.parse(mask(h.value.slice(cut + 1)).trim());
      const delay = Number.isNaN(time) || last === null ? null : Math.round((time - last) / 1000);
      if (!Number.isNaN(time)) last = time;
      const start = bare.match(/^from\s+/i)?.[0].length;
      const by = bare.match(/(?:^|\s)by\s+(\S+)/i);
      const from = start ? route.slice(start, by ? by.index : route.length) : '';
      return {
        from: mask(from).replace(/\s+/g, ' ').trim() || '-',
        ip: from.match(/[[(](?:IPv6:)?((?:\d{1,3}\.){3}\d{1,3}|[0-9a-f]*:[0-9a-f]*:[0-9a-f:.]*)[\])]/i)?.[1] || '-',
        by: by?.[1] || '-',
        via: bare.match(/\swith\s+(\S+)/i)?.[1] || '-',
        time: Number.isNaN(time) ? '-' : new Date(time).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'long' }),
        delay,
      };
    });
  }

  function card(title, rows, badge, bad) {
    const li = $('ul').appendChild(el('li'));
    li.append(el('h2', title));
    if (badge) li.append(el('span', badge, bad ? 'count bad' : 'count'));
    const dl = li.appendChild(el('dl'));
    for (const [k, v] of rows) dl.appendChild(el('div')).append(el('dt', k), el('dd', v));
  }

  function clear() {
    $('ul').replaceChildren();
    $('#mh-total').textContent = '';
  }

  function analyze() {
    clear();
    const headers = parse(input.value);
    const get = (name) => headers.find((h) => h.name === name)?.value || '';
    if (!get('from') && !get('received')) {
      $('#mh-total').textContent = 'Header email tidak ditemukan. Salin header lengkap, termasuk baris From dan Received.';
      return;
    }
    const from = address(get('from'));
    const replies = (get('reply-to').match(/[^\s<>",;:()]+@[^\s<>",;:()]+/g) || []).map(address);
    const reply = replies.find((r) => from.domain && !same(r.domain, from.domain)) || address(get('reply-to'));
    const bounce = address(get('return-path'));
    const auth = authentication(headers);
    const warnings = [];
    if (!from.domain) warnings.push('Alamat pengirim (From) tidak ada atau tidak terbaca.');
    if (headers.filter((h) => h.name === 'from').length > 1) warnings.push('Ada lebih dari satu baris From.');
    if (reply.domain && from.domain && !same(reply.domain, from.domain)) warnings.push(`Balasan diarahkan ke domain lain: ${reply.domain}`);
    if (bounce.domain && from.domain && !same(bounce.domain, from.domain)) warnings.push(`Return-Path memakai domain lain: ${bounce.domain} (lazim pada layanan pengirim massal)`);
    const shown = from.name.match(/@([\w-]+(?:\.[\w-]+)+)/)?.[1].toLowerCase();
    if (shown && from.domain && !same(shown, from.domain)) warnings.push(`Nama pengirim mencantumkan ${shown}, tetapi alamat aslinya ${from.domain}.`);
    if (/(^|\.)xn--|[^\x00-\x7f]/.test(from.domain)) warnings.push('Domain pengirim memakai karakter internasional yang bisa meniru domain lain.');
    for (const method of ['spf', 'dkim', 'dmarc']) {
      const list = auth[method];
      if (!list.length) warnings.push(`Hasil ${method.toUpperCase()} tidak tercatat.`);
      else if (!list.some((r) => r.result === 'pass')) warnings.push(`${method.toUpperCase()} tidak lulus (${list[0].result || 'tidak diketahui'}).`);
    }
    const signed = auth.dkim.filter((r) => r.result === 'pass' && r.domain);
    const dmarcPass = auth.dmarc.some((r) => r.result === 'pass');
    if (!dmarcPass && from.domain && signed.length && !signed.some((r) => same(r.domain, from.domain))) warnings.push(`Tanda tangan DKIM berasal dari domain lain: ${signed[0].domain}`);

    card('Ringkasan', [
      ['Dari', decode(get('from')) || '-'],
      ['Kepada', decode(get('to')) || '-'],
      ['Subjek', decode(get('subject')) || '-'],
      ['Tanggal', get('date') || '-'],
      ['Balas ke', reply.email || '-'],
      ['Return-Path', bounce.email || '-'],
    ], warnings.length ? `${warnings.length} hal perlu diperiksa` : 'Tidak ada tanda mencurigakan di header', warnings.length > 0);
    warnings.forEach((w) => $('li dl').before(el('p', w, 'warn')));
    card('Autentikasi', [
      ...['spf', 'dkim', 'dmarc'].map((m) => [m.toUpperCase(), auth[m].map((r) => `${r.result}${r.domain ? ` (${r.domain})` : ''}`).join(', ') || 'tidak tercatat']),
      ['Dicatat oleh', auth.server || '-'],
    ]);
    const route = hops(headers);
    route.forEach((h, i) => card(`Lompatan ${i + 1} dari ${route.length}`, [
      ['Dari', h.from], ['IP', h.ip], ['Ke', h.by], ['Protokol', h.via], ['Waktu', h.time],
      ['Jeda', h.delay === null ? '-' : h.delay < 0 ? 'jam server tidak sinkron' : duration(h.delay)],
    ]));
    $('#mh-total').textContent = `Analisis selesai: ${route.length} lompatan, ${warnings.length} peringatan.`;
  }

  const file = $('input[type="file"]');
  async function load(chosen) {
    if (!chosen) return;
    try {
      input.value = headerBlock(await chosen.slice(0, 200000).text());
      analyze();
    } catch {
      $('#mh-total').textContent = 'Berkas tidak bisa dibaca.';
    }
  }
  file.addEventListener('change', () => {
    const chosen = file.files[0];
    file.value = '';
    load(chosen);
  });
  input.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); });
  input.addEventListener('drop', (e) => {
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    load(e.dataTransfer.files[0]);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) analyze(); });
  $('#mh-run').addEventListener('click', analyze);
  $('#mh-clear').addEventListener('click', () => { input.value = ''; clear(); input.focus(); });
})();
