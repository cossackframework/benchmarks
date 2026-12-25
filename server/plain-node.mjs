// No framework: the most that this test can show for Node.js, and proof that the load generator is not the limit.
import { readFile } from 'node:fs/promises';
import http from 'node:http';

const safe = text => text.replace(/[&<>"]/g, character => `&#${character.charCodeAt(0)};`);
http.createServer(async (request, response) => {
  const users = JSON.parse(await readFile('data/users.json', 'utf8'));
  response.setHeader('content-type', 'text/html; charset=utf-8');
  response.end(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Node.js</title></head><body><main><h1>Users</h1><table><tbody>${users.map(user => `<tr><td>${safe(user.name)}</td><td>${safe(user.email)}</td><td>${safe(user.role)}</td><td><button>Edit</button><button>Delete</button></td></tr>`).join('')}</tbody></table></main></body></html>`);
}).listen(Number(process.env.PORT), '127.0.0.1');
