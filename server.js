const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const files = new Map()
function serve(directory, pattern) {
  for (const name of fs.readdirSync(directory)) {
    if (pattern.test(name)) files.set('/' + name, path.resolve(directory, name))
  }
}
serve('public', /\.(html|css|js)$/)
serve('node_modules/tesseract.js/dist', /^(worker|tesseract)\.min\.js$/)
serve('node_modules/tesseract.js-core', /-lstm\.wasm(\.js)?$/)
serve('node_modules/@tesseract.js-data/eng/4.0.0', /traineddata.gz$/)
files.set('/', files.get('/index.html'))
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
}
http
  .createServer((request, response) => {
    const file = files.get(request.url.split('?')[0])
    if (!file || request.method !== 'GET') return response.writeHead(404).end()
    response.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream')
    response.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    response.setHeader('X-Frame-Options', 'DENY')
    fs.createReadStream(file).pipe(response)
  })
  .listen(4173, '127.0.0.1', () => console.log('http://127.0.0.1:4173'))
