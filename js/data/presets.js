// 选内容: nine ready-made cards. Each has words on all four sides of the tree, presents with notes of
// their own, a letter, and the look (js/skins) that suits it. They are written in one language each, the
// one people would say them in, whatever the visitor's language is.
//
// How they are written: as people really talk to each other, not as a list of slogans. Each side of the
// tree is a small story of its own, with a turn at the end: it is read line by line as the paper comes off.
//
// ⚠ PRESETS is part of the link format (its sides, notes and letters are stored by their place):
// only ever ADD to its end, and do not change the wording of one; add another instead.
// title, line: how it is offered: in its own language and voice, for every visitor (not translated, no
// labels such as “funny” or “for friends”). These two may be changed at any time.
// text: one line per tier, the last is the trunk. gifts: [item, note, name]. At most 120 characters a letter.

const lines = (...rows) => rows.join('\n');

export const PRESETS = [
  { id: 'classic', lang: 'en', look: 'classic',
    title: 'Merry & Bright', line: 'Yes, there are presents. No, you can’t shake them.',
    text: lines('HO HO HO', 'MERRY', 'CHRISTMAS', 'YES THERE', 'ARE PRESENTS', 'NO YOU CAN’T', 'SHAKE THEM', 'OK FINE'),
    sides: [
      lines('EAT', 'SOMETHING', 'THEN HAVE', 'DESSERT', 'THEN HAVE', 'DESSERT AGAIN', 'IT’S FINE'),
      lines('HEY', 'THANK YOU', 'FOR BEING', 'AROUND', 'THIS YEAR', 'YES YOU', 'I MEAN IT'),
      lines('OK', 'NEXT YEAR', 'SAME TREE', 'SAME PEOPLE', 'SAME JOKES', 'BUT MORE FOOD', 'DEAL')
    ],
    msg: lines('Merry Christmas!', 'Eat too much, laugh too loud,', 'and save me a seat.', 'See you in 2027.'),
    gifts: [['hot-chocolate', 'For cold nights. Or strong air-con.'], ['gingerbread-man', 'Eat him before he runs.'], ['snow-globe', 'Shake well. Instant snow.']] },

  { id: 'genz-zh', lang: 'zh', look: 'y2k',
    title: '救命，怎么就圣诞了', line: '今天放开吃，胖了算我的',
    text: lines('救命', '圣诞了', '我还以为', '现在才八月', '算了不管了', '先祝你', '圣诞快乐', '嘻嘻'),
    sides: [
      lines('讲真', '你今年', '已经很夯了', '别再卷了', '手机放下', '灯关掉', '去睡觉'),
      lines('今天', '放开吃', '奶茶也喝', '胖了算我的', '减肥的事', '明年再说', '对吧'),
      lines('拆完', '记得拍照', '发个限动', '要 tag 我', '不 tag 的话', '我就当你', '没拆')
    ],
    msg: lines('圣诞快乐！', '本来想写很感人的，', '写到一半自己先笑场。', '反正你懂的，明年继续一起混。'),
    gifts: [['labubu', '真的抢不到，先收这只，别嫌。'], ['dancing-cactus', '你 emo 的时候它会跳舞。你不 emo 它也跳。'], ['coupon', '你发什么我都秒回，包括半夜三点的废话。', '秒回券']] },

  { id: 'my', lang: 'ms', look: 'malay',
    title: 'Krismas Kaw-Kaw', line: 'Salji tak ada, hujan ada. Jom mamak!',
    text: lines('WEH', 'DAH KRISMAS', 'SALJI TAK ADA', 'HUJAN ADA', 'JAM PUN ADA', 'TAPI TAK APA', 'MAKAN DULU', 'JOM'),
    sides: [
      lines('EH', 'DAH MAKAN', 'KE BELUM', 'KALAU BELUM', 'JOM MAMAK', 'SAYA BELANJA', 'AWAK DRIVE'),
      lines('BOSS', 'TAHUN NI', 'TERIMA KASIH', 'SEBAB SELALU', 'LAYAN KERENAH', 'SAYA NI', 'TERBAIK'),
      lines('ALAMAK', 'AWAK KATA', 'ON THE WAY', 'PADAHAL', 'BARU BANGUN', 'BELUM MANDI', 'KANTOI')
    ],
    msg: lines('Selamat Hari Krismas, boss!', 'Salji memang tak ada,', 'tapi petang nanti confirm hujan.', 'Jom lepak mamak, saya belanja!'),
    gifts: [['milo-dinosaur', 'Kaw-kaw punya. Diet tahun depan je lah.'], ['durian', 'Musang King, boss. Buka tingkap dulu baru buka hadiah.'], ['roti-canai', 'Nak banjir ke asing?'], ['air', 'Udara Genting, masih sejuk. Jimat duit tol.']] },

  { id: 'genz-en', lang: 'en', look: 'neon',
    title: 'OK so it’s Christmas', line: 'I made you a whole tree instead of doing work.',
    text: lines('OK SO', 'IT’S', 'CHRISTMAS', 'I MADE YOU', 'A WHOLE TREE', 'INSTEAD OF', 'DOING WORK', 'UR WELCOME'),
    sides: [
      lines('NGL', 'THIS YEAR', 'WAS A LOT', 'LIKE A LOT', 'A LOT', 'AND YOU STILL', 'ATE'),
      lines('SO', 'MY DIET', 'IS COOKED', 'THE TURKEY', 'IS ALSO', 'COOKED', 'IT’S FINE'),
      lines('WAIT', 'DID YOU', 'TAKE A PIC', 'POST IT', 'OR IT DIDN’T', 'EVEN HAPPEN', 'TAG ME PLS')
    ],
    msg: lines('Merry Christmas!!', 'I had a whole speech planned', 'but basically you’re the best.', 'Ok bye. Open your gifts.'),
    gifts: [['labubu', '+1000 aura just for opening this.'], ['dancing-cactus', 'This is you at 2am. I said what I said.'], ['coupon', 'One 7-minute voice note. Zero judgement. Send it.', 'RANT PASS']] },

  { id: 'winter', lang: 'ja', look: 'kawaii',
    title: '今年もおつかれさま', line: 'あったかくして、ゆっくり休んでね',
    text: lines('今年も', 'おつかれさま', '寒くなったね', 'あったかくして', 'ごはんも食べて', '今日はもう', 'ゆっくり', '休んでね'),
    sides: [
      lines('ねえ', '雪の音が', '聞こえそうな', 'しずかな夜に', 'ふと', 'あなたのこと', '思い出したよ'),
      lines('今年は', '泣いた日も', '笑った日も', 'あったけど', 'ここまで', 'ちゃんと来たね', 'えらいよ'),
      lines('また', 'あたたかく', 'なったら', '会いにいくね', 'それまで', '風邪ひかないで', '元気でね')
    ],
    msg: lines('メリークリスマス。', 'がんばった日も、休んだ日も、', 'どちらも大切な一年でした。', 'あたたかくして、いい夢を。'),
    gifts: [['hot-chocolate', '両手であたためてから、どうぞ。'], ['bunny', '何も言わずに、となりにいてくれる子です。'], ['snow-globe', '眠れない夜に、そっと雪を降らせてね。']] },

  { id: 'friends', lang: 'zh', look: 'vintage',
    title: '今晚谁都不准先走', line: '火锅订好了，谁迟到谁洗碗',
    text: lines('诶', '圣诞了', '今年的局', '我来开', '火锅订好了', '你人到就行', '谁迟到', '谁洗碗'),
    sides: [
      lines('喂', '昨天翻到', '我们的旧照片', '你那个发型', '到底是谁', '允许的', '笑死'),
      lines('大家', '平时都忙', '见一面不容易', '所以今晚', '手机收起来', '谁都不准', '先走'),
      lines('明年', '后年', '十年后', '头发白了', '牙齿掉了', '也要这样', '一起吵')
    ],
    msg: lines('圣诞快乐！', '一年到头各忙各的，', '幸好还有你可以一起废。', '今晚见，别迟到。'),
    gifts: [['polaroid', '留给今晚的合照。不准闭眼。'], ['white-rabbit', '小时候一人一颗，现在整包都给你。'], ['coupon', '陪你回我们以前最常去的那家店，再点一样的。', '旧地重游券']] },

  { id: 'prank', lang: 'zh', look: 'scandi',
    title: '恭喜你，抽中大奖', line: '价值三千块，真的没骗你',
    text: lines('恭喜你', '抽中大奖', '价值三千块', '真的没骗你', '先深呼吸', '慢慢撕', '最后一行', '骗你的'),
    sides: [
      lines('还转', '都说了', '后面没东西', '真的没有', '你怎么', '这么不听话', '回去'),
      lines('其实', '有句话', '憋了很久', '一直不敢讲', '怕你难过', '你牙齿上', '有菜'),
      lines('终于', '全部撕完了', '手酸吗', '想要奖励吗', '没有哦', '只有一句', '圣诞快乐')
    ],
    msg: lines('你的礼物太贵重，', '我先帮你保管了。', '想拿回去，请大声说三次', '「我是猪」。', '圣诞快乐，爱你啦。'),
    gifts: [['cockroach', '它叫小强，包吃包住，过几天会变成一家人。', '限量宠物'], ['rock', '钻石的原石。再磨三千年就好。', '一克拉原石'], ['coupon', '谢谢参与。明年再来。', '神秘大奖']] },

  { id: 'love', lang: 'zh', look: 'cozy',
    title: '坐过来一点', line: '跨年那天，你有约了吗',
    text: lines('今晚', '有点冷', '你要不要', '坐过来一点', '再过来一点', '好了', '就这样', '别动'),
    sides: [
      lines('朋友', '问我最近', '在笑什么', '我说没有啊', '然后低头', '又看了一次', '你的讯息'),
      lines('问你哦', '跨年那天', '你有约了吗', '有的话', '推掉', '没有的话', '归我'),
      lines('礼物', '我想了很久', '好像什么', '都不缺', '就缺一个', '不用包装的', '你')
    ],
    msg: lines('圣诞快乐。', '本来想写普通朋友的那种祝福，', '写了三次，都不太普通。', '下次见面，可以牵你的手吗？'),
    gifts: [['candy-cane', '一人咬一头，咬到中间再说。'], ['chocolate', '你吃一颗，剩下的我喂你。'], ['coupon', '不限时，不找零，只限你本人亲自来领。', '抱抱券']] },

  // for the family chat group: elders included, so nothing about anyone's age, health, job or school
  { id: 'family-zh', lang: 'zh', look: 'winter',
    title: '又到年尾了', line: '有空聚一聚，人齐就最好',
    text: lines('又到', '年尾了', '大家好吗', '有空聚一聚', '一起吃顿饭', '菜不用很多', '人齐就最好', '圣诞快乐'),
    sides: [
      lines('希望', '新一年', '身体都好', '出门都平安', '做事都顺利', '天天都开心', '钱也多一点'),
      lines('最近', '常下雨', '记得带伞', '开车慢慢来', '塞车不要紧', '平安到就好', '到了说一声'),
      lines('再过', '一阵子', '就是新年', '年饼要准备', '家里要打扫', '一家人团圆', '想想就开心')
    ],
    msg: lines('各位，圣诞快乐！', '一年很快又过去了，', '年尾有空就聚一聚，', '吃顿饭，聊聊天。', '祝大家明年身体健康，', '平平安安，开开心心！'),
    gifts: [['snow-globe', '摇一摇，在家里也看得到雪。'], ['snowman', '天气这么热，它撑不了多久，快点拆。'], ['white-rabbit', '小时候的味道，一人一颗。']] }
];

