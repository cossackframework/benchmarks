export const notes = ['Hello from Kyiv', 'Lovely site', 'See you soon'];

let likes = 0;

export function getLikes() {
  return likes;
}

export function addLike() {
  likes += 1;
  return likes;
}
