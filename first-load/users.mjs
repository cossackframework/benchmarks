// The data of the page, and a check that every app does the same things with it.
import fs from 'node:fs';
import path from 'node:path';

const seed = fs.readFileSync(path.join(import.meta.dirname, 'users.json'), 'utf8');
export const users = JSON.parse(seed);
/** The last name in the table. A page that has it is complete. */
export const lastName = users.at(-1).name;
export const rows = 'main tbody tr';
export const lastDelete = `${rows}:last-child button:last-child`;

/** Gives an app the 24 users that it starts with. */
export function reset(folder) {
  fs.mkdirSync(path.join(folder, 'data'), { recursive: true });
  fs.writeFileSync(path.join(folder, 'data/users.json'), seed);
}

const check = (condition, message) => { if (!condition) throw new Error(message); };

/** Adds, changes and deletes users as a person would, and looks in the file and in a new page after it. */
export async function useApp(page, folder) {
  const saved = () => JSON.parse(fs.readFileSync(path.join(folder, 'data/users.json'), 'utf8'));
  const count = wanted => page.waitForFunction(([selector, number]) => document.querySelectorAll(selector).length === number, [rows, wanted], { timeout: 15_000 });
  const row = name => page.locator(rows, { hasText: name });
  const button = name => page.getByRole('button', { name, exact: true });
  const fill = async (name, email, role) => { await page.getByLabel('Name').fill(name); await page.getByLabel('Email').fill(email); await page.getByLabel('Role').selectOption(role); };
  await count(users.length);
  await page.evaluate(() => { window.stillHere = true; });

  await fill('Test Person', 'not an address', 'Editor');
  await button('Add').click();
  await page.locator('main form').getByRole('alert').filter({ hasText: /email/i }).waitFor();
  check(await page.getByLabel('Name').inputValue() === 'Test Person', 'the form lost what was typed');
  check(saved().length === users.length, 'the server saved a wrong address');

  await fill('Test Person', 'test@example.com', 'Editor');
  await button('Add').click();
  await count(users.length + 1);
  await row('Test Person').getByText('Editor').waitFor();
  await page.locator('main form').getByRole('alert').waitFor({ state: 'detached' });
  await page.waitForFunction(() => document.querySelector('main form input').value === '');

  await row('Test Person').getByRole('button', { name: 'Edit' }).click();
  await button('Cancel').click();
  await button('Add').waitFor();
  await row('Test Person').getByRole('button', { name: 'Edit' }).click();
  await button('Save').waitFor();
  check(await page.getByLabel('Email').inputValue() === 'test@example.com' && await page.getByLabel('Role').inputValue() === 'Editor', 'the form does not have the user');
  await fill('Changed Person', 'changed@example.com', 'Admin');
  await button('Save').click();
  await row('Changed Person').getByText('Admin').waitFor();
  await button('Add').waitFor();
  const { id, ...person } = saved().at(-1);
  check(id === users.length + 1 && JSON.stringify(person) === JSON.stringify({ name: 'Changed Person', email: 'changed@example.com', role: 'Admin' }), 'the file does not have the change');

  await row(users[0].name).getByRole('button', { name: 'Delete' }).click();
  await count(users.length);
  check(await page.evaluate(() => window.stillHere === true), 'a button reloaded the page');
  const text = await (await fetch(page.url())).text();
  check(text.includes('Changed Person') && !text.includes(users[0].name), 'the next page does not have the changes');
  check(!saved().some(user => user.name === users[0].name), 'the file still has the deleted user');
}