// The order they are offered in: the visitor's own language moves up, and the classic one is never far.
const ORDER = {
  zh: ['classic', 'genz-zh', 'family-zh', 'my', 'friends', 'prank', 'love', 'genz-en', 'winter'],
  en: ['classic', 'genz-en', 'my', 'genz-zh', 'friends', 'prank', 'love', 'winter', 'family-zh'],
  ms: ['my', 'classic', 'genz-en', 'genz-zh', 'family-zh', 'friends', 'prank', 'love', 'winter'],
  ja: ['winter', 'classic', 'genz-en', 'genz-zh', 'my', 'friends', 'prank', 'love', 'family-zh']
};
export const presetsFor = lang => (ORDER[lang] || ORDER.en).map(id => PRESETS.find(p => p.id === id));

// notes in the order links know them
export const PRESET_NOTES = PRESETS.flatMap(p => p.gifts.map(g => g[1]));

const norm = s => String(s || '').split('\n').map(l => l.trim()).filter(Boolean).join('\n');
export const presetOf = text => PRESETS.find(p => norm(p.text) === norm(text)) || null;

// its presents, not wrapped yet (skins/look.js wraps them)
export const presetGifts = p => p.gifts.map(([item, note, name = '']) => ({ item, name, note, paper: { p: 'dots', c: 0 }, ribbon: { style: 'cross', c: 'red' }, stickers: [] }));
