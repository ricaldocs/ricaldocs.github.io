(() => {
  const root = document.getElementById('hc');
  const $ = (s) => root.querySelector(s);
  const el = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const algorithms = {
    'MD5': ['createMD5'],
    'SHA-1': ['createSHA1'],
    'SHA-256': ['createSHA256'],
    'SHA-384': ['createSHA384'],
    'SHA-512': ['createSHA512'],
    'SHA3-256': ['createSHA3', 256],
    'BLAKE3': ['createBLAKE3'],
    'CRC32': ['createCRC32'],
  };
  const lengths = { 'MD5': 32, 'SHA-1': 40, 'SHA-256': 64, 'SHA-384': 96, 'SHA-512': 128, 'SHA3-256': 64, 'BLAKE3': 64, 'CRC32': 8 };
  const results = [];
  let generation = 0;
  let queue = Promise.resolve();

  for (const name of Object.keys(algorithms)) {
    const label = $('.chips').appendChild(el('label'));
    const box = Object.assign(el('input'), { type: 'checkbox', value: name, checked: name === 'SHA-256' || name === 'SHA-512' });
    label.append(box, el('span', name));
  }

  const tick = () => new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => { channel.port1.close(); resolve(); };
    channel.port2.postMessage(0);
  });

  function expected() {
    return $('#hc-expected').value.split('\n').map((line) => {
      const bsd = line.match(/^\s*[\w-]+ \((.+)\) = ([0-9a-f]+)\s*$/i);
      if (bsd) return { hash: bsd[2].toLowerCase(), name: bsd[1] };
      const gnu = line.trim().replace(/^(?:md5|sha-?\d+|blake3|crc32):\s*/i, '').match(/^([0-9a-f]{8,128})(?:\s+\*?(.+))?$/i);
      return gnu && { hash: gnu[1].toLowerCase(), name: gnu[2] };
    }).filter(Boolean);
  }

  function verdict(result) {
    const list = expected();
    const badge = result.badge;
    badge.hidden = !$('#hc-expected').value.trim();
    badge.classList.remove('bad');
    if (badge.hidden) return;
    const base = (n) => n?.split(/[\\/]/).pop();
    const digests = Object.entries(result.digests);
    const find = (entry) => digests.find(([, h]) => h === entry.hash);
    const fits = (entry) => digests.some(([a]) => lengths[a] === entry.hash.length);
    const named = list.filter((e) => base(e.name) === result.name);
    const pool = named.length ? named : list.filter((e) => !e.name);
    const match = pool.map(find).find(Boolean);
    const conflict = named.some((e) => fits(e) && !find(e));
    const renamed = list.find((e) => e.name && find(e));
    let text;
    let ok = false;
    if (match && !conflict) { ok = true; text = `Cocok (${match[0]})`; }
    else if (!list.length) text = 'Format pembanding tidak dikenali';
    else if (conflict || pool.some(fits)) text = 'Tidak cocok';
    else if (pool.length) text = 'Pilih algoritma yang sesuai, lalu hitung ulang';
    else if (renamed) { ok = true; text = `Cocok (${find(renamed)[0]}) dengan entri ${base(renamed.name)}`; }
    else text = 'Tidak ada di daftar pembanding';
    badge.textContent = text;
    badge.classList.toggle('bad', !ok);
  }

  async function createHashers(names, key) {
    return Promise.all(names.map(async (name) => {
      const [fn, bits] = algorithms[name];
      const make = () => hashwasm[fn](bits);
      const hasher = key && name !== 'CRC32' ? await hashwasm.createHMAC(make(), key) : await make();
      hasher.init();
      return [name, hasher];
    }));
  }

  function createCard(blob, name, job) {
    const card = $('ul').appendChild(el('li'));
    const skipsCrc = job.key && job.names.includes('CRC32');
    card.append(el('h2', name), el('small', `${blob.size.toLocaleString('id-ID')} byte${job.key ? ', HMAC' : ''}${skipsCrc ? ' (CRC32 tidak mendukung HMAC)' : ''}`));
    return card;
  }

  async function run(blob, name, job, card) {
    const bar = card.appendChild(Object.assign(el('progress'), { max: blob.size || 1, value: 0 }));
    try {
      const names = job.key ? job.names.filter((n) => n !== 'CRC32') : job.names;
      if (!names.length) throw new Error(job.names.length ? 'CRC32 tidak mendukung HMAC, pilih algoritma lain' : 'Pilih minimal satu algoritma');
      const hashers = await createHashers(names, job.key);
      const step = 4 * 1024 * 1024;
      for (let p = 0; p < blob.size; p += step) {
        const chunk = new Uint8Array(await blob.slice(p, p + step).arrayBuffer());
        if (job.generation !== generation) return;
        hashers.forEach(([, h]) => h.update(chunk));
        bar.value = p + chunk.length;
        await tick();
      }
      if (job.generation !== generation) return;
      const digests = Object.fromEntries(hashers.map(([n, h]) => [n, h.digest()]));
      const badge = card.appendChild(el('span', '', 'count'));
      const dl = card.appendChild(el('dl'));
      for (const [algorithm, hash] of Object.entries(digests)) {
        const row = dl.appendChild(el('div'));
        const value = el('dd', hash);
        const copy = Object.assign(el('button', 'Salin'), { type: 'button' });
        copy.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(hash);
            copy.textContent = 'Tersalin';
          } catch {
            getSelection().selectAllChildren(value.firstChild);
            copy.textContent = 'Terpilih, salin manual';
          }
          setTimeout(() => { copy.textContent = 'Salin'; }, 2000);
        });
        value.textContent = '';
        value.append(el('div', hash), copy);
        row.append(el('dt', algorithm), value);
      }
      const result = { name, digests, badge, hmac: Boolean(job.key) };
      results.push(result);
      verdict(result);
      $('#hc-export').hidden = false;
      $('#hc-total').textContent = `${results.length} hasil dihitung.`;
    } catch (err) {
      const reason = ['NotReadableError', 'NotFoundError'].includes(err.name) ? 'Berkas tidak bisa dibaca (folder, sudah dipindah, atau tanpa izin)' : err.message;
      card.append(el('p', `Gagal: ${reason}`));
    } finally {
      bar.remove();
    }
  }

  function add(items) {
    const job = { generation, key: $('#hc-key').value, names: [...root.querySelectorAll('.chips input:checked')].map((i) => i.value) };
    for (const [blob, name] of items) {
      const card = createCard(blob, name, job);
      queue = queue.then(() => job.generation === generation && run(blob, name, job, card));
    }
  }

  const drop = $('.drop');
  const input = drop.querySelector('input');
  input.addEventListener('change', () => { add([...input.files].map((f) => [f, f.name])); input.value = ''; });
  for (const type of ['dragover', 'dragleave', 'drop'])
    drop.addEventListener(type, (e) => {
      e.preventDefault();
      if (type === 'dragleave' && drop.contains(e.relatedTarget)) return;
      drop.classList.toggle('over', type === 'dragover');
      if (type === 'drop') add([...e.dataTransfer.files].map((f) => [f, f.name]));
    });
  for (const type of ['dragover', 'drop'])
    window.addEventListener(type, (e) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    });
  $('#hc-run').addEventListener('click', () => add([[new Blob([$('#hc-text').value]), 'teks']]));
  $('#hc-expected').addEventListener('input', () => results.forEach(verdict));
  $('#hc-clear').addEventListener('click', () => {
    generation += 1;
    results.length = 0;
    $('ul').replaceChildren();
    root.querySelectorAll('textarea, #hc-key').forEach((f) => { f.value = ''; });
    $('#hc-total').textContent = '';
    $('#hc-export').hidden = true;
  });
  $('#hc-export').addEventListener('click', () => {
    const lines = results.flatMap((r) => Object.entries(r.digests).map(([a, h]) => `${r.hmac ? 'HMAC-' : ''}${a} (${r.name}) = ${h}`));
    const a = Object.assign(el('a'), { href: URL.createObjectURL(new Blob([lines.join('\n') + '\n'])), download: 'CHECKSUMS.txt' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
})();
