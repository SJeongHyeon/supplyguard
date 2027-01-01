const fs=require('node:fs')
const read=name=>fs.readFileSync(name,'utf8').replaceAll('\r\n','\n')
const {createHash}=require('node:crypto')
const hash=source=>"'sha256-"+createHash('sha256').update(source).digest('base64')+"'"
const style=read('src/style.css')
const script=`'use strict';
${['icons','engine','review','storage','app'].map(n=>read('src/'+n+'.js')).join('\n;\n')}
`
const html=`<!DOCTYPE html><html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${hash(script)}; style-src ${hash(style)}; object-src 'none'; frame-src 'none'; connect-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<title>SupplyGuard | 수액세트 부품 납기 관리</title>
<style>${style}</style></head>
<body><div id="app"></div><dialog id="modal"></dialog><div role="status" id="toast" hidden></div>
<script>${script}</script><!-- Lucide license
${read('LICENSE-icons.txt')}
--></body></html>`
fs.mkdirSync('docs',{recursive:true})
fs.writeFileSync('docs/index.html',html)
