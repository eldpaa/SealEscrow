import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/captures');
fs.mkdirSync(OUT_DIR, { recursive: true });

const BROWSER_PATHS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
];
const executablePath = BROWSER_PATHS.find((p) => fs.existsSync(p));
if (!executablePath) {
  throw new Error('No local Chrome or Brave executable found.');
}

const PUBLIC_USDC_TX = '0x7e30561b9a391bd4280cc7d7f8d83eacd6c30326c527dec34e9ebb00435bffac';
const SEALESCROW_TX = '0xd8b3b62871739d73648b6c205a49ae0b8d8fcdd42440f31733c772faf6d37df9';
const SEALESCROW_URL = 'https://sealescrow.vercel.app';
const SHEET_URL = 'https://docs.google.com/spreadsheets/d/172Hxn6h7bkjab1kEh_K__wWyZdTm96CYcr_clFKgnrk/edit';

const META = {};

async function isChallengePage(page) {
  const title = (await page.title()).toLowerCase();
  const body = await page.evaluate(() => (document.body?.innerText || '').slice(0, 600).toLowerCase());
  return (
    title.includes('just a moment') ||
    title.includes('attention required') ||
    body.includes('verify you are human') ||
    body.includes('checking your browser') ||
    body.includes('cloudflare')
  );
}

async function capturePublicUsdc(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  // Try Etherscan first; do NOT bypass any challenge — simply record and try open alternative if gated
  const candidates = [
    { name: 'etherscan', url: `https://etherscan.io/tx/${PUBLIC_USDC_TX}` },
    { name: 'blockscout', url: `https://eth.blockscout.com/tx/${PUBLIC_USDC_TX}` },
  ];

  for (const c of candidates) {
    console.log(`[Scene 1] Opening ${c.name}: ${c.url}`);
    try {
      await page.goto(c.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(3500);
      if (await isChallengePage(page)) {
        console.log(`[Scene 1] ${c.name} returned anti-bot challenge; skipping (will not bypass).`);
        continue;
      }

      // Check if 4,000 USDC text is actually visible
      const box = await page.evaluate(() => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const txt = node.nodeValue || '';
          if (txt.includes('4,000') && txt.length < 60) {
            const el = node.parentElement?.closest('li, tr, div.d-flex, div[class*="row"]') || node.parentElement;
            if (el) {
              const r = el.getBoundingClientRect();
              if (r.width > 60 && r.height > 12 && r.top > 0 && r.top < 1200) {
                return { x: r.x, y: r.y, w: r.width, h: r.height, text: el.innerText.slice(0, 120), vw: window.innerWidth, vh: window.innerHeight };
              }
            }
          }
        }
        return null;
      });

      const outPath = path.join(OUT_DIR, 'scene1-public-usdc.png');
      await page.screenshot({ path: outPath, fullPage: false });
      META.scene1 = { source: c.name, url: c.url, tx: PUBLIC_USDC_TX, highlightBox: box };
      console.log(`[Scene 1] Captured ${c.name} -> ${outPath}`, JSON.stringify(box));
      await ctx.close();
      return;
    } catch (err) {
      console.log(`[Scene 1] ${c.name} error:`, err.message);
    }
  }
  META.scene1 = { source: 'none', error: 'All explorers unavailable or gated.' };
  await ctx.close();
}

