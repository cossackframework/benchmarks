// A fixed piece of work, timed. requests.mjs runs it on the server's core to see how fast that core is right now.
const work = () => { let text = ''; for (let index = 0; index < 400_000; index++) text += String.fromCharCode(97 + index % 26); let sum = 0; for (let index = 0; index < text.length; index++) sum = (sum * 31 + text.charCodeAt(index)) | 0; return sum; };
for (let index = 0; index < 5; index++) work();
const from = performance.now();
for (let index = 0; index < 12; index++) work();
console.log(performance.now() - from);
