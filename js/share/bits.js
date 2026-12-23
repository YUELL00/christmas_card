// Bits in, bits out: what a link is made of. A link is a row of bits; written six at a time it is the text
// after # (A–Z a–z 0–9 - _), five at a time the capitals inside a QR code.
//
// Text is the longest thing in a link, so it has a code of its own (str): the commoner a character, the
// fewer bits. There are four small alphabets (abc, ABC, Chinese, Japanese) and a sign for changing between
// them. An English letter takes about 5 bits instead of 8, a Chinese character 7–15 instead of 16–24.
//
// ⚠ Links depend on these tables: once links are out in the world they must not change.

const LINK = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const QR = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

// ---------------- the alphabets ----------------
// Each: a list of tiers [opening bits, bits of the place in the tier, its characters].
const LETTERS = [' etaoins', 'rhldumygcwpb\n.,!', 'fvkxjqz’?\'-:;()&0123456789"/+~…#'];
const HAN = [
  '\n，。！？ 的你我是不了一有在人这个来们到说要就好也会大家快乐圣诞礼物年今明天新都没想看吃吗啦哦呀吧爱谢很起去过给',
  '0123456789、：；…～—（）「」《》·“”上下中出和为子那得着自后以可她他生里道样能多事对心把小么之己时用还只最第当见让请写信卡祝福平安健康喜欢开笑哭朋友亲宝贝老师爸妈哥姐弟妹儿女孩兄闺蜜同学事夏秋冬春雪花树星月夜晚早安睡觉梦醒暖冷热火锅奶茶咖啡酒饭吧跨旧回忆照片陪伴身边永远一直起走路旅行玩闹闲忙累辛苦努力加油顺利发财红包钱贵便宜送收拆打开包装丝带惊真假话记忘等再又更太非常特别特点可能因所但如果虽然已经现在前面左右外手眼睛头发脸嘴声音歌听读书电影游戏工作班放假别难受过抱牵亲吻恋单身对象结婚约迟到洗碗谁哪什怎几岁两三四五六七八九十百千万半次件张句份'
];
const uniq = s => [...new Set(s)];
const seen = new Set(HAN[0]);
const HAN2 = uniq(HAN[1]).filter(c => !seen.has(c)).slice(0, 256);
// the 3755 everyday characters, in the order of the old Chinese standard (every browser knows it)
const everyday = (() => {
  const bytes = [];
  for (let a = 0xb0; a <= 0xd7; a += 1) for (let b = 0xa1; b <= 0xfe; b += 1) if (a < 0xd7 || b <= 0xf9) bytes.push(a, b);
  return [...new TextDecoder('gbk').decode(Uint8Array.from(bytes))];
})();
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String.fromCharCode(from + i));
const ALPHABETS = [
  [['0', 3, [...LETTERS[0]]], ['10', 4, [...LETTERS[1]]], ['110', 5, [...LETTERS[2]]]],
  [['0', 3, [...LETTERS[0].toUpperCase()]], ['10', 4, [...LETTERS[1].toUpperCase()]], ['110', 5, [...LETTERS[2].toUpperCase()]]],
  [['0', 6, uniq(HAN[0]).slice(0, 64)], ['10', 8, HAN2], ['110', 12, everyday]],
  [['0', 7, [...range(0x3041, 0x3096), ...'\n、。！？ー…「」 ・〜']], ['10', 7, range(0x30a1, 0x30fc)], ['110', 12, everyday]]
].map(tiers => {
  const code = new Map();
  tiers.forEach(([open, n, list]) => list.forEach((ch, i) => { if (!code.has(ch)) code.set(ch, open + i.toString(2).padStart(n, '0')); }));
  return { tiers, code };
});
// after 111: the end; one character of the other case; one character by its number; or the next alphabet
const END = '111000', OTHER_CASE = '111001', RAW = '111010', TURN = ['111100', '111101', '111110', '111111'];

export class Bits {
  constructor(bits = '') { this.b = bits; this.p = 0; }

  // ---- writing ----
  put(value, n) { this.b += Math.floor(value).toString(2).padStart(n, '0').slice(-n); return this; }
  flag(v) { this.b += v ? '1' : '0'; return !!v; }
  // a whole number of any size, small ones short: three bits at a time, each group saying whether more follow
  num(v) {
    let n = Math.max(0, Math.floor(v));
    do { const low = n % 8; n = Math.floor(n / 8); this.flag(n > 0); this.put(low, 3); } while (n > 0);
  }
  int(v) { this.num(v >= 0 ? v * 2 : -v * 2 - 1); }
  str(text) {
    let now = 0;
    for (const ch of String(text)) {
      let code = ALPHABETS[now].code.get(ch);
      if (!code) {
        const other = now < 2 && ALPHABETS[1 - now].code.get(ch), to = ALPHABETS.findIndex(a => a.code.has(ch));
        // a capital at the start of a word does not change the alphabet; a second one in a row does
        if (other && !this.capital) { code = OTHER_CASE + other; this.capital = true; this.b += code; continue; }
        if (to < 0) { for (let i = 0; i < ch.length; i += 1) { this.b += RAW; this.put(ch.charCodeAt(i), 16); } continue; }
        now = other ? 1 - now : to;
        this.b += TURN[now];
        code = ALPHABETS[now].code.get(ch);
      }
      this.capital = false;
      this.b += code;
    }
    this.capital = false;
    this.b += END;
  }

  // ---- reading ----
  get(n) { if (this.p + n > this.b.length) throw new Error('short'); const v = parseInt(this.b.slice(this.p, this.p + n), 2); this.p += n; return v; }
  is() { return this.get(1) === 1; }
  readNum() { let v = 0, m = 1, more; do { more = this.is(); v += this.get(3) * m; m *= 8; } while (more); return v; }
  readInt() { const u = this.readNum(); return u % 2 ? -(u + 1) / 2 : u / 2; }
  letter(now) {
    const { tiers } = ALPHABETS[now], k = this.is() ? (this.is() ? 2 : 1) : 0;
    if (k === 2 && this.is()) return null;
    return tiers[k][2][this.get(tiers[k][1])] || '';
  }
  readStr() {
    let now = 0, out = '';
    for (;;) {
      const ch = this.letter(now);
      if (ch !== null) { out += ch; continue; }
      const sign = this.get(3);
      if (sign === 0) return out;
      if (sign === 1) out += this.letter(1 - now) || '';
      else if (sign === 2) out += String.fromCharCode(this.get(16));
      else if (sign >= 4) now = sign - 4;
    }
  }

  // ---- as text ----
  text(form = 'link') {
    const n = form === 'qr' ? 5 : 6, set = form === 'qr' ? QR : LINK;
    let out = '';
    for (let i = 0; i < this.b.length; i += n) out += set[parseInt(this.b.slice(i, i + n).padEnd(n, '0'), 2)];
    // (a link that ends in - or _ may lose it when a chat app marks it: one more letter, which says nothing)
    return /[-_]$/.test(out) ? `${out}A` : out;
  }
  static from(text, form = 'link') {
    const n = form === 'qr' ? 5 : 6, set = form === 'qr' ? QR : LINK;
    return new Bits([...text].map(ch => { const v = set.indexOf(ch); if (v < 0) throw new Error('bad link'); return v.toString(2).padStart(n, '0'); }).join(''));
  }
}
