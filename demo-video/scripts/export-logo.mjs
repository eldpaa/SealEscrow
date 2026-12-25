import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('out/logo');
const artDir = 'C:\\Users\\MMSI\\.gemini\\antigravity\\brain\\47903997-6031-42fd-8b6b-47163ee7ae5e\\scratch';
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(artDir, { recursive: true });

const sPath =
  'M19.2 34.5C15.2 32.8 11.4 30.2 10.1 25.8C9.2 22.8 10.1 20.6 12.2 20.4C13.5 20.3 14.5 21.1 15.6 21.8C18.2 22.9 21.2 21.8 21.9 19.3C22.6 16.9 20.8 15.1 17.5 14.3C14.1 13.5 12.3 11.8 12.8 9.2C13.3 6.7 15.7 5.3 18.2 5.9C19.8 6.3 20.9 7.3 21.3 8.8C21.8 10.4 23.2 10.5 24.4 9.1C25.9 7.2 26.8 3.6 27.1 -0.5';

const browser = await chromium.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});
const ctx = await browser.newContext({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();

const variants = [
  {
    name: 'sealescrow-logo-dark.png',
    omitBg: false,
    html: `<body style="margin:0;background:#0e0e11;display:flex;align-items:center;justify-content:center;width:1024px;height:1024px;"><svg width="1024" height="1024" viewBox="0 0 34 34" fill="none"><path d="${sPath}" stroke="#ffffff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/></svg></body>`,
  },
  {
    name: 'sealescrow-logo-light.png',
    omitBg: false,
    html: `<body style="margin:0;background:#ffffff;display:flex;align-items:center;justify-content:center;width:1024px;height:1024px;"><svg width="1024" height="1024" viewBox="0 0 34 34" fill="none"><path d="${sPath}" stroke="#0e0e11" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/></svg></body>`,
  },
  {
    name: 'sealescrow-logo-circle.png',
    omitBg: true,
    html: `<body style="margin:0;background:transparent;display:flex;align-items:center;justify-content:center;width:1024px;height:1024px;"><svg width="1024" height="1024" viewBox="0 0 34 34" fill="none"><clipPath id="c"><circle cx="17" cy="17" r="17"/></clipPath><g clip-path="url(#c)"><circle cx="17" cy="17" r="17" fill="#0e0e11"/><path d="${sPath}" stroke="#ffffff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/></g></svg></body>`,
  },
  {
    name: 'sealescrow-logo-preview.png',
    omitBg: false,
    html: `<body style="margin:0;background:#16161a;width:1024px;height:512px;display:flex;align-items:center;justify-content:center;gap:48px;font-family:Inter,system-ui,sans-serif;"><div style="display:flex;flex-direction:column;align-items:center;gap:14px;"><svg width="220" height="220" viewBox="0 0 34 34" fill="none"><clipPath id="c1"><circle cx="17" cy="17" r="17"/></clipPath><g clip-path="url(#c1)"><circle cx="17" cy="17" r="17" fill="#0e0e11"/><path d="${sPath}" stroke="#ffffff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/></g></svg><span style="color:#a1a1aa;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;">Dark Circle</span></div><div style="display:flex;flex-direction:column;align-items:center;gap:14px;"><svg width="220" height="220" viewBox="0 0 34 34" fill="none"><clipPath id="c2"><circle cx="17" cy="17" r="17"/></clipPath><g clip-path="url(#c2)"><circle cx="17" cy="17" r="17" fill="#ffffff"/><path d="${sPath}" stroke="#0e0e11" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/></g></svg><span style="color:#a1a1aa;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;">Light Circle</span></div><div style="display:flex;flex-direction:column;align-items:center;gap:14px;"><svg width="220" height="220" viewBox="0 0 34 34" fill="none"><rect width="34" height="34" rx="7" fill="#0e0e11"/><path d="${sPath}" stroke="#ffffff" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/></svg><span style="color:#a1a1aa;font-size:13px;letter-spacing:0.08em;text-transform:uppercase;">Square</span></div></body>`,
  },
];

for (const v of variants) {
  await page.setViewportSize(v.name.includes('preview') ? { width: 1024, height: 512 } : { width: 1024, height: 1024 });
  await page.setContent(v.html);
  await page.screenshot({ path: path.join(outDir, v.name), omitBackground: v.omitBg });
  fs.copyFileSync(path.join(outDir, v.name), path.join(artDir, v.name));
  console.log('SAVED', v.name);
}
await browser.close();
