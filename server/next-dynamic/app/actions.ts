'use server';

import { refresh } from 'next/cache';
import { deleteUser, saveUser, type UserInput } from '@/lib/users';

export async function save(input: UserInput) {
  const error = saveUser(input);
  refresh();
  return error;
}

export async function remove(id: number) {
  deleteUser(id);
  refresh();
}
