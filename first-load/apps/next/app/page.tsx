import { Suspense } from 'react';
import { connection } from 'next/server';
import { getLikes, notes } from '@/lib/guestbook';
import { LikeButton } from './like-button';

async function Guestbook() {
  await connection();
  return (
    <>
      <ul>
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <LikeButton initial={getLikes()} />
    </>
  );
}

export default function Page() {
  return (
    <main>
      <h1>Guestbook</h1>
      <Suspense>
        <Guestbook />
      </Suspense>
    </main>
  );
}
