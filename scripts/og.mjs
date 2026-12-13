// Renders 1200x630 share cards into og/ from the live title screens.
import { chromium } from 'playwright'; import { execSync } from 'node:child_process';
const URL = process.env.URL || 'http://localhost:8140'; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 720 } });
const ONLY = process.argv.slice(2);
for (const id of ['arcade', 'kibble-chomp', 'bark-invaders', 'pup-crossing', 'bone-breaker', 'street-sniffer', 'paw-fu-tower', 'bone-digger', 'pips-big-bark', 'shiba-scuffle', 'gust-glider', 'dash-line', 'stack-shift', 'hue-flood', 'beat-lanes', 'tile-fuse', 'sky-springs', 'rift-runner', 'coil', 'spark-factory', 'fud-swarm', 'zoomie-goals', 'roofline-ruff', 'yip-crown'].filter((id) => !ONLY.length || ONLY.includes(id))) {
  await p.goto(URL + (id === 'arcade' ? '/' : '/' + id)); await p.waitForTimeout(700);
  await p.evaluate(() => { for (const q of ['#howto', '#upright']) { const e = document.querySelector(q); if (e) e.hidden = true; } }); await p.waitForTimeout(200);
  await p.locator('#screen').screenshot({ path: `/tmp/og-${id}.png` });
  execSync(`python3 -c "from PIL import Image; im=Image.open('/tmp/og-${id}.png').convert('RGB'); w,h=im.size; im=im.resize((1200,675),Image.NEAREST); im.crop((0,22,1200,652)).save('og/${id}.png')"`);
}
await b.close(); console.log('og cards written');
