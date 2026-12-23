import { defineAction } from 'astro:actions';
import { addLike } from '../guestbook';

export const server = {
  like: defineAction({ handler: async () => addLike() }),
};
