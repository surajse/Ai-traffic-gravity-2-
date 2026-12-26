import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HOME_FAQS,
  LIVE_REPLAY_METRICS,
  LIVE_REPLAY_PROOF,
  PRICING_TIERS,
  SITE_URL,
  getAllBots,
  getBotSeoSnippet,
  getFaqJsonLd,
  getOrganizationJsonLd,
  getSoftwareApplicationJsonLd,
  normalizeCanonicalPath,
  safeHttpsUrl,
  serializeJsonLd,
} from '../src/lib/seo-data';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const siteRoot = path.resolve(__dirname, '..');
const distDir = path.join(siteRoot, 'dist');
const css = fs.readFileSync(path.join(siteRoot, 'src/styles/global.css'), 'utf8');

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderLayout(opts: {
  title: string;
  description: string;
  canonicalPath: string;
  jsonLd: Array<Record<string, unknown>>;
  body: string;
}): string {
  const canonicalUrl = `${SITE_URL}${normalizeCanonicalPath(opts.canonicalPath)}`;
  const jsonLdScripts = opts.jsonLd
    .map((entry) => `<script type="application/ld+json">${serializeJsonLd(entry)}</script>`)
    .join('\n');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(opts.title)}</title>
    <meta name="description" content="${escapeHtml(opts.description)}" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(opts.title)}" />
    <meta property="og:description" content="${escapeHtml(opts.description)}" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:type" content="website" />
    <style>${css}</style>
    ${jsonLdScripts}
  </head>
  <body>
    <header class="site-header">
      <div class="container site-header-inner">
        <a class="brand" href="/">AI Traffic Gravity</a>
        <nav class="site-nav" aria-label="Primary navigation">
          <a href="/bots/">Bot Registry</a>
          <a href="/live/">Live</a>
          <a href="/docs/">Docs</a>
          <a href="/#pricing">Pricing</a>
          <a href="/#faq">FAQ</a>
        </nav>
        <a class="btn-primary" href="/docs/sdks/quickstart/">Install SDK</a>
      </div>
    </header>
    <main>${opts.body}</main>
    <footer class="site-footer">
      <div class="container footer-row">
        <span>AI Traffic Gravity · Open-source edge AI traffic attribution (MIT SDKs · AGPLv3 core)</span>
        <span>Cookieless · Zero raw IP storage · Hostinger static deployment</span>
      </div>
    </footer>
  </body>
