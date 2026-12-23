// Gifts the sender can put under the tree. Images: assets/gifts/<id>.webp (512px) and
// assets/gifts/thumb/<id>.webp (160px). a = width / height of the picture (the box follows it).
// Ids are stored in share links: never rename one. The list's order is part of the link format:
// a new gift goes at the END (whatever its category; the pickers show each category's own).
// note: the default note (小纸条) a gift gets when it is picked. Names and notes can be
// renamed per language in the language pack's catalog (gifts / giftNotes).

import { localizeNames, catalogName } from '../i18n/index.js';

export const GIFT_CATEGORIES = [
  { id: 'heart', name: '心意' },
  { id: 'xmas', name: '圣诞' },
  { id: 'my', name: '大马特色' },
  { id: 'fun', name: '整蛊' }
];

export const GIFTS = [
  { id: 'baubles', name: '圣诞彩球', cat: 'xmas', a: 0.949, note: '勉强算你是我今年 KPI 里最亮的一颗' },
  { id: 'candy-cane', name: '拐杖糖', cat: 'xmas', a: 0.750, note: '甜到需要拄拐杖' },
  { id: 'gingerbread-man', name: '姜饼人', cat: 'xmas', a: 0.840, note: '它跑得比我回消息快，你先抓着' },
  { id: 'gingerbread-cookies', name: '姜饼饼干', cat: 'xmas', a: 1.087, note: '本来想送一盒，结果我先吃掉一半' },
  { id: 'hot-chocolate', name: '热可可', cat: 'xmas', a: 0.965, note: '天气冷就喝一口，想我就喝两口。' },
  { id: 'reindeer', name: '小驯鹿', cat: 'xmas', a: 0.805, note: '圣诞老人外包给你的，明天要还' },
  { id: 'snow-globe', name: '水晶球', cat: 'xmas', a: 0.799, note: '摇一摇，里面在下雪，而你在热带流汗' },
  { id: 'snowman', name: '雪人', cat: 'xmas', a: 0.797, note: '热带的雪人撑不了多久，快拆！' },
  { id: 'tree', name: '小圣诞树', cat: 'xmas', a: 0.752, note: '小小一棵，主打一个低成本仪式感' },
  { id: 'penguin', name: '企鹅', cat: 'xmas', a: 0.955, note: '从南极游过来送礼，有点喘' },
  { id: 'bunny', name: '害羞兔兔', cat: 'xmas', a: 0.979, note: '它太害羞了，我替它说：圣诞快乐，退下吧' },
  { id: 'labubu', name: 'Labubu', cat: 'xmas', a: 0.822, note: '抢了好久才抢到的，你懂。' },

  { id: 'birthday-cake', name: '蛋糕', cat: 'xmas', a: 0.797, note: '不是生日也能吃蛋糕，这是圣诞规定。' },
  { id: 'cupcake', name: '杯子蛋糕', cat: 'xmas', a: 0.770, note: '小小一个，装满了爱（和热量）' },
  { id: 'chocolate', name: '巧克力', cat: 'xmas', a: 1.135, note: '吃了心情会变好，副作用是会想我' },
  { id: 'waffle', name: '华夫饼', cat: 'xmas', a: 0.953, note: '每一格都装了一个祝福' },
  { id: 'croissant', name: '可颂', cat: 'xmas', a: 1.274, note: 'Today, I wanted to eat a QUASO🥐' },
  { id: 'toast', name: '吐司', cat: 'xmas', a: 1.041, note: '明天的早餐我包了。' },
  { id: 'coffee', name: '咖啡', cat: 'xmas', a: 1.202, note: '新的一年，每个早上都给你续满元气' },
  { id: 'boiled-egg', name: '水煮蛋', cat: 'xmas', a: 0.840, note: '平平淡淡，蛋蛋的幸福' },
  { id: 'avocado', name: '牛油果', cat: 'xmas', a: 0.895, note: '看着就很贵，配得上你今日的精致' },
  { id: 'banana', name: '香蕉', cat: 'fun', a: 0.811, note: '香蕉你个芭乐，圣诞快乐！' },
  { id: 'white-rabbit', name: '大白兔奶糖', cat: 'heart', a: 1.434, note: '还是童年的味道最经典' },
  { id: 'durian', name: '榴莲', cat: 'my', a: 0.900, note: '猫山王驾到，拆之前先确认门窗紧闭' },

  { id: 'milo-dinosaur', name: 'Milo Dinosaur', cat: 'my', a: 0.725, note: '粉多到可以当主食，喝完原地起飞' },
  { id: 'milo-bungkus', name: 'Milo Bungkus', cat: 'my', a: 0.734, note: '一袋冰凉，打包我的想念' },
  { id: 'roti-canai', name: 'Roti Canai', cat: 'my', a: 1.340, note: '拉得越长，年底好运越长' },
  { id: 'roti-tisu', name: 'Roti Tisu', cat: 'my', a: 1.016, note: '薄得像我的钱包，脆得像我的自尊' },
  { id: 'mamee', name: 'Mamee', cat: 'my', a: 0.727, note: '先捏碎再吃，童年的味道' },
  { id: 'gardenia', name: 'Gardenia 面包', cat: 'my', a: 0.746, note: '早餐的老朋友，今天陪你过圣诞' },
  { id: 'twin-towers', name: '双子塔', cat: 'my', a: 0.746, note: '送你一座，另一座留给我' },
  { id: 'kedai', name: '南洋小店', cat: 'my', a: 0.811, note: '老板说今天全部免费（骗你的）' },
  { id: 'air', name: '一罐云顶空气', cat: 'my', a: 0.826, note: '热的时候打开吸一口，凉爽又免费' },

  { id: 'cockroach', name: '蟑螂', cat: 'fun', a: 1.151, note: '别怕，它只是来祝你圣诞快乐的' },
  { id: 'poop', name: '便便', cat: 'fun', a: 0.971, note: '送你一坨好运，记得接住' },
  { id: 'rock', name: '石头', cat: 'fun', a: 1.174, note: '不是什么贵重礼物，但我的心意很重' },
  { id: 'onion', name: '洋葱', cat: 'fun', a: 0.750, note: '拆开会流泪，是感动的泪' },
  { id: 'potato', name: '土豆', cat: 'fun', a: 0.883, note: '你就是我的小土豆' },
  { id: 'broccoli', name: '西兰花', cat: 'fun', a: 0.859, note: '多吃青菜，长命百岁' },
  { id: 'stocking', name: '臭袜子', cat: 'fun', a: 0.908, note: '正宗原味圣诞袜' },
  { id: 'sandal', name: '两边都是右脚的拖鞋', cat: 'fun', a: 0.814, note: '买了两双才凑出这一对，我容易吗？' },
  { id: 'sponge', name: '海绵', cat: 'fun', a: 1.323, note: '帮你吸走一整年的水逆和内耗' },
  { id: 'toilet-paper', name: '卫生纸', cat: 'fun', a: 1.073, note: '关键时刻，它比我靠谱' },
  { id: 'toilet-plunger', name: '马桶Pump', cat: 'fun', a: 0.691, note: '人生堵住的时候，用力一拔就通了' },
  { id: 'mosquito-coil', name: '蚊香', cat: 'fun', a: 0.812, note: '看着它转圈圈，就像我对你的思念' },
  { id: 'dancing-cactus', name: '会跳舞的仙人掌', cat: 'xmas', a: 0.619, note: '它替你发疯了，你继续保持体面' },
  { id: 'dancing-sunflower', name: '会跳舞的向日葵', cat: 'xmas', a: 0.775, note: '跟着它摇摆，把烦恼都甩掉。' },

  // made from what the sender writes or uploads (gift/special.js)
  { id: 'coupon', name: '兑换券', cat: 'heart', a: 1.642, note: '凭此券召唤我陪吃宵夜（我负责吃，你付钱）' },
  { id: 'polaroid', name: '拍立得', cat: 'heart', a: 0.888, note: '这一刻，想和你一起记住。' },

  { id: 'mosquito', name: '蚊子', cat: 'fun', a: 1.464, note: '嗡嗡嗡嗡嗡嗡嗡' }
];

localizeNames('gifts', GIFTS);
localizeNames('giftCats', GIFT_CATEGORIES);

// the note a gift starts with (in this visit's language once a pack translates it)
export const defaultNote = id => { const g = GIFTS.find(x => x.id === id); return g ? catalogName('giftNotes', id, g.note) : ''; };
// the two gifts made from what the sender writes or uploads
export const isOwnMade = id => id === 'coupon' || id === 'polaroid';

export const giftById = id => GIFTS.find(g => g.id === id) || GIFTS[0];
export const giftSrc = id => `assets/gifts/${id}.webp`;
export const giftThumb = id => `assets/gifts/thumb/${id}.webp`;
