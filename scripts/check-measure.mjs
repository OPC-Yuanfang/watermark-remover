// Post-launch advisory checks: keyword density on / and flow-block width clusters.
// Usage: BASE=http://localhost:4173 node scripts/check-measure.mjs / /pricing/ ...
import { chromium } from 'playwright';

const base = process.env.BASE || 'http://localhost:4173';
const routes = process.argv.slice(2).length ? process.argv.slice(2) : ['/'];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

for (const route of routes) {
  await page.goto(base + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);

  const kw = process.env.KW || 'watermark remover';
  const report = await page.evaluate((kw) => {
    const main = document.querySelector('main') || document.body;
    // Rendered body-copy words (p and li inside main, headings and controls not counted)
    const bodyText = Array.from(main.querySelectorAll('p, li'))
      .map((el) => el.textContent.trim())
      .join(' ');
    const words = bodyText.toLowerCase().match(/[a-z0-9']+/g) || [];
    const kwHits = (bodyText.toLowerCase().match(new RegExp(kw, 'g')) || []).length;
    const density = words.length ? ((kwHits * 2 * 100) / words.length).toFixed(2) : '0';

    // Flow blocks: h1-h6 and p in normal flow, skip ones inside a grid/flex row container
    const blocks = [];
    for (const el of main.querySelectorAll('h1,h2,h3,h4,h5,h6,p')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none') continue;
      const parentCs = getComputedStyle(el.parentElement);
      const isRow = ['grid', 'flex'].includes(parentCs.display) &&
        parentCs.flexDirection !== 'column';
      if (isRow) continue;
      // skip elements inside the tool/bench area (controls, dropzone labels)
      if (el.closest('[data-tool-root],[data-bench],form')) continue;
      const w = Math.round(el.getBoundingClientRect().width);
      if (w <= 0) continue;
      blocks.push({
        w,
        tag: el.tagName.toLowerCase(),
        cls: (el.className || '').toString().slice(0, 40),
        text: el.textContent.trim().slice(0, 50),
      });
    }
    const clusters = {};
    for (const b of blocks) {
      const key = b.w <= 300 ? b.w : Math.round(b.w / 20) * 20;
      (clusters[key] = clusters[key] || []).push(b);
    }
    return { words: words.length, kwHits, density, blocks, clusters };
  }, kw);

  console.log(`\n=== ${route} ===`);
  console.log(`body words: ${report.words}, "${kw}" hits: ${report.kwHits}, density: ${report.density}%`);
  const entries = Object.entries(report.clusters).sort((a, b) => b[1].length - a[1].length);
  for (const [w, list] of entries) {
    console.log(`  ~${w}px x${list.length}`);
    if (list.length <= 6 || w < 700) {
      for (const b of list.slice(0, 6)) console.log(`      ${b.w}px ${b.tag}.${b.cls} "${b.text}"`);
    }
  }
}

await browser.close();