async function captureSealEscrowTx(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  const candidates = [
    { name: 'bscscan-testnet', url: `https://testnet.bscscan.com/tx/${SEALESCROW_TX}` },
    { name: 'sourcify', url: 'https://sourcify.dev/server/repo-ui/97/0xB211039f1AEEBA5115934EfFab758CCD0773B9fc' },
  ];

  for (const c of candidates) {
    console.log(`[Scene 3 TX] Opening ${c.name}: ${c.url}`);
    try {
      await page.goto(c.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(3500);
      if (await isChallengePage(page)) {
        console.log(`[Scene 3 TX] ${c.name} returned anti-bot challenge; skipping.`);
        continue;
      }

      // Scroll slightly so Input Data / Transaction Action is framed cleanly
      const outTop = path.join(OUT_DIR, 'scene3-bscscan-top.png');
      await page.screenshot({ path: outTop, fullPage: false });

      // Try switching to Decode / finding encrypted handle or input data
      const dataBox = await page.evaluate(() => {
        const el = document.querySelector('#inputdata, textarea[readonly], pre');
        if (el) {
          el.scrollIntoView({ block: 'center' });
          const r = el.getBoundingClientRect();
          return { x: r.x, y: r.y, w: r.width, h: r.height };
        }
        return null;
      });
      await page.waitForTimeout(600);
      const outData = path.join(OUT_DIR, 'scene3-bscscan-data.png');
      await page.screenshot({ path: outData, fullPage: false });

      META.scene3Tx = { source: c.name, url: c.url, tx: SEALESCROW_TX, dataBox };
      console.log(`[Scene 3 TX] Captured ${c.name}`);
      await ctx.close();
      return;
    } catch (err) {
      console.log(`[Scene 3 TX] ${c.name} error:`, err.message);
    }
  }
  META.scene3Tx = { source: 'none', error: 'Explorer unavailable or gated.' };
  await ctx.close();
}

async function captureSealEscrowApp(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  console.log(`[Scene 3 App] Opening ${SEALESCROW_URL}`);
  await page.goto(SEALESCROW_URL, { waitUntil: 'networkidle', timeout: 35000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);

  // Ensure dark theme (matches sleek founder video visual system)
  await page.evaluate(() => {
    document.documentElement.classList.add('dark');
    try { localStorage.setItem('sealescrow-theme', 'dark'); } catch {}
  });
  await page.waitForTimeout(400);

  // 1) New Deal form filled cleanly (real deployed UI)
  await page.fill('#vendor-addr', '0x70997970C51812dc3A010C7d01b50e0d17dc79C8');
  await page.fill('#deal-amount', '4000');
  await page.fill('#invoice-ref', 'INV-2026-042');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT_DIR, 'scene3-app-newdeal.png'), fullPage: false });
  console.log('[Scene 3 App] Captured scene3-app-newdeal.png');

  // 2) Client -> ACL tab (real delegation + expiry + hold-to-revoke UI)
  await page.getByRole('tab', { name: 'ACL' }).click();
  await page.waitForTimeout(600);
  await page.fill('#auditor-addr', '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC');
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT_DIR, 'scene3-app-acl.png'), fullPage: false });
  console.log('[Scene 3 App] Captured scene3-app-acl.png');

  // 3) Vendor tab
  await page.getByRole('tab', { name: 'Vendor' }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(OUT_DIR, 'scene3-app-vendor.png'), fullPage: false });
  console.log('[Scene 3 App] Captured scene3-app-vendor.png');

  // 4) Auditor tab — REAL live lookup of Deal #1 on BSC Testnet!
  await page.getByRole('tab', { name: 'Auditor' }).click();
  await page.waitForTimeout(600);
  const lookupBtn = page.getByRole('button', { name: /Find Deals|Search|Look/i }).first();
  if (await lookupBtn.isVisible().catch(() => false)) {
    await lookupBtn.click();
    await page.waitForTimeout(3500);
  }
  await page.screenshot({ path: path.join(OUT_DIR, 'scene3-app-auditor.png'), fullPage: false });
  console.log('[Scene 3 App] Captured scene3-app-auditor.png');

  // 5) Expand On-Chain Proof panel (real BscScan tx links + Sourcify Verified)
  const proofBtn = page.getByRole('button', { name: /View On-Chain Proof/i });
  if (await proofBtn.isVisible().catch(() => false)) {
    await proofBtn.click();
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const btn = [...document.querySelectorAll('button')].find((b) => b.innerText.includes('Hide On-Chain Proof'));
      if (btn) btn.scrollIntoView({ block: 'start' });
    });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(OUT_DIR, 'scene3-app-proof.png'), fullPage: false });
    console.log('[Scene 3 App] Captured scene3-app-proof.png');
  }

  // Also grab Client tab in Light mode once just in case
  await page.close();
  await ctx.close();
}

async function captureGoogleSheet(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();

  console.log(`[Scene 4 Sheet] Opening ${SHEET_URL}`);
  await page.goto(SHEET_URL, { waitUntil: 'domcontentloaded', timeout: 35000 });
  await page.waitForTimeout(6000);
  // Capture main view first
  await page.screenshot({ path: path.join(OUT_DIR, 'scene4-sheet.png'), fullPage: false });

  // Also log sheet tab names so we can switch to Dashboard tab if needed
  const tabs = await page.evaluate(() => {
    return [...document.querySelectorAll('.docs-sheet-tab-name')].map((el) => el.textContent?.trim()).filter(Boolean);
  });
  console.log('[Scene 4 Sheet] Tabs found:', tabs);

  // If there is a Dashboard tab, click it and capture specifically
  const dashTab = page.locator('.docs-sheet-tab', { hasText: /dashboard|overview|summary/i }).first();
  if (await dashTab.isVisible().catch(() => false)) {
    await dashTab.click();
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(OUT_DIR, 'scene4-sheet-dashboard.png'), fullPage: false });
    console.log('[Scene 4 Sheet] Captured Dashboard tab!');
  }

  META.scene4Sheet = { url: SHEET_URL, tabs };
  await ctx.close();
}

async function main() {
  console.log('Using browser:', executablePath);
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--disable-blink-features=AutomationControlled', '--no-sandbox'],
  });
  try {
    await capturePublicUsdc(browser);
    await captureSealEscrowTx(browser);
    await captureSealEscrowApp(browser);
    await captureGoogleSheet(browser);
    fs.writeFileSync(path.join(OUT_DIR, 'metadata.json'), JSON.stringify(META, null, 2));
    console.log('ALL DONE. Metadata saved.');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
