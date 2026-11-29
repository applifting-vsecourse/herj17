// What a like or unlike answers, and what the feed shows per quack.
export type LikeSummary = {
  // computed from like rows, never stored (docs/adr/0002-likes.md)
  likes: number;
  // whether the signed-in viewer has liked it
  likedByMe: boolean;
};
