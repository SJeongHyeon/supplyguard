const fs=require('node:fs')
const read=name=>fs.readFileSync(name,'utf8').replaceAll('\r\n','\n')
const html=`<!DOCTYPE html><html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>SupplyGuard | 수액세트 부품 납기 관리</title>
<style>${read('src/style.css')}</style></head>
<body><div id="app"></div><dialog id="modal"></dialog><div role="status" id="toast" hidden></div>
<script>'use strict';
${['icons','engine','review','app'].map(n=>read('src/'+n+'.js')).join('\n;\n')}
</script><!-- Lucide license
${read('LICENSE-icons.txt')}
--></body></html>`
fs.mkdirSync('docs',{recursive:true})
fs.writeFileSync('docs/index.html',html)
