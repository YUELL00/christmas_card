// The background-music playlist (files in assets/audio/).
//   auto: false  → never picked at random and skipped by the play-through order; it only plays
//                  when the user taps it in the list.
// The list order is also the play order.
export const BGM_TRACKS = [
  { id: 'deck-the-halls', title: 'Deck the Halls', file: 'DeckTheHalls.mp3' },
  { id: 'jingle-bell-rock', title: 'Jingle Bell Rock', file: 'JingleBellRockBobbyHelms.mp3' },
  {
    id: 'santa-claus',
    title: 'Santa Claus Is Coming to Town',
    file: 'SantaClausIsComingToTown.mp3',
  },
  { id: 'twelve-days', title: 'The Twelve Days of Christmas', file: 'TheTwelveDayOfChristmas.mp3' },
  {
    id: 'we-wish-you',
    title: 'We Wish You a Merry Christmas',
    file: 'WeWishYouAMerryChristmas.mp3',
  },
  { id: 'gong-xi-fa-cai', title: '恭喜发财', file: 'GongXiFaCai.mp3', auto: false },
];
