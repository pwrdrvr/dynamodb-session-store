// Give every TypeDoc page its own <title> and meta description.
//
// TypeDoc writes the same description ("Documentation for <package>") on every
// page and titles like "@pwrdrvr/dynamodb-session-store". These pages are served
// at https://pwrdrvr.com/dynamodb-session-store/, so search engines count them
// as part of pwrdrvr.com, and Bing flags the duplicate descriptions and short
// titles there. Runs after `typedoc` in `npm run build:docs`.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const DOCS = 'docs';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const NAME = pkg.name;
const TAGLINE = 'a DynamoDB session store for express-session';
const MAX = 155;

const KINDS = { classes: 'class', interfaces: 'interface', types: 'type', functions: 'function', variables: 'variable', enums: 'enum' };

const decode = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
const escape = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const text = (html) => decode(html.replace(/<[^>]*>/g, '')).replace(/`/g, '').replace(/\s+/g, ' ').trim();

function clip(s) {
  if (s.length <= MAX) return s;
  const cut = s.slice(0, MAX - 1);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? (e.name === 'assets' ? [] : walk(join(dir, e.name))) : e.name.endsWith('.html') ? [join(dir, e.name)] : [],
  );
}

function metaFor(path, html) {
  const rel = relative(DOCS, path);
  if (rel === 'index.html') {
    return {
      title: `${NAME}: DynamoDB store for express-session`,
      description: 'express-session store for DynamoDB that cuts touch writes and can use eventually consistent reads, for higher throughput and lower cost.',
    };
  }
  if (rel === 'modules.html') {
    return {
      title: `API reference: ${NAME}`,
      description: `Every class, interface and type exported by ${NAME}, ${TAGLINE}.`,
    };
  }
  const [dir, file] = rel.split('/');
  const symbol = file.replace(/\.html$/, '');
  const kind = KINDS[dir] ?? 'symbol';
  const summary = html.match(/class="tsd-comment tsd-typography"><p>([\s\S]*?)<\/p>/);
  let description = summary ? text(summary[1]) : `API reference for the ${symbol} ${kind}.`;
  if (!/[.!?]$/.test(description)) description += '.';
  if (description.length < 70) description += ` Part of ${NAME}, ${TAGLINE}.`;
  return { title: `${symbol} ${kind}: ${NAME} API`, description };
}

let count = 0;
for (const path of walk(DOCS)) {
  const html = readFileSync(path, 'utf8');
  const { title, description } = metaFor(path, html);
  const out = html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${escape(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\/?>/, `<meta name="description" content="${escape(clip(description))}"/>`);
  if (out !== html) {
    writeFileSync(path, out);
    count++;
  }
}
console.log(`docs-seo: updated ${count} page(s)`);
