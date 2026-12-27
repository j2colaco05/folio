let reader
async function readImage(file) {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const scale = Math.min(2.5, 2400 / bitmap.width, 12000 / bitmap.height)
  canvas.width = bitmap.width * scale
  canvas.height = bitmap.height * scale
  const ctx = canvas.getContext('2d')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = pixels.data
  let brightness = 0
  for (let i = 0; i < data.length; i += 400) brightness += data[i]
  const dark = brightness < 128 * Math.ceil(data.length / 400)
  for (let i = 0; i < data.length; i += 4) {
    const gray = (data[i] + data[i + 1] + data[i + 2]) / 3
    data[i] = data[i + 1] = data[i + 2] = dark ? 255 - gray : gray
  }
  ctx.putImageData(pixels, 0, 0)
  if (!reader)
    reader = Tesseract.createWorker('eng', 1, {
      cacheMethod: 'none',
      workerPath: '/worker.min.js',
      corePath: location.origin,
      langPath: location.origin,
    })
  const worker = await reader
  await worker.setParameters({ tessedit_pageseg_mode: '6' })
  const result = await worker.recognize(canvas)
  return result.data.text
}

function extract(text) {
  const holdings = []
  let pending = ''
  let skipped = 0
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const match = line.match(/(?:CA)?\$\s*([\d,]+\.\d{2})\b/)
    if (match) {
      const start = line.slice(0, match.index).trim() || pending
      if (
        /^(?:(?:account|portfolio|market)\s+)?(?:sub)?total(?:\s+(?:market\s+)?value)?[ :]*$/i.test(start)
      ) {
        pending = ''
        continue
      }
      const symbol = start.match(/^[^a-z0-9]*([a-z][a-z0-9.-]{0,11})(?=\s|$)/i)
      if (symbol) holdings.push([symbol[1].toUpperCase(), match[1].replaceAll(',', '')])
      else skipped++
    } else if (line.includes('$')) skipped++
    pending = line
  }
  return { holdings, skipped }
}
