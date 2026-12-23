// No framework: the most that this test can show for Node.js, and proof that the load generator is not the limit.
import http from 'node:http';

const notes = ['Hello from Kyiv', 'Lovely site', 'See you soon'];
let likes = 0;

http.createServer((request, response) => {
  if (request.method === 'POST') likes += 1;
  response.setHeader('content-type', 'text/html; charset=utf-8');
  response.end(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Node.js</title></head><body><main><h1>Guestbook</h1><ul>${notes.map(note => `<li>${note}</li>`).join('')}</ul><button>Like ${likes}</button></main></body></html>`);
}).listen(Number(process.env.PORT), '127.0.0.1');
