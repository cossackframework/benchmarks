import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
}

export type UserInput = { [key in keyof User]?: unknown };

const file = 'data/users.json';

export async function getUsers(): Promise<User[]> {
  return JSON.parse(await readFile(file, 'utf8'));
}

function change(update: (users: User[]) => User[]) {
  const users = update(JSON.parse(readFileSync(file, 'utf8')));
  writeFileSync(`${file}.tmp`, JSON.stringify(users, null, 2));
  renameSync(`${file}.tmp`, file);
}

/** Adds a user, or changes the one with this id. Returns what is wrong with the input, or an empty string. */
export function saveUser(input: UserInput): string {
  const name = String(input.name ?? '').trim();
  const email = String(input.email ?? '').trim();
  const role = String(input.role);
  if (!name) return 'Enter a name';
  if (!/^\S+@\S+\.\S+$/.test(email)) return 'Enter a valid email address';
  if (!['Admin', 'Editor', 'Viewer'].includes(role)) return 'Choose a role';
  change((users) => {
    const id = Number(input.id) || Math.max(0, ...users.map((user) => user.id)) + 1;
    const user = { id, name, email, role };
    return input.id ? users.map((old) => (old.id === id ? user : old)) : [...users, user];
  });
  return '';
}

export function deleteUser(id: number) {
  change((users) => users.filter((user) => user.id !== id));
}
