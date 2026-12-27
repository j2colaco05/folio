const $ = (selector) => document.querySelector(selector)
const cards = [$('#left'), $('#right')]
// Fictional symbols and relative weights. Generate fresh demo values on each load.
function samplePortfolios() {
  const unit = 100 + Math.floor(Math.random() * 900)
  return [
    { DEMOA: 5 * unit, DEMOB: 3 * unit, DEMOC: unit, CAD: unit },
    { DEMOA: unit * 3, DEMOD: unit * 8, DEMOB: unit * 7, CAD: unit * 2 },
  ]
}
let template = 0
let active = 0
let mode = 'full'
let depositOnly = false
let revisions = [0, 0]
let customEdited = false
const money = (cents) => (cents / 100).toLocaleString('en-CA', { style: 'currency', currency: 'CAD' })
const sum = (values) => values.reduce((total, value) => total + value, 0)
const total = (portfolio) => sum(Object.values(portfolio))
function cents(value) {
  const cleaned = value.trim()
  if (!/^(?:\d{1,10}|\d{1,3}(?:,\d{3}){1,2})?(?:\.\d{1,2})?$/.test(cleaned))
    throw Error('Enter a CAD amount with up to two decimal places.')
  return Math.round(Number(cleaned.replaceAll(',', '')) * 100)
}
function message(value = '', error = false) {
  $('#status').textContent = value
  $('#status').classList.toggle('error', error)
}
function selectCard(index) {
  active = index
  cards.forEach((card, i) => card.classList.toggle('active', index === i))
}
function setTemplate(index) {
  if (template !== index) customEdited = false
  template = index
  cards.forEach((card, i) => {
    card.querySelector('input[type=radio]').checked = i === template
    card.querySelector('h2').textContent = i === template ? 'Template portfolio' : 'Your account'
  })
  refresh()
}
function row(card, symbol = '', value = '') {
  const tr = card.querySelector('tbody').insertRow()
  tr.innerHTML =
    '<td><input autocomplete="off" aria-label="Symbol" maxlength="12"></td><td><input autocomplete="off" aria-label="Market value CAD" inputmode="decimal"></td><td><button aria-label="Remove holding">×</button></td>'
  const [ticker, price] = tr.querySelectorAll('input')
  ticker.value = symbol
  price.value = value
  tr.querySelector('button').onclick = () => {
    tr.remove()
    refresh()
  }
  return ticker
}
function populate(index, entries, notice = '', append = false) {
  revisions[index]++
  delete cards[index].dataset.reading
  const card = cards[index]
  card.querySelector('tbody').replaceChildren()
  if (!append) card.querySelector('.expected').value = ''
  for (const [ticker, value] of entries) row(card, ticker, value)
  card.querySelector('.notice').textContent = notice
  card.querySelector('.file').value = ''
  refresh()
}
async function load(index, input, append = false) {
  const card = cards[index]
  const notice = card.querySelector('.notice')
  const token = ++revisions[index]
  card.dataset.reading = 'true'
  notice.textContent = 'Reading holdings…'
  $('#results').hidden = true
  try {
    const source = typeof input === 'string' ? input : await readImage(input)
    if (token !== revisions[index]) return
    const { holdings, skipped } = extract(source)
    if (!holdings.length)
      throw Error('No rows found. Expand holdings to show symbols and dollar values, or enter them manually.')
    const current = append
      ? Array.from(card.querySelectorAll('tbody tr'), (tr) =>
          Array.from(tr.querySelectorAll('input'), (el) => el.value),
        )
      : []
    populate(
      index,
      current.concat(holdings),
      (skipped ? skipped + ' unread amounts. ' : '') +
        'Check each symbol, value and total against the original.',
      append,
    )
    if (!depositOnly && !append && !cards[1 - index].querySelector('tbody tr')) selectCard(1 - index)
  } catch (e) {
    if (token === revisions[index]) notice.textContent = e.message
  } finally {
    if (token === revisions[index]) {
      card.querySelector('.file').value = ''
      delete card.dataset.reading
    }
  }
}
cards.forEach((card, index) => {
  card.innerHTML = `
    <div class="head"><h2></h2><label class="role"><input type="radio" name="template">Template</label></div>
    <button class="drop"><svg><use href="#upload"/></svg>Paste or upload screenshot<span>Drop an image here or press ⌘ V / Ctrl V</span></button>
    <input class="file" type="file" accept="image/*" hidden>
    <div class="loaded" hidden>
    <div class="breakdown" aria-live="polite"></div>
    <div class="verify"><label>Wealthsimple total (CAD)<input class="expected" autocomplete="off" inputmode="decimal" placeholder="Optional"></label>
    <span class="comparison" role="status"></span></div>
    <div class="scroll"><table><thead><tr><th>Symbol</th><th>Market value (CAD)</th><th></th></tr></thead><tbody></tbody></table></div></div>
    <small class="notice"></small>
    <div class="tools"><button class="add">+ Enter manually</button><button class="append" hidden>Append image</button><button class="replace" hidden>Replace</button><button class="clear" hidden>Clear</button></div>`
  const file = card.querySelector('.file')
  let append = false
  card.addEventListener('pointerdown', () => selectCard(index))
  card.addEventListener('focusin', () => selectCard(index))
  card.querySelector('[type=radio]').onchange = () => setTemplate(index)
  card.querySelector('.add').onclick = () => {
    const input = row(card)
    refresh()
    input.focus()
  }
  card.querySelector('.clear').onclick = () => populate(index, [])
  card.querySelector('.drop').onclick = card.querySelector('.replace').onclick = () => {
    append = false
    file.click()
  }
  card.querySelector('.append').onclick = () => {
    append = true
    file.click()
  }
  file.onchange = () => {
    if (file.files.length) load(index, file.files[0], append)
  }
  card.ondragover = (e) => {
    e.preventDefault()
    card.classList.add('drag')
  }
  card.ondragleave = () => card.classList.remove('drag')
  card.ondrop = (e) => {
    e.preventDefault()
    card.classList.remove('drag')
    selectCard(index)
    if (e.dataTransfer.files.length) load(index, e.dataTransfer.files[0])
  }
  card.querySelector('tbody').oninput = () => refresh()
  card.querySelector('.expected').oninput = () => showSummary(card)
})
document.onpaste = (e) => {
  const file = e.clipboardData.files[0]
  const text = e.clipboardData.getData('text')
  if (file || (text.includes('$') && text.includes('\n'))) {
    e.preventDefault()
    load(depositOnly ? template : active, file || text)
  }
}
function portfolio(card) {
  const values = {}
  for (const tr of card.querySelectorAll('tbody tr')) {
    const [ticker, amount] = tr.querySelectorAll('input')
    const symbol = ticker.value.trim().toUpperCase()
    if (!/^[A-Z][A-Z0-9.-]{0,11}$/.test(symbol)) throw Error('Check the ticker in each row.')
    if (Object.hasOwn(values, symbol))
      throw Error('Duplicate symbol ' + symbol + '. Combine its holdings or remove the duplicate.')
    if (!amount.value.trim()) throw Error('Enter a market value for ' + symbol + '.')
    values[symbol] = cents(amount.value)
  }
  return values
}

