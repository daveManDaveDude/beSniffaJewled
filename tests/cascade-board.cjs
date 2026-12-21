// A fixed five-heart match for repeatable audio, input and frame-rate tests.
// Independent of the random boards dealt to players.
module.exports=function cascadeBoard() {
  const layout='41445510 11524454 34530523 54003004 21053553 03214120 00301053 42325214';
  const board=[...layout.replaceAll(' ','')].map(c=>({colour:Number(c),power:''}));
  board[26].power='star';
  board[42].power='flame';
  board[51].power='nova';
  return board;
};
