/** Builds public/demo from the real owner page and demo/pretend.js, so the demo cannot drift from what people install. */

import fs from 'node:fs';

const page = fs.readFileSync('sentry-node/owner-page.html', 'utf8').replace(/\r\n/g, '\n');
const between = (tag) => new RegExp(`<${tag}>\\n([\\s\\S]*?)</${tag}>`);
/** Replaces text that must be there exactly once, so a change of the page cannot break the demo in silence. */
function swap(text, from, to) {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`The owner page changed. Not found once: ${from}`);
  return parts.join(to);
}

const css = page.match(between('style'))[1];
let js = page.match(between('script'))[1];
js = swap(js, 'let session = \'\';\n', 'let session = \'\';\n// In the demo, the pretend server answers and no passkey is needed.\ncall = pretend;\nsign = async () => ({ id: \'demo\' });\n');
js = swap(js, "if (!window.PublicKeyCredential) say('Open this page over https, in an up-to-date browser. Passkeys do not work here.');\n", '');

let html = page.replace(between('style'), () => '<link rel="stylesheet" href="/demo/demo.css">').replace(between('script'), () => '<script src="/demo/demo.js"></script>');
html = html.replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n/g, '').replace(/<meta name="apple-mobile-web-app-title"[^>]*>\n/, '<link rel="icon" href="/favicon.ico">\n');
html = swap(html, '<title>ACPAR: your OK</title>', '<title>Demo: your AI server on your phone</title>');
html = swap(html, '<h1 id="title">Your AI server</h1>', '<div class="card"><strong>This is a demo with a pretend server.</strong> Nothing here is real, nothing is sent anywhere, and you cannot break anything. A real server asks for your fingerprint, face or PIN each time you confirm something. The demo skips that.</div>\n<h1 id="title">Your AI server</h1>');
html = swap(html, '>Sign in with this device</button>', '>Open the demo</button>');
html = swap(html, '<div class="card">\n    <h2>First time on this device?</h2>', '<div class="card" hidden>\n    <h2>First time on this device?</h2>');

fs.rmSync('public/demo', { recursive: true, force: true });
fs.mkdirSync('public/demo', { recursive: true });
fs.writeFileSync('public/demo/index.html', html);
fs.writeFileSync('public/demo/demo.css', css);
fs.writeFileSync('public/demo/demo.js', `${fs.readFileSync('demo/pretend.js', 'utf8')}\n${js}`);
console.log('Built the demo page.');
