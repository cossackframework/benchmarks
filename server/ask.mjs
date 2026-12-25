import http from 'node:http';
import net from 'node:net';
import { lastName } from '../first-load/users.mjs';
import { check, sleep } from './common.mjs';

export const opens = url => new Promise(resolve => {
  const { hostname, port } = new URL(url), socket = net.connect({ host: hostname, port });
  socket.once('connect', () => { socket.destroy(); resolve(true); });
  socket.once('error', () => resolve(false));
});
const get = url => new Promise(resolve => {
  http.get(url, { agent: false }, response => {
    let text = '';
    response.on('data', data => { text += data; });
    response.on('end', () => resolve(response.statusCode === 200 && text.includes(lastName) && text.includes('</html>')));
    response.on('error', () => resolve(false));
  }).on('error', () => resolve(false));
});
/** Asks until the page comes. A server that accepts early and lets the reader wait gets no credit for it. */
export async function page(url, from) {
  while (!await get(url)) { check(performance.now() - from < 30_000, `${url} did not answer`); await sleep(2); }
  return performance.now() - from;
}