// Give leftover cents to the largest fractional remainders.
function allocate(amount, weights) {
  const denominator = BigInt(total(weights))
  const result = {}
  const remainders = []
  for (const [symbol, weight] of Object.entries(weights)) {
    const product = BigInt(amount) * BigInt(weight)
    result[symbol] = Number(product / denominator)
    remainders.push([symbol, product % denominator])
  }
  remainders.sort((a, b) => Number(b[1] - a[1]))
  for (const [symbol] of remainders.slice(0, amount - total(result))) result[symbol]++
  return result
}
function inputs() {
  const model = portfolio(cards[template])
  const account = depositOnly ? {} : portfolio(cards[1 - template])
  const deposit = cents($('#amount').value)
  if (!total(model)) throw Error('Add a template with a positive market value.')
  const symbols = [...new Set([...Object.keys(model), ...Object.keys(account), 'CAD'])]
  if (depositOnly) return { model, account, deposit, symbols }
  if (!Object.keys(account).length) throw Error('Add your account holdings or a CAD row for cash.')
  const targets = allocate(total(account) + deposit, model)
  const gaps = {}
  for (const s of symbols) gaps[s] = (targets[s] || 0) - (account[s] || 0)
  return { model, account, deposit, symbols, targets, gaps }
}
function showSummary(card) {
  const breakdown = card.querySelector('.breakdown')
  const comparison = card.querySelector('.comparison')
  const expected = card.querySelector('.expected').value.trim()
  breakdown.replaceChildren()
  comparison.textContent = ''
  comparison.classList.remove('error')
  if (!card.querySelector('tbody tr')) return
  try {
    const holdings = portfolio(card)
    const balance = total(holdings)
    const cash = holdings.CAD || 0
    const count = Object.keys(holdings).filter((symbol) => symbol !== 'CAD').length
    breakdown.innerHTML = `
      <div>Account total (CAD)<strong>${money(balance)}</strong></div>
      <div>Invested · ${count} ${count === 1 ? 'symbol' : 'symbols'}<strong>${money(balance - cash)}</strong></div>
      <div>${Object.hasOwn(holdings, 'CAD') ? 'Cash' : 'Cash (assumed)'}<strong>${money(cash)}</strong></div>`
    if (!expected) {
      comparison.textContent = 'Enter the original total to compare.'
      return
    }
    const difference = balance - cents(expected.replace(/^\$\s*/, ''))
    comparison.classList.toggle('error', difference !== 0)
    comparison.textContent =
      difference === 0
        ? '✓ Totals match'
        : money(Math.abs(difference)) + (difference > 0 ? ' above' : ' below') + ' Wealthsimple'
  } catch (error) {
    comparison.classList.add('error')
    comparison.textContent = error.message
  }
}

