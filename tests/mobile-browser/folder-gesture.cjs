const { chromium } = require('playwright-core');
const { createServer } = require('node:http');
const { readFileSync } = require('node:fs');
const { resolve, extname } = require('node:path');
const assert = require('node:assert/strict');
const repo = resolve(__dirname, '../..');
const assets = {
  '/fixture': 'tests/mobile-browser/index.html',
  '/tests/mobile-browser/': 'tests/mobile-browser/index.html',
  '/tests/mobile-browser/index.html': 'tests/mobile-browser/index.html',
  '/tests/mobile-browser/fixture.js': 'tests/mobile-browser/fixture.js',
  '/styles.css': 'styles.css',
};
(async () => {
  const server = createServer((req, res) => {
    const file = assets[new URL(req.url, 'http://localhost').pathname];
    if (!file) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': ({ '.js':'text/javascript', '.css':'text/css', '.html':'text/html' })[extname(file)] });
    res.end(readFileSync(resolve(repo,file)));
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.DUO_BROWSER_BIN || '/Volumes/Extreme SSD/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
    const page = await browser.newPage({viewport:{width:1100,height:850}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    for (const query of ['platform=desktop', 'optimized=off', '']) {
      await page.goto('http://127.0.0.1:' + server.address().port + '/tests/mobile-browser/index.html?' + query);
      await page.locator('.oz-folder-block').filter({hasText:'QA Trailing Space'}).click();
      const row = page.locator('.oz-nav-file').filter({hasText:'Exact'});
      await row.waitFor();
      await page.evaluate(() => {
        window.folderCalls=[];
        window.fixture.app.plugins.getPlugin=id=>id==='fjg-note-navigator-toolbar'?{
          openFolderNavigatorForFile(path, callback){ window.folderCalls.push(path); window.pickSibling=callback; return true; }
        }:null;
      });
      await row.click({modifiers:['Shift']});
      assert.deepEqual(await page.evaluate(()=>window.folderCalls),['QA Trailing Space /Exact.pdf']);
      assert.deepEqual(await page.evaluate(()=>window.opened),[]);
      await page.evaluate(()=>window.pickSibling('QA Trailing Space /Sibling.txt'));
      assert.deepEqual(await page.evaluate(()=>window.opened),['QA Trailing Space /Sibling.txt']);
      await row.click();
      assert.deepEqual(await page.evaluate(()=>window.opened),['QA Trailing Space /Sibling.txt','QA Trailing Space /Exact.pdf']);
      await row.click({modifiers:['Shift','Alt']});
      assert.deepEqual(await page.evaluate(()=>window.folderCalls),['QA Trailing Space /Exact.pdf']);
      assert.equal((await page.evaluate(()=>window.opened)).at(-1),'QA Trailing Space /Exact.pdf');
      await page.evaluate(()=>{window.fixture.app.plugins.getPlugin=()=>null;window.opened=[]});
      await row.click({modifiers:['Shift']});
      assert.deepEqual(await page.evaluate(()=>window.opened),[]);
      assert.match((await page.evaluate(()=>window.notices)).at(-1),/Enable or update FJG Note Navigator Toolbar/);
    }
    await page.goto('http://127.0.0.1:' + server.address().port + '/tests/mobile-browser/index.html?platform=desktop');
    await page.evaluate(()=>{
      window.folderCalls=[];
      window.fixture.app.plugins.getPlugin=()=>({openFolderNavigatorForFile(path){window.folderCalls.push(path);return true;}});
    });
    await page.getByRole('button',{name:'Recent Notes',exact:true}).click();
    await page.locator('.fjg-focus-panel__row').filter({hasText:'Note 0000'}).click({modifiers:['Shift']});
    await page.getByRole('button',{name:'Bookmarks',exact:true}).last().click();
    await page.locator('.fjg-focus-panel__row').filter({hasText:'Note 0001'}).click({modifiers:['Shift']});
    assert.deepEqual(await page.evaluate(()=>window.folderCalls),['Projects/Note 0000.md','Projects/Note 0001.md']);
    assert.deepEqual(await page.evaluate(()=>window.opened),[]);
    assert.deepEqual(errors,[]);
    console.log('PASS: desktop and both mobile layouts, exact PDF folder, sibling pick, plain and modified clicks, missing Navigator, Recent and Bookmarks.');
  } finally {await browser?.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
