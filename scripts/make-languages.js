/** Builds public/<code>/ pages for every language that has a file in i18n/. No scripts, plain HTML. */

import fs from 'node:fs';

const SITE = 'https://openweightsource.com';
const REPO = 'https://github.com/shareweaver/acpar-reference';
const RAW = 'https://raw.githubusercontent.com/shareweaver/acpar-reference/main';
export const CODES = { de: 'de', zh: 'zh-Hans', fr: 'fr', ko: 'ko', es: 'es', ja: 'ja' };
const MAIL = 'translation@openweightsource.com';
const PAGES = ['', 'acpar', 'install'];

const read = (code) => JSON.parse(fs.readFileSync(`i18n/${code}.json`, 'utf8'));
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A translation must say everything the English says, and nothing extra. */
export function check(code, english = read('en'), words = read(code)) {
  const missing = Object.keys(english).filter((k) => typeof words[k] !== 'string' || !words[k].trim());
  const extra = Object.keys(words).filter((k) => !(k in english));
  if (missing.length || extra.length) throw new Error(`i18n/${code}.json: missing [${missing}], extra [${extra}]`);
  return words;
}

const href = (code, page) => `/${code}/${page ? `${page}/` : ''}`;

function body(page, t) {
  const h2 = (k) => `<h2>${t(k)}</h2>`;
  const p = (k) => `<p>${t(k)}</p>`;
  const cmd = (c) => `<pre><code>${esc(c)}</code></pre>`;
  const link = (to, k) => `<a class="button" href="${to}">${t(k)}</a>`;
  if (page === '') {
    return (at) => `<h1>${t('home_title')}</h1>${p('home_intro')}${h2('home_for_title')}${p('home_for')}${h2('home_acpar_title')}${p('home_acpar')}<p>${link(at('acpar'), 'home_button_acpar')} ${link(at('install'), 'home_button_install')}</p>`;
  }
  if (page === 'acpar') {
    const list = (...keys) => `<ul>${keys.map((k) => `<li>${t(k)}</li>`).join('')}</ul>`;
    return (at) => `<h1>${t('acpar_title')}</h1>${p('acpar_intro')}${h2('acpar_how_title')}${list('acpar_how_1', 'acpar_how_2', 'acpar_how_3', 'acpar_how_4')}${h2('acpar_not_title')}${list('acpar_not_1', 'acpar_not_2', 'acpar_not_3', 'acpar_not_4')}${h2('acpar_free_title')}${p('acpar_free')}<p>${link(at('install'), 'home_button_install')}</p>`;
  }
  const both = (unix, windows) => `${p('install_windows')}${cmd(windows)}${p('install_unix')}${cmd(unix)}`;
  return () => `<h1>${t('install_title')}</h1>${p('install_intro')}${h2('install_before_title')}${p('install_before')}${p('install_tested')}${p('install_english')}
${h2('install_step1_title')}${both(`curl -fsSL ${RAW}/install.sh | sh`, `irm ${RAW}/install.ps1 | iex`)}${p('install_step1_note')}<p><a href="${REPO}/blob/main/install.ps1">${t('install_read_script')} (Windows)</a> · <a href="${REPO}/blob/main/install.sh">${t('install_read_script')} (Linux, Mac)</a></p>
${h2('install_step2_title')}${p('install_step2')}<p>Windows</p>${cmd('acpar start')}<p>Linux, Mac</p>${cmd('~/.local/bin/acpar start')}
${h2('install_step3_title')}${p('install_step3')}<p>Windows</p>${cmd('acpar check')}<p>Linux, Mac</p>${cmd('~/.local/bin/acpar check')}
${h2('install_step4_title')}${p('install_step4')}${cmd('http://127.0.0.1:11435')}
${h2('install_remove_title')}${p('install_remove')}<p><a href="/install">${t('install_remove_link')}</a></p>`;
}

function html(code, page, words, others) {
  const t = (k) => esc(words[k]);
  const at = (to) => href(code, to);
  const title = t(page === '' ? 'home_title' : `${page}_title`);
  const nav = [['', 'nav_home'], ['acpar', 'nav_acpar'], ['install', 'nav_install']]
    .map(([to, k]) => `<a href="${at(to)}"${to === page ? ' aria-current="page"' : ''}>${t(k)}</a>`)
    .join('');
  const switcher = [...others].map(([c, name]) => (c === code ? `<span>${esc(name)}</span>` : `<a href="${href(c, page)}" lang="${CODES[c]}">${esc(name)}</a>`)).join(' ');
  const english = page === 'acpar' ? '/protocol' : `/${page}`;
  return `<!doctype html>
<html lang="${CODES[code]}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — openweightsource.com</title>
<link rel="icon" href="/favicon.ico">
<link rel="stylesheet" href="/lang.css">
<link rel="alternate" hreflang="en" href="${SITE}${english}">
${[...others].map(([c]) => `<link rel="alternate" hreflang="${CODES[c]}" href="${SITE}${href(c, page)}">`).join('\n')}
</head>
<body>
<header><nav>${nav}<a href="${english}" lang="en">${t('nav_english')}</a></nav></header>
<main>
${body(page, t)(at)}
</main>
<footer><p>${t('translation_note').replace(MAIL, `<a href="mailto:${MAIL}">${MAIL}</a>`)}</p><p>${switcher}</p><p>ShareWeaver LLC · <a href="/terms" lang="en">Terms</a> · <a href="/privacy" lang="en">Privacy</a></p></footer>
</body>
</html>
`;
}

export function build() {
  const english = read('en');
  const done = Object.keys(CODES).filter((c) => fs.existsSync(`i18n/${c}.json`));
  const words = new Map(done.map((c) => [c, check(c, english)]));
  const names = done.map((c) => [c, words.get(c).language_name]);
  for (const code of Object.keys(CODES)) fs.rmSync(`public/${code}`, { recursive: true, force: true });
  for (const code of done) {
    for (const page of PAGES) {
      fs.mkdirSync(`public${href(code, page)}`, { recursive: true });
      fs.writeFileSync(`public${href(code, page)}index.html`, html(code, page, words.get(code), names));
    }
  }
  // The site's footer reads this to link to the languages that exist.
  fs.writeFileSync('src/languages.json', `${JSON.stringify(names.map(([code, name]) => ({ code, lang: CODES[code], name })), null, 2)}\n`);
  console.log(`Built ${done.length} languages.`);
}

if (process.argv[1]?.endsWith('make-languages.js')) build();
