import { useState } from 'react';
import { actions } from 'astro:actions';

export default function LikeButton({ initial }: { initial: number }) {
  const [likes, setLikes] = useState(initial);
  return <button onClick={async () => setLikes(await actions.like.orThrow())}>Like {likes}</button>;
}
