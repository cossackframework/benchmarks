'use client';

import { useState } from 'react';
import { like } from './actions';

export function LikeButton({ initial }: { initial: number }) {
  const [likes, setLikes] = useState(initial);
  return <button onClick={async () => setLikes(await like())}>Like {likes}</button>;
}