function chooseWorkflow(single) {
  if (single === depositOnly) return
  depositOnly = single
  customEdited = false
  selectCard(template)
  $('.workspace').classList.toggle('single', single)
  $('#compare').setAttribute('aria-pressed', !single)
  $('#depositOnly').setAttribute('aria-pressed', single)
  $('#introText').textContent = single
    ? 'Paste a template and enter your deposit to see how much to buy of each symbol.'
    : 'Match your account to a template with a list of buys and sells.'
  $('#amountLabel').textContent = single ? 'Deposit amount' : 'Add money'
  $('#calculateLabel').textContent = single ? 'Create buy checklist' : 'Calculate trades'
  $('#swapRoles').hidden = single
  $('.strategy').hidden = single
  $('.deposit small').hidden = single
  $('#cashOption').hidden = !single
  refresh()
}

function refresh() {
  $('#results').hidden = true
  message()
  for (const card of cards) {
    card.hidden = depositOnly && card !== cards[template]
    card.querySelector('.role').hidden = depositOnly
    const count = card.querySelectorAll('tbody tr').length
    card.querySelector('.loaded').hidden = !count
    card.querySelector('.drop').hidden = !!count
    for (const el of card.querySelectorAll('.append,.replace,.clear')) el.hidden = !count
    card.querySelector('.add').textContent = count ? '+ Add holding' : '+ Enter manually'
    showSummary(card)
  }
  document
    .querySelectorAll('[data-mode]')
    .forEach((el) => el.setAttribute('aria-pressed', el.dataset.mode === mode))
  $('#hint').textContent = {
    full: 'Buy and sell to match the template weights, including its cash allocation.',
    buy: 'Use only the new deposit. Split it in proportion to each shortfall, including cash.',
    custom: 'Enter how much of the deposit to spend on each symbol. Any remainder stays in cash.',
  }[mode]
  if (depositOnly) {
    $('#hint').textContent = $('#investAll').checked
      ? 'The full deposit is divided among securities. Edit a purchase to keep some cash.'
      : 'The template’s CAD share stays in cash. Edit any buy amount to adjust the split.'
  }
  $('#restoreWeights').hidden = true
  const split = $('#split')
  const saved = new Map()
  if (customEdited && mode === 'custom' && !depositOnly) {
    for (const input of split.querySelectorAll('input')) saved.set(input.dataset.symbol, input.value)
  }
  if (mode !== 'custom') customEdited = false
  split.replaceChildren()
  if (!depositOnly && mode !== 'custom') return
  if (depositOnly && !cards[template].querySelector('tbody tr')) return
  try {
    const { symbols, deposit, model } = inputs()
    const weights = { ...model }
    if (depositOnly) {
      if (!deposit) throw Error('Enter a positive deposit to preview purchases.')
      if ($('#investAll').checked) delete weights.CAD
      if (!total(weights)) throw Error('Add a security with a positive value to invest the full deposit.')
      $('#restoreWeights').hidden = false
    }
    const amounts = allocate(deposit, weights)
    split.innerHTML =
      '<table><thead><tr><th>Symbol</th><th>Buy (CAD)</th><th>Deposit %</th></tr></thead><tbody></tbody></table><div class="summary" role="status"></div>'
    for (const s of symbols.filter((s) => s !== 'CAD')) {
      const tr = split.querySelector('tbody').insertRow()
      tr.innerHTML = `<td>${s}</td><td><input autocomplete="off" inputmode="decimal" aria-label="Buy ${s}" data-symbol="${s}" value="${((amounts[s] || 0) / 100).toFixed(2)}"></td><td></td>`
    }
    if (saved.size) {
      for (const input of split.querySelectorAll('input'))
        input.value = saved.get(input.dataset.symbol) || '0.00'
    }
    split.oninput = () => {
      customEdited = !depositOnly
      updateSplit()
    }
    updateSplit()
  } catch (e) {
    split.textContent = e.message
  }
}
function customAmounts() {
  const amounts = {}
  for (const input of document.querySelectorAll('#split input'))
    amounts[input.dataset.symbol] = cents(input.value)
  return amounts
}
function updateSplit() {
  $('#results').hidden = true
  message()
  const label = $('#split .summary')
  try {
    const deposit = cents($('#amount').value)
    const amounts = customAmounts()
    const remainder = deposit - total(amounts)
    for (const input of document.querySelectorAll('#split input')) {
      input.closest('tr').cells[2].textContent = percent(amounts[input.dataset.symbol], deposit)
    }
    label.textContent =
      remainder < 0 ? 'Over deposit by ' + money(-remainder) : money(remainder) + ' of deposit kept in cash'
    label.classList.toggle('error', remainder < 0)
  } catch (e) {
    label.textContent = e.message
  }
}
function percent(value, base) {
  return base ? ((100 * value) / base).toFixed(3) + '%' : '—'
}
function calculate() {
  try {
    if (cards.some((card) => !card.hidden && card.dataset.reading))
      throw Error('Wait for the screenshot to finish reading.')
    const { model, account, symbols, deposit, gaps } = inputs()
    let changes = gaps
    if (depositOnly || mode !== 'full') {
      if (depositOnly && !$('#split tbody'))
        throw Error($('#split').textContent || 'Enter the template and deposit.')
      if (!deposit) throw Error('Enter money to add for this mode.')
      if (!depositOnly && mode === 'buy') {
        const shortfalls = {}
        for (const s of symbols) shortfalls[s] = Math.max(gaps[s], 0)
        changes = allocate(deposit, shortfalls)
      } else changes = customAmounts()
      delete changes.CAD
      if (total(changes) > deposit) throw Error('Reduce the custom buys to fit the deposit.')
      changes.CAD = deposit - total(changes)
    }
    const securities = symbols.filter((symbol) => symbol !== 'CAD')
    const sales = securities.filter((symbol) => changes[symbol] < 0)
    const purchases = securities.filter((symbol) => changes[symbol] > 0)
    const holds = depositOnly ? [] : securities.filter((symbol) => !changes[symbol])
    const buys = sum(purchases.map((symbol) => changes[symbol]))
    const sells = sum(sales.map((symbol) => -changes[symbol]))
    const opening = account.CAD || 0
    const available = opening + deposit + sells
    const cash = available - buys
    const end = total(account) + deposit
    const result = $('#results')
    const balances = depositOnly
      ? [
          ['Deposit', deposit],
          ['Purchases', buys],
          ['Cash to keep', cash],
        ]
      : [
          ['Starting cash', opening],
          ['Deposit', deposit],
          ['Sale proceeds', sells],
          ['Cash before buys', available],
          ['Purchases', buys],
          ['Ending cash', cash],
        ]
    result.innerHTML = `<div class="head"><h2>${depositOnly ? 'Deposit plan' : 'Trade plan'}</h2><button class="outline" id="export">Download CSV</button></div>
      <div class="summary">${balances.map(([name, value]) => `<div><small>${name}</small><b>${money(value)}</b></div>`).join('')}</div>
      <div class="progress" hidden aria-live="polite">
        <div>Cash left (CAD)<strong></strong></div>
        <div><span class="count"></span><progress aria-label="Plan progress"></progress></div>
        <span class="warning"></span>
      </div>
      <p>Check each completed step. Edit the amount below the checkmark to match the cash received or spent in Wealthsimple. Projections use planned amounts.</p>
      <div class="steps"></div>
      <div class="summary"><strong>${depositOnly ? 'Total allocated' : 'Projected account total'}</strong><b>${money(end)}</b></div>
      <details><summary>${depositOnly ? 'Deposit allocation and weights' : 'Projected holdings and weights'}</summary>
      <div class="scroll"><table><thead><tr><th>Symbol</th>${depositOnly ? '<th>Template %</th><th>Allocation</th><th>Deposit %</th>' : '<th>Current</th><th>Template %</th><th>After trades</th><th>After %</th>'}</tr></thead><tbody></tbody></table></div></details>
      <p>Estimates use the entered values before fees, currency conversion and price changes. Check tickers and order currencies before trading.</p>`
    const csv = [
      depositOnly
        ? 'Step,Action,Symbol,Amount CAD,Cash after CAD,Template %,Allocation CAD,Deposit %'
        : 'Step,Action,Symbol,Amount CAD,Cash after CAD,Current CAD,Template %,After CAD,After %',
    ]
    const steps = result.querySelector('.steps')
    let step = 0
    let balance = opening
    function heading(title, description) {
      step++
      const block = document.createElement('div')
      block.innerHTML = `<h3>Step ${step} · ${title}</h3><p>${description}</p>`
      steps.append(block)
      return block
    }
    if (deposit) {
      balance += deposit
      const funding = heading(
        'Add ' + money(deposit),
        'Confirm the deposit is available in your account. Cash after deposit is ' + money(balance) + '.',
      )
      funding.insertAdjacentHTML('beforeend', '<div class="confirmDeposit"></div>')
      const fundingRow = [step, 'Deposit', 'CAD', (deposit / 100).toFixed(2), (balance / 100).toFixed(2)]
      csv.push(fundingRow.concat(Array(depositOnly ? 3 : 4).fill('')).join(','))
    }
    function tradeGroup(list, action, amount, description) {
      if (!list.length) return
      const block = heading(action + ' · ' + money(amount), description)
      block.insertAdjacentHTML(
        'beforeend',
        `<div class="scroll"><table><thead><tr><th>Done · CAD</th><th>Symbol</th><th>Action</th><th>Planned CAD</th><th>Planned cash after</th>${depositOnly ? '' : '<th>Holding after</th>'}</tr></thead><tbody></tbody></table></div>`,
      )
      for (const symbol of list) {
        const change = changes[symbol]
        balance -= change
        const after = (account[symbol] || 0) + change
        const tr = block.querySelector('tbody').insertRow()
        tr.innerHTML = `<td class="order" data-symbol="${symbol}"></td><td><b>${symbol}</b></td><td><b class="${action.toLowerCase()}">${action}</b></td><td><b>${money(Math.abs(change))}</b></td><td>${money(balance)}</td>${depositOnly ? '' : `<td>${money(after)}</td>`}`
        exportRow(symbol, action, step, (balance / 100).toFixed(2))
      }
    }
    function exportRow(symbol, action, number, runningCash) {
      const current = account[symbol] || 0
      const change = changes[symbol] || 0
      const after = current + change
      const amount = symbol === 'CAD' ? 0 : Math.abs(change)
      csv.push(
        [
          number,
          action,
          symbol,
          (amount / 100).toFixed(2),
          runningCash,
          ...(depositOnly ? [] : [(current / 100).toFixed(2)]),
          percent(model[symbol] || 0, total(model)),
          (after / 100).toFixed(2),
          percent(after, end),
        ].join(','),
      )
    }
    tradeGroup(
      sales,
      'Sell',
      sells,
      'Complete these sales first. Estimated cash after sales is ' + money(available) + '.',
    )
    tradeGroup(
      purchases,
      'Buy',
      buys,
      'Confirm ' + money(buys) + ' is available for purchases. Leave ' + money(cash) + ' in cash.',
    )
    if (!sales.length && !purchases.length)
      steps.insertAdjacentHTML('beforeend', '<p>No trades required.</p>')
    if (holds.length)
      steps.insertAdjacentHTML('beforeend', '<p>Hold existing positions in ' + holds.join(', ') + '.</p>')
    for (const symbol of holds) exportRow(symbol, 'Hold', '', '')
    exportRow('CAD', 'Cash', '', (cash / 100).toFixed(2))
    for (const symbol of [...sales, ...purchases, ...holds, 'CAD']) {
      const current = account[symbol] || 0
      const after = current + (changes[symbol] || 0)
      const tr = result.querySelector('details tbody').insertRow()
      tr.innerHTML = `<td>${symbol}</td>${depositOnly ? '' : `<td>${money(current)}</td>`}<td>${percent(model[symbol] || 0, total(model))}</td><td>${money(after)}</td><td>${percent(after, end)}</td>`
    }
    trackProgress(result, opening, deposit, changes)
    $('#export').onclick = () => {
      const link = document.createElement('a')
      link.download = 'folio-trades.csv'
      link.href = URL.createObjectURL(new Blob([csv.join('\n')], { type: 'text/csv' }))
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    }
    message('Calculated from the values shown above.')
    result.hidden = false
    result.scrollIntoView({ behavior: 'smooth' })
  } catch (e) {
    message(e.message, true)
  }
}
$('#compare').onclick = () => chooseWorkflow(false)
$('#depositOnly').onclick = () => chooseWorkflow(true)
$('#investAll').onchange = refresh
$('#restoreWeights').onclick = refresh
$('#calculate').onclick = calculate
$('#amount').oninput = refresh
$('#swapRoles').onclick = () => setTemplate(1 - template)
$('#reset').onclick = () => {
  location.reload()
}
$('#example').onclick = () => {
  customEdited = false
  mode = 'full'
  $('#amount').value = ''
  const examples = samplePortfolios()
  if (depositOnly) {
    $('#amount').value = String(total(examples[1]))
    populate(0, Object.entries(examples[0]))
    populate(1, [])
    selectCard(0)
  } else examples.forEach((holdings, index) => populate(index, Object.entries(holdings)))
  setTemplate(0)
  message('Example loaded with fictional symbols and generated values.')
}
document.querySelectorAll('[data-mode]').forEach(
  (el) =>
    (el.onclick = () => {
      mode = el.dataset.mode
      refresh()
    }),
)
setTemplate(0)

