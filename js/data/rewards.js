// "2027 keyword" draw: tiers with weights (percent) and their keywords, in the visitor's language.
// (Nothing of it is in a link: the lists can change freely.)

import { currentLang } from '../i18n/index.js';

const zh = {
  n: { label: '普通', weight: 70, items: [
    { kw: '早睡', line: '今年一定。注意，是“今年”，不是“今晚”。' },
    { kw: '存到钱', line: '钱包说：我尽力了，你也出点力。' },
    { kw: '不内耗', line: '别人怎么想，是别人的事。' },
    { kw: '瘦十斤', line: '先把圣诞大餐吃完，明天再说。' },
    { kw: '躺平', line: '状态：已读不回。心态：岁月静好。' },
    { kw: '发疯', line: '该疯的时候就疯，今年批准了。' },
    { kw: '说走就走', line: '目的地先不管，假期先批下来。' },
    { kw: '断舍离', line: '先从那些三年没穿的衣服开始。' },
    { kw: '学点新东西', line: '收藏夹里的课，今年真的会点开。' },
    { kw: '准时下班', line: '准点下班，是一种修行。' },
    { kw: '好好吃饭', line: '外卖也算，但这次请加个菜。' },
    { kw: '多出门', line: '沙发会想你，但太阳更想你。' }
  ] },
  r: { label: '稀有 ✦', weight: 25, items: [
    { kw: '暴富', line: '已加入日程，具体日期待定。' },
    { kw: '脱单', line: '缘分在路上，只是还没出发。' },
    { kw: '锦鲤附体', line: '转发给三个朋友，效果加倍（没有科学依据）。' },
    { kw: '升职加薪', line: '老板说会考虑，这次是认真的。' },
    { kw: '被偏爱', line: '今年会有人，把你放在第一顺位。' },
    { kw: '万事顺利', line: '堵车遇绿灯，外卖早到，WiFi 满格。' }
  ] },
  s: { label: '隐藏款 ✦✦✦', weight: 5, items: [
    { kw: '全都要', line: '所有愿望一次批准，不用排队。' },
    { kw: '人间清醒', line: '今年的你，看透但不冷漠。' },
    { kw: '欧皇本人', line: '抽卡必出货，奶茶必中第二杯半价。' }
  ] }
};

const en = {
  n: { label: 'Common', weight: 70, items: [
    { kw: 'Early nights', line: 'This year for sure. Note: this year, not tonight.' },
    { kw: 'Savings', line: 'Your wallet says: I did my best. Your turn.' },
    { kw: 'No overthinking', line: 'What people think is their business.' },
    { kw: 'Lose 5 kg', line: 'Finish Christmas dinner first. Talk tomorrow.' },
    { kw: 'Do nothing', line: 'Status: seen, not replied. Mood: peaceful.' },
    { kw: 'Go wild', line: 'When it’s time to go wild, go. Approved.' },
    { kw: 'Just go', line: 'Never mind where. Book the leave first.' },
    { kw: 'Let it go', line: 'Start with the clothes you haven’t worn in three years.' },
    { kw: 'Learn something', line: 'That saved course? This year you’ll open it.' },
    { kw: 'Leave on time', line: 'Leaving work on time is an art.' },
    { kw: 'Eat properly', line: 'Takeaway counts, but add some greens.' },
    { kw: 'Get outside', line: 'The sofa will miss you. The sun misses you more.' }
  ] },
  r: { label: 'Rare ✦', weight: 25, items: [
    { kw: 'Get rich', line: 'On the calendar. Exact date to be confirmed.' },
    { kw: 'Find love', line: 'It’s on its way. It just hasn’t left yet.' },
    { kw: 'Pure luck', line: 'Send to three friends to double it (not science).' },
    { kw: 'A pay rise', line: 'The boss will think about it. For real this time.' },
    { kw: 'First choice', line: 'This year, someone will put you first.' },
    { kw: 'All smooth', line: 'Green lights, early deliveries, full WiFi.' }
  ] },
  s: { label: 'Hidden ✦✦✦', weight: 5, items: [
    { kw: 'Everything', line: 'All wishes approved at once. No queue.' },
    { kw: 'Clear mind', line: 'You see through it all, and stay warm.' },
    { kw: 'Lucky you', line: 'Every draw a win, every second drink half price.' }
  ] }
};

