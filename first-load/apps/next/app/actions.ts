'use server';

import { addLike } from '@/lib/guestbook';

export async function like() {
  return addLike();
}
