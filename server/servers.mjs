import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { apps as measured, environment, shell } from '../first-load/apps.mjs';

const root = import.meta.dirname;
const next = measured.find(app => app.name === 'next');
/** Next.js twice: with the settings of its starter, and as a plain dynamic page, which is faster here. */
export const apps = [...measured, { ...next, name: 'next-dynamic', port: 4715, url: 'http://localhost:4715/', folder: path.join(root, 'next-dynamic') }];
export const laravel = path.join(root, 'laravel');
const run = path.resolve(root, process.env.RUN_DIR ?? 'run');
// A socket path may have at most 107 characters, so it cannot be in this folder.
const socket = path.join(os.tmpdir(), `server-benchmark-${process.pid}.sock`);
const node = process.execPath;
export const workers = Number(process.env.PHP_WORKERS ?? 4);
const phpFpm = process.env.PHP_FPM ?? 'php-fpm8.3';

/** Our own nginx and PHP-FPM configuration. The ones of the machine are not used or changed. */
function phpFpmFiles() {
  fs.mkdirSync(run, { recursive: true });
  fs.writeFileSync(path.join(run, 'fpm.conf'), `[global]
error_log = ${run}/fpm.log
daemonize = no
[www]
listen = ${socket}
pm = static
pm.max_children = ${workers}
catch_workers_output = yes
php_admin_value[opcache.enable] = 1
php_admin_value[opcache.validate_timestamps] = 0
php_admin_value[opcache.memory_consumption] = 256
php_admin_value[opcache.max_accelerated_files] = 20000
`);
  fs.writeFileSync(path.join(run, 'nginx.conf'), `daemon off;
pid ${run}/nginx.pid;
error_log ${run}/nginx.log;
worker_processes 1;
events { worker_connections 1024; }
http {
  access_log off;
  client_body_temp_path ${run}/body; fastcgi_temp_path ${run}/fastcgi; proxy_temp_path ${run}/proxy; uwsgi_temp_path ${run}/uwsgi; scgi_temp_path ${run}/scgi;
  keepalive_requests 1000000;
  upstream php { server unix:${socket}; keepalive ${workers}; }
  server {
    listen 127.0.0.1:4721;
    root ${laravel}/public;
    location / { try_files $uri /index.php?$query_string; }
    location ~ \\.php$ {
      fastcgi_pass php;
      fastcgi_keep_conn on;
      fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
      fastcgi_param QUERY_STRING $query_string; fastcgi_param REQUEST_METHOD $request_method; fastcgi_param CONTENT_TYPE $content_type; fastcgi_param CONTENT_LENGTH $content_length;
      fastcgi_param SCRIPT_NAME $fastcgi_script_name; fastcgi_param REQUEST_URI $request_uri; fastcgi_param DOCUMENT_ROOT $document_root; fastcgi_param SERVER_PROTOCOL $server_protocol;
      fastcgi_param REMOTE_ADDR $remote_addr; fastcgi_param SERVER_NAME localhost; fastcgi_param SERVER_PORT $server_port; fastcgi_param HTTP_HOST $http_host;
    }
  }
}
`);
}

export function servers() {
  phpFpmFiles();
  return [
    { name: 'plain-node', url: 'http://127.0.0.1:4720/', cwd: root, env: { ...shell, NODE_ENV: 'production', PORT: '4720' }, commands: [[node, 'plain-node.mjs']] },
    ...apps.map(app => ({ name: app.name, url: app.url, cwd: app.folder, env: environment(app), commands: [[node, ...app.start]] })),
    { name: 'laravel-fpm', url: 'http://127.0.0.1:4721/', cwd: laravel, env: shell, commands: [[phpFpm, '--nodaemonize', '--fpm-config', path.join(run, 'fpm.conf')], ['nginx', '-c', path.join(run, 'nginx.conf')]] },
    { name: 'laravel-octane', url: 'http://127.0.0.1:4722/', cwd: laravel, env: { ...shell, PATH: `${laravel}:${shell.PATH}` }, commands: [['php', 'artisan', 'octane:start', '--server=frankenphp', '--host=127.0.0.1', '--port=4722', '--admin-port=4723', `--workers=${workers}`, '--max-requests=1000000']] },
  ];
}
