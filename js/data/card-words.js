// The words printed on the card itself. They follow the card, not the visitor: an English letter begins
// with "Dear", whoever opens it.
export const CARD_WORDS = {
  zh: { greeting: '圣诞快乐', spacing: 24, to: '给 {to}', tagTo: '给{to}', dear: '亲爱的你：', dearTo: '亲爱的 {to}：', blank: '＿＿＿＿' },
  en: { greeting: '& a Happy New Year', spacing: 5, to: 'To {to}', tagTo: 'To {to}', dear: 'Dear you,', dearTo: 'Dear {to},', blank: '＿＿＿＿' },
  ms: { greeting: 'Selamat Hari Krismas', spacing: 5, to: 'Untuk {to}', tagTo: 'Untuk {to}', dear: 'Buat awak,', dearTo: 'Buat {to},', blank: '＿＿＿＿' },
  ja: { greeting: 'メリークリスマス', spacing: 10, to: '{to}へ', tagTo: '{to}へ', dear: 'あなたへ', dearTo: '{to}へ', blank: '＿＿＿＿' }
};
