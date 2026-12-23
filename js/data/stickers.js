// Stickers for the wrapping paper: assets/stickers/<id>.webp (256px). a = width / height.
// Ids are stored in share links: never rename one.

import { localizeNames } from '../i18n/index.js';

export const STICKERS = [
  { id: 's1', name: "爱心", a: 1.080 },
  { id: 's12', name: "星星", a: 1.053 },
  { id: 's5', name: "闪闪", a: 0.918 },
  { id: 's7', name: "蝴蝶结", a: 1.196 },
  { id: 's13', name: "彩球", a: 0.816 },
  { id: 's14', name: "拐杖糖", a: 0.723 },
  { id: 's15', name: "圣诞帽", a: 1.249 },
  { id: 's10', name: "铃铛", a: 1.099 },
  { id: 's11', name: "花环", a: 1.024 },
  { id: 's8', name: "冬青", a: 1.108 },
  { id: 's9', name: "槲寄生", a: 0.980 },
  { id: 's2', name: "小白花", a: 1.041 },
  { id: 's3', name: "蝴蝶", a: 1.071 },
  { id: 's4', name: "云朵", a: 1.293 },
  { id: 's6', name: "流星", a: 1.600 },
  { id: 'v1', name: "Merry Christmas", a: 1.497 },
  { id: 'v4', name: "Ho Ho Ho", a: 2.246 },
  { id: 'v2', name: "For You", a: 2.032 },
  { id: 'v11', name: "Made with Love", a: 1.376 },
  { id: 'v3', name: "A Little Surprise", a: 1.896 },
  { id: 'v5', name: "Surprise!", a: 2.462 },
  { id: 'v7', name: "Best Wishes", a: 1.842 },
  { id: 'v10', name: "Open Me!", a: 1.910 },
  { id: 'v8', name: "What Is This?!", a: 2.462 },
  { id: 'v9', name: "Don't Open!", a: 2.783 },
  { id: 'v6', name: "Good Luck Bro", a: 2.048 }
];
localizeNames('stickers', STICKERS);

export const stickerById = id => STICKERS.find(s => s.id === id);
export const stickerSrc = id => `assets/stickers/${id}.webp`;
