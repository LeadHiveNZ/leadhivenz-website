// node topdf.js <input.html> <output.pdf> "<client name>"
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [html, pdf, client = 'Client'] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + path.resolve(html));
  await p.pdf({ path: pdf, format: 'A4', landscape: true, printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: `<div style="font-size:7px;width:100%;text-align:center;color:#888">LeadHive · ${client} lead list · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`,
    margin: { top: '12mm', bottom: '14mm', left: '11mm', right: '11mm' } });
  await b.close();
})();
