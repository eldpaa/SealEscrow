import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/captures');

const PUBLIC_USDC_TX = '0x7e30561b9a391bd4280cc7d7f8d83eacd6c30326c527dec34e9ebb00435bffac';
const SEALESCROW_TX = '0xd8b3b62871739d73648b6c205a49ae0b8d8fcdd42440f31733c772faf6d37df9';

const executablePath = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files\\BraveSoftware\\Brave-Browser\\Application\\brave.exe',
].find((p) => fs.existsSync(p));

async function isGated(page) {
  const txt = await page.evaluate(() => (document.body?.innerText || '').slice(0, 800).toLowerCase());
  const title = (await page.title()).toLowerCase();
  return (
    title.includes('just a moment') ||
    txt.includes('verify you are human') ||
    txt.includes('verifikasi keamanan') ||
    txt.includes('cloudflare') ||
    txt.includes('checking your browser')
  );
}

async function tryUrl(browser, label, url, outName) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  try {
    console.log(`[${label}] ${url}`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(5500);
    if (await isGated(page)) {
      console.log(`[${label}] GATED — skipping (never bypass).`);
      return false;
    }
    const bodyLen = await page.evaluate(() => (document.body?.innerText || '').trim().length);
    const has4000 = await page.evaluate(() => (document.body?.innerText || '').includes('4,000'));
    const hasHandle = await page.evaluate(() => (document.body?.innerText || '').toLowerCase().includes('0xd8b3') || (document.body?.innerText || '').toLowerCase().includes('confidential'));
    console.log(`[${label}] bodyLen=${bodyLen} has4000=${has4000} hasHandle=${hasHandle}`);
    if (bodyLen > 200) {
      await page.screenshot({ path: path.join(OUT_DIR, outName), fullPage: false });
      console.log(`[${label}] SAVED ${outName}`);
      return true;
    }
    return false;
  } catch (e) {
    console.log(`[${label}] ERR ${e.message}`);
    return false;
  } finally {
    await ctx.close();
  }
}

async function main() {
  const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
  try {
    // Open public explorers for Scene 1 (exact real 4,000 USDC transfer on Ethereum mainnet)
    await tryUrl(browser, 'blockscout-eth', `https://eth.blockscout.com/tx/${PUBLIC_USDC_TX}`, 'scene1-blockscout.png');
    await tryUrl(browser, 'routescan-eth', `https://etherscan.io` === '' ? '' : `https://routescan.io/tx/${PUBLIC_USDC_TX}`, 'scene1-routescan.png');

    // Open public explorers for Scene 3 (real SealEscrow TX on BSC Testnet 97)
    await tryUrl(browser, 'routescan-bsctest', `https://testnet.routescan.io/tx/${SEALESCROW_TX}`, 'scene3-routescan.png');
    await tryUrl(browser, 'bscscan-node', `https://testnet.bscscan.com/tx/${SEALESCROW_TX}`, 'scene3-bscscan-retry.png');
  } finally {
    await browser.close();
  }
}

main().catch(console.error);