function trackProgress(result, opening, deposit, changes) {
  const entries = []
  const panel = result.querySelector('.progress')
  function addEntry(container, delta, label) {
    const amount = Math.abs(delta)
    container.innerHTML = `<label class="check"><input type="checkbox" autocomplete="off" aria-label="Complete ${label}"><span>${money(amount)}</span></label>
      <input class="actual" autocomplete="off" aria-label="Actual CAD for ${label}" inputmode="decimal" value="${(amount / 100).toFixed(2)}" hidden>`
    const check = container.querySelector('input')
    const actual = container.querySelector('.actual')
    entries.push({ delta, check, actual, container })
    check.onchange = update
    actual.oninput = update
  }
  if (deposit) addEntry(result.querySelector('.confirmDeposit'), deposit, 'deposit')
  for (const cell of result.querySelectorAll('.order')) {
    const symbol = cell.dataset.symbol
    addEntry(cell, -changes[symbol], (changes[symbol] > 0 ? 'buy ' : 'sell ') + symbol)
  }
  if (!entries.length) return
  panel.hidden = false
  function update() {
    let cash = opening
    let completed = 0
    let valid = true
    for (const { delta, check, actual, container } of entries) {
      const done = check.checked
      container.closest('tr,div').classList.toggle('completed', done)
      actual.hidden = !done
      if (!done) continue
      completed++
      try {
        if (!actual.value.trim()) throw Error()
        cash += Math.sign(delta) * cents(actual.value)
        actual.removeAttribute('aria-invalid')
      } catch {
        valid = false
        actual.setAttribute('aria-invalid', 'true')
      }
    }
    panel.querySelector('strong').textContent = valid ? money(cash) : '—'
    panel.querySelector('progress').max = entries.length
    panel.querySelector('progress').value = completed
    panel.querySelector('.count').textContent = completed + ' of ' + entries.length + ' completed'
    panel.querySelector('.warning').textContent = !valid
      ? 'Check the completed amounts.'
      : cash < 0
        ? 'Checked purchases exceed available cash.'
        : ''
  }
  update()
}

// Clear data left by the previous tab-based storage implementation.
try {
  sessionStorage.removeItem('folio.currentPlan')
} catch {}
