import { getLikes, notes } from '@/lib/guestbook';
import { LikeButton } from './like-button';

export const dynamic = 'force-dynamic';

export default function Page() {
  return (
    <main>
      <h1>Guestbook</h1>
      <ul>
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <LikeButton initial={getLikes()} />
    </main>
  );
}