const ms = {
  n: { label: 'Biasa', weight: 70, items: [
    { kw: 'Tidur awal', line: 'Tahun ini pasti. Tahun ini ya, bukan malam ini.' },
    { kw: 'Simpan duit', line: 'Dompet kata: saya dah cuba. Giliran awak.' },
    { kw: 'Jangan risau', line: 'Orang nak fikir apa, itu hal mereka.' },
    { kw: 'Turun 5 kg', line: 'Habiskan jamuan Krismas dulu. Esok kita bincang.' },
    { kw: 'Rehat saja', line: 'Status: dah baca, tak balas. Hati: tenang.' },
    { kw: 'Buat gila', line: 'Bila masa untuk gila, gila saja. Diluluskan.' },
    { kw: 'Jom pergi', line: 'Ke mana, kemudian. Mohon cuti dulu.' },
    { kw: 'Lepaskan', line: 'Mula dengan baju yang tiga tahun tak dipakai.' },
    { kw: 'Belajar baharu', line: 'Kursus yang disimpan itu, tahun ini pasti dibuka.' },
    { kw: 'Balik on time', line: 'Balik kerja tepat masa ialah satu seni.' },
    { kw: 'Makan elok', line: 'Tapau pun kira, tapi tambah sayur ya.' },
    { kw: 'Keluar rumah', line: 'Sofa akan rindu, tapi matahari lagi rindu.' }
  ] },
  r: { label: 'Jarang ✦', weight: 25, items: [
    { kw: 'Kaya raya', line: 'Dah masuk jadual. Tarikh akan dimaklumkan.' },
    { kw: 'Jumpa jodoh', line: 'Dia dalam perjalanan. Cuma belum bertolak.' },
    { kw: 'Tuah besar', line: 'Hantar kepada tiga kawan, tuah berganda (bukan sains).' },
    { kw: 'Naik gaji', line: 'Bos kata akan fikirkan. Kali ini betul-betul.' },
    { kw: 'Paling disayangi', line: 'Tahun ini ada orang letak awak nombor satu.' },
    { kw: 'Semua lancar', line: 'Lampu hijau, makanan sampai awal, WiFi penuh.' }
  ] },
  s: { label: 'Rahsia ✦✦✦', weight: 5, items: [
    { kw: 'Nak semua', line: 'Semua hajat lulus serentak. Tak perlu beratur.' },
    { kw: 'Hati tenang', line: 'Awak nampak semuanya, tapi tetap mesra.' },
    { kw: 'Raja tuah', line: 'Cabut mesti menang, minuman kedua separuh harga.' }
  ] }
};

const ja = {
  n: { label: 'ノーマル', weight: 70, items: [
    { kw: '早寝', line: '今年こそ。「今年」です、「今夜」ではありません。' },
    { kw: '貯金', line: '財布より：がんばりました。次はあなたの番。' },
    { kw: '悩まない', line: '人がどう思うかは、その人の問題。' },
    { kw: '5キロ減', line: 'まずクリスマスのごちそうを。続きは明日。' },
    { kw: 'ごろごろ', line: '状態：既読スルー。気分：おだやか。' },
    { kw: 'はじける', line: 'はじけるときは、思いきり。今年は許可します。' },
    { kw: 'ふらっと旅', line: '行き先はあとで。先に休みを取ろう。' },
    { kw: '断捨離', line: '3年着ていない服からはじめよう。' },
    { kw: '新しい学び', line: '保存したままの講座、今年は本当に開きます。' },
    { kw: '定時退社', line: '定時で帰るのも、ひとつの修行。' },
    { kw: 'ちゃんと食べる', line: 'テイクアウトもOK。でも野菜を一品。' },
    { kw: '外に出る', line: 'ソファもさみしがるけど、太陽はもっと。' }
  ] },
  r: { label: 'レア ✦', weight: 25, items: [
    { kw: '大金持ち', line: '予定に入りました。日付は調整中です。' },
    { kw: '恋人', line: 'ご縁は向かっています。まだ出発していないだけ。' },
    { kw: '強運', line: '友だち3人に送ると効果2倍（科学的根拠なし）。' },
    { kw: '昇給', line: '上司が考えてくれるそうです。今度は本気。' },
    { kw: 'いちばん', line: '今年は、あなたを一番に思う人が現れます。' },
    { kw: '絶好調', line: '信号は青、配達は早め、WiFiは満タン。' }
  ] },
  s: { label: 'シークレット ✦✦✦', weight: 5, items: [
    { kw: 'ぜんぶ', line: '願いごと、まとめて承認。順番待ちなし。' },
    { kw: '冷静な心', line: 'すべて見通しても、やさしいままで。' },
    { kw: '神引き', line: '引けば当たり、2杯目はいつも半額。' }
  ] }
};

export const REWARDS = { zh, en, ms, ja }[currentLang()] || en;
