import { defineAction } from 'astro:actions';
import { deleteUser, getUsers, saveUser, type UserInput } from '../users';

export const server = {
  save: defineAction({
    handler: async (input: UserInput) => ({ error: saveUser(input), users: await getUsers() }),
  }),
  remove: defineAction({
    handler: async (id: number) => {
      deleteUser(id);
      return getUsers();
    },
  }),
};