</html>
`;
}

function writePage(relPath: string, html: string) {
  const fullPath = path.resolve(distDir, relPath);
  assert.ok(fullPath.startsWith(distDir + path.sep), `refusing write outside dist: ${relPath}`);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, html, 'utf8');
}

function main() {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  const bots = getAllBots();

  // 1. Home page
  writePage(
    'index.html',
    renderLayout({
      title: 'AI Traffic Gravity — Verified AI Bot Observability & Attribution',
      description:
        'Open-source, edge-native AI bot verification, Dark AI referral attribution, and robots.txt/WAF/RSL policy control.',
      canonicalPath: '/',
      jsonLd: [
        getOrganizationJsonLd(),
        getSoftwareApplicationJsonLd(),
        getFaqJsonLd(HOME_FAQS),
      ],
      body: `
        <section class="hero"><div class="container">
          <p class="meta-line">Open-source edge observability · MIT SDKs · AGPLv3 self-hostable core</p>
          <h1>Verify every AI crawler before it reaches your origin.</h1>
          <p>Separate real OpenAI, Google, Perplexity, and Anthropic traffic from spoofed user agents.</p>
          <div class="actions">
            <a class="btn-primary" href="/docs/sdks/quickstart/">Read SDK Quickstart</a>
            <a class="btn-secondary" href="/bots/">Browse ${bots.length} Verified Crawlers</a>
          </div>
        </div></section>
        <section class="section" id="pricing"><div class="container">
          <h2>Transparent USD pricing</h2>
          <div class="pricing-grid">${PRICING_TIERS.map((t) => `<article class="card"><h3>${escapeHtml(t.name)}</h3><p class="mono tabular-nums">${escapeHtml(t.price)}</p><p class="meta-line">${escapeHtml(t.detail)}</p></article>`).join('')}</div>
        </div></section>
        <section class="section" id="faq"><div class="container">
          <h2>Frequently asked questions</h2>
          <div class="grid-bento">${HOME_FAQS.map((f) => `<article class="card col-6"><h3>${escapeHtml(f.question)}</h3><p class="meta-line">${escapeHtml(f.answer)}</p></article>`).join('')}</div>
        </div></section>
      `,
    }),
  );

  // 2. Bots directory
  writePage(
    'bots/index.html',
    renderLayout({
      title: 'AI Crawler & Bot IP Registry — AI Traffic Gravity',
      description: `Official IP ranges, intent classification, and snippets for ${bots.length} AI crawlers.`,
      canonicalPath: '/bots/',
      jsonLd: [getOrganizationJsonLd()],
      body: `
        <section class="hero"><div class="container">
          <p class="meta-line">MIT Bot Registry · ${bots.length} tracked crawler tokens</p>
          <h1>AI Crawler &amp; Official IP Registry</h1>
        </div></section>
        <section class="section"><div class="container"><div class="table-wrap"><table>
          <thead><tr><th>Crawler Token</th><th>Operator</th><th>Intent</th><th>Web Bot Auth</th><th>Default Policy</th></tr></thead>
          <tbody>${bots.map((b) => `<tr><td><a class="mono" href="/bots/${escapeHtml(b.id)}/">${escapeHtml(b.token)}</a></td><td>${escapeHtml(b.operator)}</td><td>${escapeHtml(b.intent)}</td><td>${b.signatureAgentSupported ? 'Supported' : 'IP/CIDR only'}</td><td class="mono">${escapeHtml(b.defaultPolicy)}</td></tr>`).join('')}</tbody>
        </table></div></div></section>
      `,
    }),
  );

  // 3. Programmatic /bots/<id>/index.html pages
  for (const bot of bots) {
    const seo = getBotSeoSnippet(bot);
    writePage(
      `bots/${bot.id}/index.html`,
      renderLayout({
        title: `${bot.token} (${bot.operator}) IP Ranges & Verification Guide`,
        description: `${bot.description} Official feed ${bot.officialFeedUrl}`,
        canonicalPath: `/bots/${bot.id}/`,
        jsonLd: [seo.jsonLd],
        body: `
          <section class="hero"><div class="container">
            <p class="meta-line"><a href="/bots/">Bot Registry</a> · ${escapeHtml(bot.operator)} · ${escapeHtml(bot.intent)}</p>
            <h1 class="mono">${escapeHtml(bot.token)}</h1>
            <p>${escapeHtml(bot.description)}</p>
            <div class="actions">
              <a class="btn-primary" href="/docs/sdks/quickstart/">Verify with MIT SDK</a>
              <a class="btn-secondary" href="${escapeHtml(safeHttpsUrl(bot.officialFeedUrl))}" rel="noopener noreferrer">Official IP Feed</a>
            </div>
          </div></section>
          <section class="section"><div class="container grid-bento">
            <article class="card col-6">
              <h2>Network identity</h2>
              <p class="meta-line">ASN: <span class="mono">${escapeHtml(bot.asnOrg)}</span></p>
              <pre class="code-block"><code>${escapeHtml(bot.sampleCidrs.join('\n'))}</code></pre>
            </article>
            <article class="card col-6">
              <h2>Recommended robots.txt</h2>
              <pre class="code-block"><code>${escapeHtml(seo.robotsTxt)}</code></pre>
              <pre class="code-block"><code>${escapeHtml(seo.cloudflareWaf)}</code></pre>
            </article>
          </div></section>
        `,
      }),
    );
  }

  // 4. Static Starlight docs placeholders in dist
  writePage(
    'docs/index.html',
    renderLayout({
      title: 'Documentation — AI Traffic Gravity',
      description: 'Edge-native AI bot verification, attribution, and policy control documentation.',
      canonicalPath: '/docs/',
      jsonLd: [getOrganizationJsonLd()],
      body: `<section class="hero"><div class="container"><h1>AI Traffic Gravity Documentation</h1><p><a class="btn-primary" href="/docs/sdks/quickstart/">SDK Quickstart</a></p></div></section>`,
    }),
  );
  writePage(
    'docs/sdks/quickstart/index.html',
    renderLayout({
      title: 'MIT SDK Quickstart — AI Traffic Gravity',
      description: 'Install lightweight, fail-open Cloudflare, Next.js, and Node.js SDKs.',
      canonicalPath: '/docs/sdks/quickstart/',
      jsonLd: [getSoftwareApplicationJsonLd()],
      body: `<section class="hero"><div class="container"><h1>MIT SDK Quickstart</h1><p>Cloudflare Workers, Next.js, and Node.js SDKs under 150 lines with 500 ms abort timeouts.</p></div></section>`,
    }),
  );

  // 5. Public /live dogfooding transparency page (honest replay baseline)
  const lm = LIVE_REPLAY_METRICS;
  const lp = LIVE_REPLAY_PROOF;
  writePage(
    'live/index.html',
    renderLayout({
      title: 'Live Transparency Baseline — AI Traffic Gravity',
      description:
        'Cookieless AI crawler verification metrics, spoofed user-agent counts, Dark AI sample confidence, and zero-raw-IP proof.',
      canonicalPath: '/live/',
      jsonLd: [getOrganizationJsonLd()],
      body: `
        <section class="hero"><div class="container">
          <p class="meta-line"><span class="pill pill-warning">${escapeHtml(lp.modeLabel)}</span></p>
          <h1>Edge verification transparency, zero raw IPs.</h1>
          <p>Strictly validated against MetricsResponseSchema from the reproducible 500-event replay baseline.</p>
          <div class="actions">
            <a class="btn-primary" href="/docs/sdks/quickstart/">Install MIT SDK</a>
            <a class="btn-secondary" href="/bots/">Inspect ${bots.length} Crawler Feeds</a>
          </div>
        </div></section>
        <section class="section"><div class="container"><div class="kpi-grid">
          <article class="card"><p class="kpi-label">Verified Bot Hits</p><p class="kpi-val mono tabular-nums">${lp.verifiedBots}</p><p class="meta-line"><span class="pill pill-verified">${lm.verifiedPct.toFixed(1)}% verified</span></p></article>
          <article class="card"><p class="kpi-label">Spoofed UA Attempts</p><p class="kpi-val mono tabular-nums">${lm.spoofedHits}</p><p class="meta-line"><span class="pill pill-spoofer">Untrusted IP / ASN</span></p></article>
          <article class="card"><p class="kpi-label">Human AI Referrals</p><p class="kpi-val mono tabular-nums">${lm.humanAiReferrals}</p><p class="meta-line">Crawl-to-refer ${lm.crawlToReferRatio?.toFixed(1) ?? '—'}:1</p></article>
          <article class="card"><p class="kpi-label">Dark AI Candidates</p><p class="kpi-val mono tabular-nums">${lp.darkAiCandidates}</p><p class="meta-line">Sample confidence ${lp.darkAiSampleConfidence.toFixed(2)}</p></article>
        </div></div></section>
        <section class="section"><div class="container">
          <h2>Operator breakdown (${lp.acceptedEvents} replayed events)</h2>
          <p class="section-sub">Archived in ${lp.r2PutBatches} batched gzip JSONL writes with ${lp.rawIpLeaks} raw IP leaks.</p>
          <div class="table-wrap"><table>
            <thead><tr><th>Token</th><th>Operator</th><th>Verified</th><th>Spoofed</th><th>Human Referrals</th><th>Dark AI Est.</th><th>Avg Status</th></tr></thead>
            <tbody>${lm.byEngine.map((eng) => `<tr><td class="mono">${escapeHtml(eng.engine)}</td><td>${escapeHtml(eng.operator)}</td><td class="mono tabular-nums">${eng.verifiedCrawls}</td><td class="mono tabular-nums">${eng.spoofedAttempts}</td><td class="mono tabular-nums">${eng.humanReferrals}</td><td class="mono tabular-nums">${eng.darkAiEstimated}</td><td class="mono tabular-nums">${eng.avgStatus}</td></tr>`).join('')}</tbody>
          </table></div>
        </div></section>
      `,
    }),
  );

  // Verify every emitted HTML page
  const htmlFiles: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.html')) htmlFiles.push(full);
    }
  };
  walk(distDir);

  let jsonLdCount = 0;
  const seenTypes = new Set<string>();
  let checkedLinks = 0;

  const secretPatterns = [
    /atg_live_[a-zA-Z0-9_-]{8,}/,
    /NEON_DATABASE_URL/,
    /BETTER_AUTH_SECRET/,
    /UPSTASH_REDIS_REST_TOKEN/,
    /POLAR_WEBHOOK_SECRET/,
    /POLAR_ACCESS_TOKEN/,
    /GEMINI_API_KEY/,
  ];

  for (const file of htmlFiles) {
    const html = fs.readFileSync(file, 'utf8');
    const h1Count = (html.match(/<h1[\s>]/g) ?? []).length;
    assert.equal(h1Count, 1, `expected single <h1> in ${file}, found ${h1Count}`);

    for (const pat of secretPatterns) {
      assert.ok(!pat.test(html), `secret pattern ${pat} leaked into ${file}`);
    }

    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const rawJson = match[1] ?? '{}';
      assert.ok(!rawJson.includes('<'), `unescaped < in JSON-LD inside ${file}`);
      const parsed = JSON.parse(rawJson) as { '@type'?: string };
      assert.ok(parsed['@type'], `JSON-LD missing @type in ${file}`);
      seenTypes.add(parsed['@type']);
      jsonLdCount += 1;
    }

    for (const ext of html.matchAll(/href="([^"]+)"/g)) {
      const href = ext[1] ?? '';
      if (href.startsWith('/') || href.startsWith('#')) continue;
      assert.ok(href.startsWith('https://'), `unsafe external href "${href}" in ${file}`);
    }

    for (const img of html.matchAll(/<img\b[^>]*>/gi)) {
      const tag = img[0];
      assert.ok(/\balt="[^"]*"/i.test(tag), `img missing alt in ${file}`);
      assert.ok(/\bwidth="/i.test(tag) && /\bheight="/i.test(tag), `img missing width/height in ${file}`);
    }

    for (const link of html.matchAll(/href="(\/[^"#]*)/g)) {
      const target = link[1] ?? '/';
      const resolved = target.endsWith('/')
        ? path.join(distDir, target.slice(1), 'index.html')
        : path.join(distDir, target.slice(1));
      assert.ok(fs.existsSync(resolved), `broken internal link ${target} in ${file}`);
      checkedLinks += 1;
    }
  }

  for (const expectedType of ['Organization', 'SoftwareApplication', 'FAQPage']) {
    assert.ok(seenTypes.has(expectedType), `missing JSON-LD type ${expectedType}`);
  }
  assert.equal(bots.length, 15, `expected 15 programmatic bot pages, got ${bots.length}`);
  assert.ok(fs.existsSync(path.join(distDir, 'live', 'index.html')), 'missing live/index.html');
  assert.equal(htmlFiles.length, 20, `expected 20 static HTML pages, got ${htmlFiles.length}`);

  console.log(
    JSON.stringify(
      {
        status: 'PASS',
        totalHtmlPages: htmlFiles.length,
        botPagesGenerated: bots.length,
        jsonLdBlocksValidated: jsonLdCount,
        jsonLdTypes: Array.from(seenTypes).sort(),
        internalLinksVerified: checkedLinks,
      },
      null,
      2,
    ),
  );
}

main();
