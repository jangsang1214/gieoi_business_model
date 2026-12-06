/** Review fixtures must obey the same owner boundary as the real profile. */
export function selectReviewProfilePosts<T extends {authorId:string;kind:"Journey"|"Proof"}>(posts: readonly T[], ownerId: string) {
  const records=posts.filter(post=>post.authorId===ownerId);
  return {records,proofs:records.filter(post=>post.kind==="Proof")};
}
