// Captures du film : lance une démo fictive à part (film.db, port 3006, sans les vrais devis d'artisans),
// photographie chaque écran en ×2 et note la position des éléments à zoomer (public/captures/zones.json).
// node film/captures.mjs  (depuis la racine du projet)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import puppeteer from 'puppeteer-core';

const PORT = 3006, URL = `http://localhost:${PORT}`, OUT = 'film/public/captures';
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
fs.mkdirSync(OUT, { recursive: true });

const srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'demo.js'],
  { env: { ...process.env, DB_FILE: 'film.db', PORT: String(PORT), DEMO_FICTIF: '1', PUBLIC_URL: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, ko) => { srv.stdout.on('data', b => String(b).includes('Démo prête') && ok()); setTimeout(() => ko(new Error('démo muette')), 120000); });
// prénom du film (« Bonjour Julien ») : pas celui de la démo
new DatabaseSync('film.db').prepare("UPDATE users SET nom='Julien Morel' WHERE email='demo@kadra.fr'").run();

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--hide-scrollbars'] });
const page = await browser.newPage();
page.on('pageerror', e => console.log('Erreur JS :', e.message));
const Z = {};
const dodo = ms => new Promise(r => setTimeout(r, ms));
const taille = (w, h, s = 2) => page.setViewport({ width: w, height: h, deviceScaleFactor: s });
// position (en px CSS de la capture) d'un élément, iframe comprise
async function zone(sel, frameSel) {
  return page.evaluate((sel, frameSel) => {
    let doc = document, dx = 0, dy = 0;
    if (frameSel) { const f = document.querySelector(frameSel); const r = f.getBoundingClientRect(); dx = r.x; dy = r.y; doc = f.contentDocument; }
    const e = doc.querySelector(sel); if (!e) return null;
    const r = e.getBoundingClientRect(); return { x: Math.round(r.x + dx), y: Math.round(r.y + dy), w: Math.round(r.width), h: Math.round(r.height) };
  }, sel, frameSel);
}
async function photo(nom, zones = {}, full = false) {
  await dodo(1800); // animations d'arrivée finies
  await page.screenshot({ path: `${OUT}/${nom}.png`, fullPage: full });
  const vp = page.viewport();
  Z[nom] = { w: vp.width, h: full ? await page.evaluate(() => document.documentElement.scrollHeight) : vp.height, zones: {} };
  for (const [k, [sel, fr]] of Object.entries(zones)) Z[nom].zones[k] = await zone(sel, fr);
  console.log('ok', nom);
}
const aller = async h => { await page.evaluate(h => { location.hash = h; }, h); await page.waitForNetworkIdle({ idleTime: 500 }).catch(() => {}); };

await taille(1440, 900);
await page.goto(URL);
await page.evaluate(async () => {
  await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@kadra.fr', password: 'demo1234' }) });
  localStorage.kadra_ouvert = new Date().toISOString().slice(0, 10);
  localStorage.kadra_install_vu = '1';
});
await page.goto(URL + '/?film#/');
await page.waitForSelector('.cockpit');
const api = p => page.evaluate(p => fetch('/api/' + p).then(r => r.json()), p);

await photo('accueil', { ca: ['.kpi.ca-an'], retard: ['.kpi:nth-child(2)'], accord: ['.cockpit .box'], kfait: ['.kfait'] });

await aller('#/nouveau');
await page.waitForSelector('#txt');
await photo('dictee', { mic: ['#mic'], txt: ['#txt'], go: ['#go'] });

const docs = await api('documents?type=devis');
const dv = docs.find(d => /0010$/.test(d.numero)) || docs[0];
await aller('#/doc/' + dv.id);
await page.waitForSelector('#pv');
await dodo(1500);
await photo('devis', { feuille: ['#pv'], lignes: ['table.lignes', '#pv'], totaux: ['table.totaux', '#pv'], envoyer: ['#send'] });

await aller('#/factures');
await page.waitForSelector('table.docs');
await photo('factures', { argent: ['.argent'], liste: ['table.docs'] });

const ch = (await api('chantiers')).find(c => c.statut === 'en_cours');
if (ch) { await aller('#/chantier/' + ch.id); await page.waitForSelector('.avset'); await photo('chantier', { avancement: ['.avset'] }); }

await aller('#/mails');
await dodo(2500);
await photo('mails', {});

await aller('#/agenda');
await dodo(1500);
await photo('agenda', {});

// page envoyée au client : feuille entière (pour la faire défiler) puis téléphone, au moment de signer
await page.goto(`${URL}/p/${dv.token}`);
await page.waitForSelector('#f');
await page.evaluate(() => { for (const e of document.querySelectorAll('.pbar')) e.style.display = 'none'; });
await photo('feuille', { lignes: ['table.lignes'], totaux: ['table.totaux'], client: ['.client, .bloc-client, .dest'] }, true);
await taille(390, 792, 3);
await page.goto(`${URL}/p/${dv.token}`);
await page.waitForSelector('#f');
await page.evaluate(() => document.querySelector('#f').scrollIntoView({ block: 'center' }));
await page.type('#f input[name="nom"]', 'Karim Haddad');
await photo('signature', { canvas: ['#c'], case: ['#f input[type="checkbox"]'], bouton: ['#f button.go'] });

await taille(390, 792, 3);
await page.goto(URL + '/?film#/');
await page.waitForSelector('.cockpit');
await photo('accueil-tel', {});

fs.writeFileSync(`${OUT}/zones.json`, JSON.stringify(Z, null, 1));
await browser.close();
srv.kill();
console.log('Captures dans', OUT);
process.exit(0);
