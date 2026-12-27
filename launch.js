const { spawn } = require('node:child_process')
const { setTimeout: delay } = require('node:timers/promises')
const { existsSync } = require('node:fs')
const path = require('node:path')

const url = 'http://127.0.0.1:4173/'

async function ready() {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1500), redirect: 'error' })
    if (!response.ok || !(await response.text()).includes('<title>Folio')) {
      throw Error('Another service is using port 4173. Close that service before opening Folio.')
    }
    return true
  } catch (error) {
    if (error.cause?.code === 'ECONNREFUSED') return false
    throw error
  }
}

async function launch() {
  if (await ready()) return
  if (!existsSync(path.join(__dirname, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js'))) {
    throw Error('Run npm ci in the Folio folder to install the dependencies.')
  }
  const server = spawn(process.execPath, ['server.js'], {
    cwd: __dirname,
    detached: true,
    stdio: 'ignore',
  })
  server.unref()
  for (let attempt = 0; attempt < 40; attempt++) {
    await delay(125)
    if (await ready()) return
  }
  throw Error('Folio could not start. Run npm start in the Folio folder for details.')
}

launch().then(() => console.log(url)).catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
