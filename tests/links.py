#!/usr/bin/env python3
"""Writes hundreds of cards with random content into links and QR addresses and reads them back:
they must come out exactly the same. Run it after changing share/bits.js, share/compact.js or a list
that links point to.      pip install playwright && playwright install chromium && python3 tests/links.py"""
import functools, http.server, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(Path(__file__).resolve().parent.parent)))
threading.Thread(target=server.serve_forever, daemon=True).start()
JS = r"""async () => {
  const m = f => import(new URL('js/' + f, location.href));
  const [L, S, D, K, P, G, R, T, C, F] = await Promise.all(['share/link.js', 'core/state.js', 'data/demos.js', 'skins/look.js', 'gift/paper.js', 'data/gifts.js', 'gift/ribbon.js', 'data/stickers.js', 'card/covers.js', 'data/defaults.js'].map(m));
  const { PRESETS } = await m('data/presets.js'), { SKINS } = await m('skins/skins.js');
  const any = l => l[Math.floor(Math.random() * l.length)], maybe = p => Math.random() < p, int = n => Math.floor(Math.random() * n);
  const bits = ['Merry ', 'CHRISTMAS', 'iPhone', '圣诞快乐', '聖誕快樂', '😂', '❤️', 'メリー', 'さむいね', '2027!', '，', '\n', 'ok lah', 'é', '龘', '한국', '“好”', ' ', 'Eh JOM', '👨‍👩‍👧'];
  const text = n => Array.from({ length: 1 + int(n) }, () => any(bits)).join('').trim() || 'a';
  const bad = [], sizes = {};
  const check = (doc, name) => {
    const a = L.docToState(doc), re = maybe(0.3) ? S.newCardId() : '', link = L.linkOf(re ? { ...a, re } : a), qr = L.qrUrl(link);
    if ((L.stateFromHash(link.slice(link.indexOf('#'))).re || '') !== re) bad.push(['reply', re]);
    for (const u of [link, qr]) {
      const b = L.docToState(L.stateToDoc(L.stateFromHash(u.slice(u.indexOf('#')))));
      const flat = s => JSON.stringify(s, Object.keys(s).sort()) + JSON.stringify(s.g) + JSON.stringify(s.f);
      if (flat(a) !== flat(b) && bad.length < 4) bad.push([name, flat(a), flat(b)]);
    }
    if (name) sizes[name] = link.length - link.indexOf('#');
  };
  PRESETS.forEach(p => check(D.presetDoc(p, { to: '小明' }), p.id));
  check(D.presetDoc(PRESETS[1], { to: '小明', from: 'YUELL', text: '亲爱的\n圣诞快乐\n今年辛苦了\n明年也要\n开开心心\n一起加油' }), 'own words');
  const own = D.presetDoc(PRESETS[1], { to: '小明', from: 'YUELL', text: '亲爱的\n圣诞快乐\n今年辛苦了\n明年也要\n开开心心\n一起加油' });
  own.card.msg = '圣诞快乐！\n今年谢谢你陪我走过那么多难熬的日子，\n明年也要一起去旅行，一起吃好吃的。'; own.gifts[0].note = '这是我找了很久才找到的，希望你喜欢！';
  check(own, 'own words, letter and note');
  for (let i = 0; i < 400; i += 1) {
    let d = D.presetDoc(any(PRESETS));
    if (maybe(0.5)) d = K.withPage(d, any([...SKINS.map(s => s.id), '']));
    if (maybe(0.4)) d.card.cover = any(C.COVERS).id;
    if (maybe(0.5)) d.text = text(12);
    if (maybe(0.5)) d.sides = [0, 1, 2].map(() => (maybe(0.3) ? null : text(8)));
    if (maybe(0.5)) d.card.msg = text(9).slice(0, 120);
    if (maybe(0.5)) d.to = text(2).slice(0, 12).trim(); if (maybe(0.3)) d.from = text(2).slice(0, 12).trim();
    if (maybe(0.3)) d.color.palette = any(F.PALETTES).id; if (maybe(0.2)) d.color.custom = ['#012345', '#abcdef', '#00ff00'];
    if (maybe(0.2)) d.color.zh = !d.color.zh; if (maybe(0.2)) d.typo.bold = false; if (maybe(0.2)) d.typo.cjkRegion = 'traditional'; if (maybe(0.2)) d.typo.fontStyle = any(['modern', 'serif', 'cute', 'own']);
    if (maybe(0.4)) { d.typo.rowGap = any([4, 0, 7]); d.typo.letterSpacing = -0.02; d.typo.boxH = 110; }
    d.card.peek = maybe(0.3);
    if (maybe(0.5)) d.gifts = Array.from({ length: int(7) }, () => { const p = any(P.PAPERS); return { item: any(G.GIFTS.filter(g => g.id !== 'polaroid')).id, name: maybe(0.3) ? text(2).slice(0, 16) : '', note: maybe(0.5) ? text(4).slice(0, 60) : '', paper: { p: p.id, c: int(p.palettes.length) }, ribbon: { style: any(['cross', 'band', 'none']), c: any(R.RIBBONS).id }, stickers: Array.from({ length: int(4) }, () => ({ id: any(T.STICKERS).id, x: Math.round(int(128) * 1000 / 127) / 1000, y: Math.round(int(128) * 1000 / 127) / 1000, r: int(12) })) }; });
    if (maybe(0.1)) d.gifts = [{ ...D.presetDoc(PRESETS[5]).gifts[0], photo: btoa('x'.repeat(300) + 'yz') }];
    if (d.gifts.some(g => g.photo)) { const a = L.docToState(d), l = L.linkOf(a); if (JSON.stringify(L.stateFromHash(l.slice(l.indexOf('#'))).g) !== JSON.stringify(a.g)) bad.push(['photo']); } else check(d, '');
  }
  return { bad, sizes };
}"""
with sync_playwright() as p:
    page = p.chromium.launch().new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/dev.html')
    out = page.evaluate(JS)
    for name, n in out['sizes'].items(): print(f'{n:4d}  {name}')
    for b in out['bad']: print('DIFFERENT', *b, sep='\n  ')
    print('ok' if not out['bad'] else 'FAILED')
