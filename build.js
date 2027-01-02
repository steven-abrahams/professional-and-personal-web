// Builds the site into dist/. `--drafts` also includes writing marked `draft: true`.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { marked } from 'marked';
import sharp from 'sharp';
import { art } from './src/timeline-art.js';
import { essayArt } from './src/essay-art.js';
import { heroArt } from './src/hero-art.js';

const DRAFTS = process.argv.includes('--drafts');
const OUT = 'dist';
const read = (f) => fs.readFileSync(f, 'utf8');
const json = (f) => JSON.parse(read(f));
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Curly quotes and apostrophes, applied to text only (never inside tags).
const curl = (s) => s.replace(/(^|[\s(\[—–])"/g, '$1“').replace(/"/g, '”').replace(/(^|[\s(\[“])'/g, '$1‘').replace(/'/g, '’');
const text = (s) => esc(curl(s));
// Titles never break inside a hyphenated word.
const title = (s) => text(s).replace(/\w+-\w+/g, '<span class="keep">$&</span>');
const md = (s) => marked.parse(s).replace(/&quot;/g, '"').replace(/&#39;/g, "'").split(/(<[^>]+>)/).map((p) => (p.startsWith('<') ? p : curl(p))).join('');

const site = json('content/site.json');
fs.rmSync(OUT, { recursive: true, force: true });
fs.cpSync('static', OUT, { recursive: true });
fs.copyFileSync('src/style.css', `${OUT}/style.css`);
fs.copyFileSync('src/photos.js', `${OUT}/photos.js`);
fs.copyFileSync('src/essays.js', `${OUT}/essays.js`);
fs.copyFileSync('src/home.js', `${OUT}/home.js`);
fs.copyFileSync('src/timeline.js', `${OUT}/timeline.js`);
fs.copyFileSync('src/film.js', `${OUT}/film.js`);
fs.copyFileSync('src/404.js', `${OUT}/404.js`);
// The address of the styles and script changes with their content, so browsers never mix old and new.
const v = (f) => DRAFTS ? f : `${f}?v=${createHash('sha256').update(fs.readFileSync(`src/${f}`)).digest('hex').slice(0, 8)}`;
const uploadScriptVersion = createHash('sha256').update(fs.readFileSync('static/upload.js')).digest('hex').slice(0, 8);
const uploaderHtmlPath = `${OUT}/upload.html`;
const uploaderScript = DRAFTS ? 'upload.js' : `upload.js?v=${uploadScriptVersion}`;
fs.writeFileSync(uploaderHtmlPath, read(uploaderHtmlPath).replace('src="upload.js"', `src="${uploaderScript}"`));
fs.mkdirSync(`${OUT}/img`, { recursive: true });

// ---- Copyright. The years run from the site's first to the year of the build. ----
const YEAR = new Date().getFullYear();
const YEARS = YEAR > site.since ? `${site.since}–${YEAR}` : `${site.since}`;
const COPYRIGHT = `© ${YEARS} ${site.name}. All rights reserved.`;
// Written into the published copy of every picture, all of them Steven's, so that it travels with them. EXIF holds plain letters only.
const own = (im) => im.withExif({ IFD0: { Artist: site.name, Copyright: COPYRIGHT.replace('©', 'Copyright').replace('–', '-') } }).withXmp(`<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/" photoshop:Credit="${esc(site.name)}" xmpRights:Marked="True">
<dc:creator><rdf:Seq><rdf:li>${esc(site.name)}</rdf:li></rdf:Seq></dc:creator>
<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">${esc(COPYRIGHT)}</rdf:li></rdf:Alt></dc:rights>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`);

// ---- Images. EXIF (including location) is stripped; colour is converted to sRGB. The copyright is added. ----
const WIDTHS = [320, 640, 1280, 2000, 2800];
async function image(file, name, { mono = false, flat = false } = {}) {
  const base = flat ? sharp(file).rotate().flatten({ background: '#fff' }) : sharp(file).rotate(); // flat: clear areas turn white, not black
  const { data, info } = await (mono ? base.grayscale() : base).toBuffer({ resolveWithObject: true });
  const widths = [...new Set(WIDTHS.map((w) => Math.min(w, info.width)))];
  for (const w of widths) await own(sharp(data).resize(w).jpeg({ quality: 84, mozjpeg: true })).toFile(`${OUT}/img/${name}-${w}.jpg`);
  return { name, widths, w: info.width, h: info.height, ratio: info.width / info.height };
}
const src = (im, root, w = im.widths.at(-1)) => `${root}img/${im.name}-${w}.jpg`;
const img = (im, root, { alt, sizes, eager }) =>
  `<img src="${src(im, root)}" srcset="${im.widths.map((w) => `${src(im, root, w)} ${w}w`).join(', ')}" sizes="${sizes}" width="${im.w}" height="${im.h}" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}>`;

const homePhoto = await image('assets/home.jpg', 'steven-abrahams-rainier', { mono: true });
const aboutPhoto = await image('assets/about.jpg', 'steven-abrahams-portrait', { mono: true });
await own(sharp('assets/home.jpg').rotate().extract({ left: 0, top: 615, width: 1449, height: 761 }).grayscale().resize(1200, 630).jpeg({ quality: 84 })).toFile(`${OUT}/img/share.jpg`);

const groups = json('content/photos.json');
const listed = groups.flatMap((g) => g.photos);
for (const f of fs.readdirSync('photos').filter((f) => /\.(jpe?g|png|tiff?|webp)$/i.test(f))) {
  if (!listed.some((p) => p.file === f)) {
    console.warn(`photos/${f} is not in content/photos.json, so it was left out. Add alt text.`);
  }
}
// A timelapse has its still beside it in videos/, and a -small copy for phones and for the grid.
const still = (p) => p.video ? `videos/${path.parse(p.video).name}.jpg` : `photos/${p.file}`;
for (const p of listed) p.im = await image(still(p), path.parse(p.video ?? p.file).name);
for (const f of listed.filter((p) => p.video).flatMap((p) => [p.video, p.video.replace('.mp4', '-small.mp4')])) {
  fs.mkdirSync(`${OUT}/video`, { recursive: true });
  // Films carry their own copyright, added with ffmpeg as the README shows.
  if (!fs.readFileSync(`videos/${f}`).includes(site.name)) throw new Error(`videos/${f} has no copyright inside. The README shows how to add it.`);
  fs.copyFileSync(`videos/${f}`, `${OUT}/video/${f}`);
}
const photos = listed;
const series = groups.filter((g) => g.photos.length); // Empty groups stay off the site.

// ---- Sharing images: what LinkedIn, Messages and others show beside a link. ----
// A black card with the page title, a photograph (never cropped) and the name. Without a photograph, the portrait.
// The text needs assets/adventor.otf, the same font as static/fonts/adventor.woff: the image library cannot read .woff.
const CARD = { w: 1200, h: 630, pad: 48 };
const PORTRAIT = { file: 'img/share.jpg', alt: 'Steven Abrahams beside a misty lake, with Mount Rainier behind him' };
const cardText = (markup, size, width, spacing) => sharp({ text: { text: `<span foreground="white" letter_spacing="${Math.round(size * spacing * 1024)}">${markup}</span>`, font: `TeX Gyre Adventor ${size}`, fontfile: 'assets/adventor.otf', width: Math.floor(width), spacing: Math.round(size * 0.1), dpi: 72, rgba: true } }).png().toBuffer({ resolveWithObject: true });
async function shareImage(slug, heading, picture) {
  if (!picture) return PORTRAIT;
  const photo = photos.find((p) => p.im.name === picture);
  if (!photo && !picture.file) {
    console.warn(`"${picture}", the sharing image for ${slug}, is not a photograph on the site, so the portrait is used.`);
    return PORTRAIT;
  }
  const { w, h, pad } = CARD;
  const { file, alt, mono } = photo ? { file: still(photo), alt: photo.alt } : picture;
  const { width, height } = (await sharp(file).metadata()).autoOrient;
  // Upright and square photographs stand beside the title; wide ones sit under it.
  const beside = width / height < 1.2;
  const base = sharp(file).rotate().resize(w, beside ? h : 420, { fit: 'inside' });
  const shot = await (mono ? base.grayscale() : base).toBuffer({ resolveWithObject: true });
  const left = w - shot.info.width;
  const room = beside ? { w: left - 2 * pad, h: h - 3 * pad - 24 } : { w: w - 2 * pad, h: h - shot.info.height - 1.75 * pad };
  // The largest title that fits. Like the headlines, it never breaks inside a hyphenated word.
  const markup = text(heading).replace(/\w+-\w+/g, '<span allow_breaks="false">$&</span>');
  let words;
  for (let size = 88; size >= 28; size -= 2) {
    words = await cardText(markup, size, room.w, -0.02);
    if (words.info.width <= room.w && words.info.height <= room.h) break;
  }
  const name = await cardText(esc(site.name.toUpperCase()), 20, left - 1.25 * pad, 0.12);
  const card = sharp({ create: { width: w, height: h, channels: 3, background: '#000' } })
    .composite([
      { input: shot.data, left, top: h - shot.info.height },
      { input: words.data, left: pad, top: pad },
      { input: name.data, left: pad, top: h - pad - name.info.height },
    ])
    .jpeg({ quality: 84, mozjpeg: true });
  await own(card).toFile(`${OUT}/img/share-${slug}.jpg`);
  return { file: `img/share-${slug}.jpg`, alt };
}

// ---- Writing ----
const allWriting = fs.readdirSync('content/writing').filter((f) => f.endsWith('.md')).map((f) => {
  const [, head, body] = read(`content/writing/${f}`).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta = Object.fromEntries(head.split('\n').map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()]));
  return { ...meta, draft: meta.draft === 'true', slug: f.replace(/\.md$/, ''), body };
}).sort((a, b) => b.date.localeCompare(a.date));
const writing = allWriting.filter((a) => DRAFTS || !a.draft);
// Essays by topic. The topic with the newest essay comes first; pieces without a topic come last.
const OTHER = 'More essays';
const topicOf = (a) => a.topic || OTHER;
const topics = [...new Set(writing.map(topicOf))].sort((a, b) => (a === OTHER) - (b === OTHER)).map((name) => ({ name, items: writing.filter((a) => topicOf(a) === name) }));
// Two essays to read next: those named in `related:`, then the newest on the same topic, then the newest of all.
function next(a) {
  const named = (a.related ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  for (const s of named) {
    if (s === a.slug || !allWriting.some((b) => b.slug === s)) throw new Error(`content/writing/${a.slug}.md: "${s}" in related: is not another essay.`);
  }
  const picks = named.map((s) => writing.find((b) => b.slug === s)).filter(Boolean); // An unpublished draft is skipped.
  const others = writing.filter((b) => b !== a);
  return [...new Set([...picks, ...others.filter((b) => a.topic && b.topic === a.topic), ...others])].slice(0, 2);
}
// Pictures inside an essay: a line of its own such as ![What it shows](file.jpg "Optional caption"), with the file in content/writing/images/.
for (const a of writing) {
  a.figures = [];
  for (const [line, alt, file, caption] of a.body.matchAll(/^!\[(.*?)\]\(([^\s)]+)(?: "(.*)")?\)[ \t]*$/gm)) {
    if (!alt) throw new Error(`${a.slug}: describe ${file} between the square brackets.`);
    const im = await image(`content/writing/images/${file}`, `${a.slug}-${path.parse(file).name}`, { flat: true });
    a.body = a.body.replace(line, () => `\n\nFIGURE-${a.figures.length}\n\n`);
    a.figures.push({ im, alt, caption });
  }
}
const figure = (f, root) => `<figure>${img(f.im, root, { alt: curl(f.alt), sizes: '(max-width: 700px) 100vw, 48vw' })}${f.caption ? `<figcaption>${text(f.caption)}</figcaption>` : ''}</figure>`;
const essay = (a, root) => md(a.body).replace(/<p>FIGURE-(\d+)<\/p>/g, (_, i) => figure(a.figures[i], root));
const when = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

// ---- Pages. Links are relative, so the site works at any address or sub-path. The exception is 404.html:
// GitHub Pages serves it at whatever address was mistyped, however deep, so its links start from the site's root. ----
// Steven's company and its projects, on a page of its own and at the foot of the home page.
const company = json('content/human-made.json');
const companySection = (h, root) => `<section class="company" aria-labelledby="h-company"><h${h} id="h-company">${text(company.title)}</h${h}><div class="company-text"><p>${text(company.intro)}</p><ul>${company.projects.map((p) => `<li><h${h + 1}>${p.page || p.url ? `<a href="${p.page ? `${root}${p.page}.html` : esc(p.url)}">${text(p.name)}</a>` : text(p.name)}</h${h + 1}><p>${text(p.text)}</p><p class="status">${title(p.status)}</p>${p.page ? `<p class="to-project"><a href="${root}${p.page}.html">More about ${text(p.name)}</a></p>` : ''}</li>`).join('')}</ul><p><a href="${esc(company.url)}">${text(company.link)}</a></p></div></section>`;
const NAV = [['photographs', 'Photographs'], ['writing', 'Essays'], ['human-made', 'Human Made'], ['about', 'About']];
// The home glyph, drawn as thin as the letters beside it.
const HOUSE = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M1.5 8.5 9 2l7.5 6.5M3.75 6.75V16h10.5V6.75"/></svg>';
// Facts for search engines, the same ones the pages state in words.
const PERSON = { '@type': 'Person', '@id': `${site.url}/#person`, name: site.name, url: `${site.url}/`, image: `${site.url}/img/steven-abrahams-rainier-1280.jpg`, description: site.description, jobTitle: 'Group Product Manager', worksFor: { '@type': 'Organization', name: 'Microsoft' }, alumniOf: { '@type': 'CollegeOrUniversity', name: 'NYU Tisch School of the Arts' }, homeLocation: { '@type': 'Place', name: 'Seattle' }, knowsAbout: ['Software ecosystems', 'Product management', 'AI agents', 'Future of work', 'Landscape photography'], sameAs: [site.linkedin, site.instagram] };
const AUTHOR = { '@type': 'Person', '@id': PERSON['@id'], name: site.name, url: PERSON.url };
const address = (file) => `${site.url}/${file === 'index.html' ? '' : file}`;
const built = [];
function page(file, { title, seo, description = site.description, body, current, cls = '', script = '', facts, type = 'website', updated, pictures = [], share = PORTRAIT }) {
  if (file !== '404.html') built.push({ file, updated, pictures });
  const root = file === '404.html' ? new URL(`${site.url}/`).pathname : '../'.repeat(file.split('/').length - 1);
  const full = seo ?? (title ? `${curl(title)} – ${site.name}` : site.name);
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(full)}</title>
<meta name="description" content="${text(description)}">
${DRAFTS ? '<meta name="robots" content="noindex">\n<meta name="claude:search" content="Preview of a black-and-white personal website with photographs, writing, a project page and a biography.">\n' : ''}${file !== '404.html' ? `<link rel="canonical" href="${address(file)}">\n<meta property="og:url" content="${address(file)}">\n` : ''}<meta property="og:type" content="${type}">
<meta property="og:site_name" content="${site.name}">
<meta name="author" content="${site.name}">
<meta name="twitter:card" content="summary_large_image">
<meta property="og:title" content="${esc(full)}">
<meta property="og:description" content="${text(description)}">
<meta property="og:image" content="${site.url ? `${site.url}/` : root}${share.file}">
<meta property="og:image:width" content="${CARD.w}">
<meta property="og:image:height" content="${CARD.h}">
<meta property="og:image:alt" content="${text(share.alt)}">
<link rel="icon" href="${root}favicon.svg" type="image/svg+xml">
<link rel="preload" href="${root}fonts/adventor.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="${root}${v('style.css')}">
${facts ? `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...facts }).replace(/</g, '\\u003c')}</script>\n` : ''}</head>
<body class="${cls}">
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="home" href="${root}index.html"${file === 'index.html' ? ' aria-current="page"' : ''}>${site.name}</a>
<nav aria-label="Main"><a class="glyph" href="${root}index.html" aria-label="Home"${file === 'index.html' ? ' aria-current="page"' : ''}>${HOUSE}</a>${NAV.map(([s, l]) => `<a href="${root}${s}.html"${current === s ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>
${current === 'human-made' ? `<nav class="projects" aria-label="Projects">${company.projects.filter((p) => p.page).map((p) => `<a href="${root}${p.page}.html"${file === `${p.page}.html` ? ' aria-current="page"' : ''}>${text(p.name)}</a>`).join('')}</nav>
` : ''}</header>
<main id="main">
${body(root)}
</main>
<footer class="foot">
<p class="foot-links"><a rel="me" href="${site.linkedin}">LinkedIn</a><a rel="me" href="${site.instagram}">Instagram</a><a href="${company.url}">Human Made Development</a></p>
<p>${COPYRIGHT}</p>
</footer>
${script ? `<script src="${root}${v(script)}"></script>\n` : ''}</body>
</html>
`;
  fs.mkdirSync(path.dirname(`${OUT}/${file}`), { recursive: true });
  fs.writeFileSync(`${OUT}/${file}`, html);
}

const month = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' });
const essayRow = (root) => (a) => `<li><a href="${root}writing/${a.slug}.html"><span class="t"><span>${title(a.title)}</span></span><span class="s">${text(a.summary)}${a.draft ? ' (Draft, not published)' : ''}</span><span class="d">${month(a.date)}</span></a></li>`;

const prototypes = json('content/prototypes.json');
// A row with its small poster, for the Essays page and Read next.
const withArt = (x, row) => row(x).replace(/^<li><a [^>]*>/, (a) => a + (essayArt[x.art] ?? essayArt.plain));
const protoRow = (p) => `<li><a href="${esc(p.url)}" target="_blank" rel="noopener"><span class="t"><span>${title(p.title)}</span></span><span class="s">${text(p.summary)}</span><span class="d">${text(p.note)}<span class="unseen"> (opens in a new tab)</span></span></a></li>`;
// Essays, newest first, with each prototype set after the number of essays it asks for.
const list = (root, essays = writing, protos = prototypes) => {
  const out = essays.map(essayRow(root));
  protos.forEach((p) => out.splice(p.after, 0, protoRow(p)));
  return `<ul class="titles">${out.join('')}</ul>`;
};

// Each collection has an address of its own, photographs.html#japan, from its `id` or its title.
const slug = (g) => g.id ?? g.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const ids = [...series.map(slug), ...photos.map((p) => p.im.name), 'equipment'];
for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) throw new Error(`content/photos.json: two things on the Photographs page would share the address #${id}.`);
// Photos sit in even rows, never cropped. src/photos.js gathers them in one grid, small, medium or large; without it each
// collection stands under its own heading.
const wall = (items, root, link) => `<div class="wall">${items.map((p) => `<a id="${p.im.name}" style="--r:${p.im.ratio.toFixed(4)}" href="${link(p)}"${p.title ? ` data-title="${text(p.title)}"` : ''}${p.video ? ` data-at="${p.at ?? 0}" data-still="${src(p.im, '')}"` : ''}>${img(p.im, root, { alt: p.alt, sizes: '(max-width: 700px) 60vw, 30vw' })}${p.video ? '<svg class="play" viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0l10 6-10 6z"/></svg>' : ''}</a>`).join('')}</div>`;
const full = (p) => p.video ? `video/${p.video}` : src(p.im, '');

// Eight photographs for the home page, four to a row on a computer and two on a phone, never cropped.
const PRINTS = ['reflection-lake', 'ferry-booth', 'fuji-summit', 'montmartre', 'driftwood', 'dahlia', 'amsterdam-cyclist', 'dscf2564'];
function prints(root) {
  const set = PRINTS.map((n) => photos.find((p) => p.im.name === n)).filter(Boolean);
  const share = (i, n) => {
    const from = i - (i % n);
    return (set[i].im.ratio / set.slice(from, from + n).reduce((t, p) => t + p.im.ratio, 0)).toFixed(5);
  };
  return `<div class="prints">${set.map((p, i) => `<a style="--r:${p.im.ratio.toFixed(4)};--four:${share(i, 4)};--two:${share(i, 2)}" href="${root}photographs.html#${p.im.name}">${img(p.im, root, { alt: p.alt, sizes: `(max-width: 700px) ${Math.ceil(90 * share(i, 2))}vw, ${Math.ceil(95 * share(i, 4))}vw` })}</a>`).join('')}</div>`;
}

// The 404 page: a slideshow of eight photographs, each linking to its place on the Photographs page.
// Without JavaScript the eight stand as a grid; src/404.js turns them into a slideshow.
const slideshow404 = (root) => {
  const set = PRINTS.map((n) => photos.find((p) => p.im.name === n)).filter(Boolean);
  return `<div class="slideshow" role="group" aria-label="Photographs by Steven Abrahams">${set.map((p, i) => `<a href="${root}photographs.html#${p.im.name}" data-title="${text(p.title ?? '')}">${img(p.im, root, { alt: p.alt, sizes: '(max-width: 700px) 100vw, 90vw', eager: i === 0 })}</a>`).join('')}</div><p class="slide-caption">${text(set[0]?.title ?? '')}</p>`;
};

// Beside the introduction, one picture at a time: upright photographs, with the portrait third. src/home.js turns them over, without end.
const OPENING = ['snowy-creek', 'golden-moon', 'portrait', '62424f3a-5971-46fe-9c62-5e292dc17028', 'fuji-lantern', 'driftwood', 'yellow-sailboat', 'moss-stream', 'hat-shop', 'terracotta-roof', 'ferry-booth', 'vending-machine'];
const PORTRAIT_ALT = 'Steven Abrahams in a cap and down jacket beside a misty lake, with Mount Rainier behind him';
function opening(root) {
  const set = OPENING.map((n) => n === 'portrait' ? { im: homePhoto, alt: PORTRAIT_ALT } : photos.find((p) => p.im?.name === n)).filter(Boolean);
  const show = (p, eager) => img(p.im, root, { alt: p.alt, sizes: '(max-width: 700px) 100vw, 42vw', eager });
  return `${show(set[0], true)}<template>${set.slice(1).map((p) => show(p)).join('').replaceAll(' loading="lazy"', '')}</template>`;
}

// The newest piece marked `featured: true` sits under the opening of the home page.
const featured = writing.find((a) => a.featured === 'true');
const feature = (root, a) => `<section class="feature" aria-labelledby="h-feature"><h2 id="h-feature"><a href="${root}writing/${a.slug}.html">${title(a.title)}</a></h2><div><p>${text(a.summary)}</p><p><a href="${root}writing/${a.slug}.html">Read the essay</a></p></div></section>
`;

page('index.html', {
  cls: 'is-home', script: 'home.js', seo: site.title, pictures: [homePhoto],
  facts: { '@graph': [{ '@type': 'WebSite', '@id': `${site.url}/#site`, name: site.name, url: `${site.url}/`, publisher: { '@id': PERSON['@id'] } }, { '@type': 'ProfilePage', url: `${site.url}/`, mainEntity: { '@id': PERSON['@id'] } }, PERSON] },
  body: (root) => `<section class="hero">
<div class="hero-text">${heroArt}<h1>Steven Abrahams</h1><p class="words">${text(site.intro).split(' ').map((w, i) => `<span style="--n:${i}">${w}</span>`).join(' ')}</p></div>
<div class="hero-photo">${opening(root)}</div>
</section>
${featured ? feature(root, featured) : ''}<section aria-labelledby="h-photos"><h2 id="h-photos" class="bar"><a href="photographs.html">Photographs</a></h2>${prints(root)}<p class="prints-more"><a href="photographs.html">All photographs</a></p></section>
<section aria-labelledby="h-writing"><h2 id="h-writing" class="bar"><a href="writing.html">Essays and Prototypes</a></h2>${list(root, writing.filter((a) => a.home === 'true'), prototypes.filter((p) => p.home))}<p class="more"><a href="writing.html">All essays and prototypes</a></p></section>
${companySection(2, root)}`,
});

// What is in the camera bag, from content/equipment.json. It has its own view on the Photographs page.
const equipment = () => `<section id="equipment"><h2 class="bar" tabindex="-1">Equipment</h2><div class="gear">${json('content/equipment.json').map((g) => `<section><h3>${text(g.title)}</h3><div>${g.note ? `<p>${text(g.note)}</p>` : ''}<ul>${g.items.map((t) => `<li>${text(t)}</li>`).join('')}</ul></div></section>`).join('')}</div></section>`;

// The controls of the full-screen view: thin line icons, each with its name for screen readers and as a tooltip.
const icon = (cls, name, data, path) => `<button type="button" class="${cls}" ${data} aria-label="${name}" title="${name}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;

page('photographs.html', {
  title: 'Photographs', share: await shareImage('photographs', 'Photographs', 'reflection-lake'), current: 'photographs', cls: 'is-photos', script: 'photos.js', pictures: photos.map((p) => p.im),
  seo: `Photographs of Mount Rainier, Mount Baker, Mount Fuji and the Northwest – ${site.name}`,
  description: 'Photographs by Steven Abrahams: Mount Rainier at sunrise, astrophotography of the Milky Way and the moon, Mount Baker, Mount Fuji and Tokyo, the Pacific Northwest, Death Valley, Paris and Amsterdam, timelapses of the mountains, and the equipment behind them.',
  facts: { '@type': 'ImageGallery', name: `Photographs by ${site.name}`, url: address('photographs.html'), author: AUTHOR, image: photos.map((p) => ({ '@type': 'ImageObject', contentUrl: `${site.url}/${src(p.im, '')}`, description: p.alt, creator: AUTHOR, creditText: site.name, copyrightNotice: COPYRIGHT })) },
  body: (root) => `<h1 class="unseen">Photographs</h1><div class="shelf"><nav aria-label="Collections"><a href="#">All</a>${series.map((g) => `<a href="#${slug(g)}">${text(g.title)}</a>`).join('')}<a href="#equipment">Equipment</a></nav><div class="sizes" role="group" aria-label="Photograph size">${['Small', 'Medium', 'Large'].map((n) => `<button type="button" data-size="${n[0].toLowerCase()}" aria-label="${n}">${n[0]}</button>`).join('')}</div><a class="buy-prints" href="https://fineartamerica.com/profiles/1-steven-abrahams/shop" target="_blank" rel="noopener">Buy prints</a></div>
${series.map((g) => `<section class="series" id="${slug(g)}"${g.black ? ' data-ground="black"' : ''}><h2 class="bar" tabindex="-1">${text(g.title)}</h2>${g.text ? `<p class="series-text">${text(g.text)}</p>` : ''}${wall(g.photos, root, full)}${g.equipment ? `<p class="to-gear"><a href="#equipment">The equipment I use</a></p>` : ''}</section>`).join('')}${equipment()}
<dialog id="viewer" aria-label="Photograph"><span class="count"></span>${icon('close', 'Close', 'data-close', 'M5 5 19 19M19 5 5 19')}${icon('back', 'Previous', 'data-go="-1"', 'M15 4 7 12 15 20')}<img alt=""><video muted loop playsinline hidden></video>${icon('on', 'Next', 'data-go="1"', 'M9 4 17 12 9 20')}<div class="viewer-note"><button type="button" data-play hidden>Pause</button><p></p><span>© ${site.name}</span></div></dialog>`,
});

// The Essays page works like the Photographs page: src/essays.js shows everything in one list, or the topic in the address,
// such as writing.html#work-and-people. Without it each topic stands under its own heading, with Prototypes last.
const PROTOTYPES = 'Prototypes';
const shelves = [...topics.map((t) => t.name), ...(prototypes.length ? [PROTOTYPES] : [])];
const topicId = (name) => slug({ title: name });
for (const id of shelves.map(topicId)) if (shelves.filter((n) => topicId(n) === id).length > 1) throw new Error(`Two topics on the Essays page would share the address #${id}.`);
// The row of topics. On an essay's own page it leads back to the list, with the essay's topic marked.
const topicNav = (base = '', current) => `<div class="shelf"><nav aria-label="Topics"><a href="${base || '#'}">All</a>${shelves.map((n) => `<a href="${base}#${topicId(n)}"${n === current ? ' aria-current="true"' : ''}>${text(n)}</a>`).join('')}</nav></div>`;
function sections(root) {
  // data-at is a row's place when everything shows: newest first, each prototype after the number of essays it asks for.
  const order = [...writing];
  prototypes.forEach((p) => order.splice(p.after, 0, p));
  const rows = (items, row) => `<ul class="titles">${items.map((x) => withArt(x, row).replace('<li>', `<li data-at="${order.indexOf(x)}">`)).join('')}</ul>`;
  const section = (name, body) => `<section class="topic" id="${topicId(name)}"><h2 class="bar">${text(name)}</h2>${body}</section>`;
  return topics.map((t) => section(t.name, rows(t.items, essayRow(root)))).join('') + (prototypes.length ? section(PROTOTYPES, rows(prototypes, protoRow)) : '');
}
page('writing.html', {
  title: 'Essays and Prototypes', share: await shareImage('writing', 'Essays and Prototypes', 'lake-washington-dock'), current: 'writing', cls: 'is-essays', script: 'essays.js', seo: `Essays and prototypes on product management, ecosystems and AI – ${site.name}`,
  description: 'Essays and prototypes by Steven Abrahams on product management, software ecosystems, AI agents and the future of work.',
  body: (root) => `<h1 class="unseen">Essays and Prototypes</h1>${topicNav()}${sections(root)}<p class="note">I also write about product management and agents <a href="${site.linkedin}">on LinkedIn</a>. The views here are mine and not Microsoft’s.</p>`,
});
for (const a of writing) {
  const share = await shareImage(a.slug, a.title, a.image);
  page(`writing/${a.slug}.html`, {
    title: a.title, current: 'writing', cls: 'is-essays', script: 'essays.js', description: a.summary, type: 'article', updated: a.date, share, pictures: a.figures.map((f) => f.im),
    facts: { '@type': 'BlogPosting', headline: a.title, description: a.summary, datePublished: a.date, url: address(`writing/${a.slug}.html`), mainEntityOfPage: address(`writing/${a.slug}.html`), image: `${site.url}/${share.file}`, author: AUTHOR, ...(a.original ? { sameAs: a.original } : {}) },
    body: (root) => `${topicNav(`${root}writing.html`, topicOf(a))}<article class="essay"><h1${a.title.length > 45 ? ' class="long"' : ''}>${title(a.title)}</h1><p class="date">${a.draft ? 'Draft, not published' : `<time datetime="${a.date}">${when(a.date)}</time>`}</p>${essay(a, root)}${a.original ? `<p class="original"><a href="${esc(a.original)}">First published on LinkedIn</a></p>` : ''}</article>${next(a).length ? `<section class="next" aria-labelledby="h-next"><h2 id="h-next" class="bar">Read next</h2><ul class="titles">${next(a).map((b) => withArt(b, essayRow(root))).join('')}</ul><p class="more"><a href="${root}writing.html">All essays and prototypes</a></p></section>` : ''}`,
  });
}

page('human-made.html', {
  title: company.title, share: await shareImage('human-made', company.title, 'ivy-building'), current: 'human-made', cls: 'is-company', description: company.description,
  body: (root) => `<div class="company-head"><h1>${text(company.title)}</h1><p>${text(company.intro)}</p></div>
<ul class="shops">${company.projects.map((p) => `<li class="shop-${p.shop}"><div><h2>${text(p.name)}</h2><p>${text(p.text)}</p><p class="status">${title(p.status)}</p>${p.page ? `<p class="to-project"><a href="${root}${p.page}.html">More about ${text(p.name)}</a></p>` : ''}</div>${read(`src/shops/${p.shop}.svg`)}</li>`).join('')}</ul>
<p class="company-links"><a href="${esc(company.url)}">${text(company.link)}</a><a href="${root}writing/why-i-built-riri-with-ai.html">Read why I built RiRi with AI</a></p>`,
});
// A project with a `page` has one here too, in its own brand: words from content/project-pages.json, looks from style.css.
const projectPages = json('content/project-pages.json');
const lens = read('src/madewith-lens.svg'), madeWithLogo = read('src/madewith-logo.svg');
// madeWith's sharing image: its logo and the open lens on its pale ground. The site's black card would break its brand.
async function madeWithShare() {
  const part = (svg, width) => sharp(Buffer.from(svg), { density: 200 }).resize({ width }).png().toBuffer();
  const loose = lens.replace(/style="--x:(\S+?)px;--y:(\S+?)px"/g, 'transform="translate($1 $2)"').replace('>', `><style>${read('src/style.css').match(/\/\* lens \*\/([\s\S]*?)\/\* end lens \*\//)[1].replace(/\.lens /g, '')}</style>`);
  const card = sharp({ create: { width: CARD.w, height: CARD.h, channels: 3, background: '#f3f9f9' } }).composite([{ input: await part(madeWithLogo, 420), left: 64, top: 270 }, { input: await part(loose, 640), left: 520, top: 80 }]).jpeg({ quality: 88, mozjpeg: true });
  await own(card).toFile(`${OUT}/img/share-madewith.jpg`);
  return { file: 'img/share-madewith.jpg', alt: 'The madeWith logo beside a drawing of a camera lens pulled apart' };
}
// RiRi's: its mark and headline on its pale ground. The type is drawn as shapes in src/riri-share.svg, so no font is needed.
async function ririShare() {
  await own(sharp(Buffer.from(read('src/riri-share.svg'))).resize(CARD.w, CARD.h).jpeg({ quality: 90, mozjpeg: true })).toFile(`${OUT}/img/share-riri.jpg`);
  return { file: 'img/share-riri.jpg', alt: 'RiRi. You make it by hand. Show people how.' };
}
// RiRi's page follows riri.studio's own: a headline, a wide film, and how a maker takes part. The film is licensed stock
// footage, so it plays from made-with.app and never goes in this public repository.
const ririBody = (d, p) => (root) => {
  const f = d.film, madeWith = `${root}madewith.html`;
  return `<article class="riri"><p class="marks"><span class="wordmark">RiRi<span>.</span></span><a href="${madeWith}">with <b>${read('src/madewith-mark.svg').trim()}madeWith</b></a></p>
<h1>${text(d.line).replace(/ \*(.+?)\*/, '<br><em>$1</em>')}</h1>
<div class="film"><video src="${f.src}" poster="${f.poster}" muted loop playsinline controls preload="none" aria-label="${esc(f.alt)}"></video><button type="button" hidden>Play</button></div>
<div class="under-film"><div class="scenes" role="group" aria-label="Choose what to watch" hidden>${f.scenes.map((x, i) => `<button type="button" aria-pressed="${i === 0}" data-from="${x.from}" data-to="${x.to}">${text(x.name)}</button>`).join('')}</div><p>${text(f.note)}</p></div>
<ol class="riri-steps">${d.steps.map((x) => `<li><h2>${text(x.name)}</h2><p>${text(x.text)}</p></li>`).join('')}</ol>
<section class="behind"><h2>${text(d.promise)}</h2><div><p>${text(d.promiseText)}</p><p><a href="${madeWith}">See how madeWith works</a></p></div></section>
<p class="status">${title(p.status)}</p>
<p class="visits"><a class="visit" href="${esc(p.url)}">${title(d.link)}</a><a class="visit more" href="${root}${d.more.href}">${title(d.more.link)}</a></p></article>`;
};
for (const p of company.projects.filter((p) => p.page)) {
  const d = projectPages[p.page];
  const photo = d.photo && photos.find((x) => x.im.name === d.photo);
  if (d.photo && !photo) throw new Error(`content/project-pages.json: "${d.photo}" is not a photograph on the site.`);
  const picture = (root) => photo ? img(photo.im, root, { alt: photo.alt, sizes: '(max-width: 700px) 100vw, 50vw', eager: true }) : `${lens}<figcaption>${text(d.caption)}</figcaption>`;
  page(`${p.page}.html`, {
    title: p.name, current: 'human-made', cls: `is-project is-${p.page}`, description: d.description, pictures: photo ? [photo.im] : [],
    script: d.film ? 'film.js' : undefined,
    share: photo ? await shareImage(p.page, p.name, d.photo) : d.film ? await ririShare() : await madeWithShare(),
    body: d.film ? ririBody(d, p) : (root) => `<article class="project"><div class="project-text"><h1>${p.page === 'madewith' ? madeWithLogo : text(p.name)}</h1><p class="line">${text(d.line)}</p>${d.text.map((t) => `<p>${text(t)}</p>`).join('')}<p class="status">${title(p.status)}</p><p><a class="visit" href="${esc(p.url)}">${title(d.link)}</a></p></div><figure>${picture(root)}</figure></article>`,
  });
}

// The way from NYU to now. The bars above the posters are drawn to scale; the posters are all one size.
const jobs = json('content/timeline.json');
const START = 1987, SPAN = 2027 - START;
const timeline = () => `<section class="timeline" aria-labelledby="h-timeline"><div class="timeline-head"><h2 id="h-timeline">From NYU to Copilot</h2><div class="steps"><button type="button" data-step="-1">Previous</button><button type="button" data-step="1">Next</button></div></div>
<nav class="years" aria-label="Timeline">${jobs.map((j, i) => `<a href="#t${i + 1}" ${jobs.slice(0, i).some((k) => j.from < k.to) ? 'class="over" ' : ''}style="--from:${(((j.from - START) / SPAN) * 100).toFixed(2)}%;--long:${(((j.to - j.from) / SPAN) * 100).toFixed(2)}%" aria-label="${text(j.name)}, ${j.years}"></a>`).join('')}${[1987, 1997, 2007, 2017].map((y) => `<span style="left:${((y - START) / SPAN) * 100}%">${y}</span>`).join('')}<span class="now">Now</span></nav>
<ol class="strip" tabindex="0" aria-label="Roles from 1987 to now">${jobs.map((j, i) => `<li id="t${i + 1}">${art[j.art]}<div class="job"><p class="when">${j.years}</p><h3>${j.url ? `<a href="${j.url}">${text(j.name)}</a>` : text(j.name)}</h3><p class="role">${text(j.role)}</p>${j.text ? `<p>${text(j.text)}</p>` : ''}</div></li>`).join('')}</ol></section>`;

const ABOUT_ALT = 'Steven Abrahams smiling, with dark curly hair and black-rimmed glasses';
page('about.html', {
  title: 'About', share: await shareImage('about', 'About', { file: 'assets/about.jpg', alt: ABOUT_ALT, mono: true }), current: 'about', script: 'timeline.js', pictures: [aboutPhoto], seo: `About ${site.name}, product manager at Microsoft`,
  description: 'Steven Abrahams is a Group Product Manager at Microsoft in Seattle. Messenger, Windows, Skype, Teams and Copilot since 2005; before that ShareBuilder and Getty Images.',
  facts: { '@type': 'AboutPage', url: address('about.html'), mainEntity: PERSON },
  body: (root) => `<div class="about"><div class="about-photo">${img(aboutPhoto, root, { alt: ABOUT_ALT, sizes: '(max-width: 700px) 100vw, 40vw', eager: true })}</div>
<div class="about-text"><h1>About</h1>${md(read('content/about.md'))}<p class="resume"><a href="${root}steven-abrahams-resume.pdf">Read my resume (PDF)</a></p>
</div></div>${timeline()}`,
});

page('404.html', { title: 'Page not found', cls: 'is-404', script: '404.js', pictures: PRINTS.map((n) => photos.find((p) => p.im.name === n)).filter(Boolean).map((p) => p.im), body: (root) => `<h1 class="big">Page not found</h1><p class="note">That page isn't here — but these photographs are. Take a look, or <a href="${root}index.html">go home</a>, or see <a href="${root}photographs.html">all photographs</a>.</p>${slideshow404(root)}` });

fs.writeFileSync(`${OUT}/robots.txt`, `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
fs.writeFileSync(`${OUT}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${built.map((p) => `<url><loc>${address(p.file)}</loc>${p.updated ? `<lastmod>${p.updated}</lastmod>` : ''}${p.pictures.map((im) => `<image:image><image:loc>${site.url}/${src(im, '')}</image:loc></image:image>`).join('')}</url>`).join('\n')}
</urlset>
`);

console.log(`Built ${OUT}/ with ${photos.length} photos and ${writing.length} pieces of writing${DRAFTS ? ' (drafts included)' : ''}.`);
