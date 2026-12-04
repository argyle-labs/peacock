const escapeHtml = (text) =>
  text.replace(
    /[&<>"]/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char],
  )

const figure = (title, src) =>
  src
    ? `<figure><figcaption>${escapeHtml(title)}</figcaption><img src="${escapeHtml(src)}" alt="${escapeHtml(title)}"></figure>`
    : `<figure><figcaption>${escapeHtml(title)}</figcaption><p>missing</p></figure>`

const stepSection = (result) => {
  const captures = ['web-phone', 'ios', 'android']
    .filter((name) => result.images[name] !== undefined || result.required.includes(name))
    .map((name) => figure(name, result.images[name]))
  const diffs = result.regressions.map((regression) =>
    figure(
      `${regression.platform} vs baseline: ${(regression.ratio * 100).toFixed(2)}%${regression.failed ? ' FAIL' : ''}`,
      regression.diff,
    ),
  )
  const missing = result.missing.length
    ? `<p class="fail">missing: ${result.missing.join(', ')}</p>`
    : ''
  return `<section class="${result.failed ? 'fail' : 'pass'}"><h2>${escapeHtml(result.story)} / ${escapeHtml(result.step)}</h2><p>${escapeHtml(`${result.verdict}: ${result.detail}`)}</p>${missing}<div class="row">${captures.join('')}</div><details><summary>Against baseline</summary><div class="row">${diffs.join('')}</div></details></section>`
}

export function renderReport(results) {
  return `<!doctype html><meta charset="utf-8"><title>Journey comparison</title>
<style>body{font:16px system-ui;margin:24px;background:#111;color:#eee}.row{display:flex;gap:16px;align-items:flex-start;margin-bottom:16px}figure{flex:1;margin:0}img{width:100%;border-radius:8px;border:1px solid #333}figcaption{margin-bottom:8px;color:#9ab}h2{margin:32px 0 8px}summary{cursor:pointer;color:#9ab;margin-bottom:8px}.fail h2,p.fail{color:#ff5070}</style>
<h1>Journey comparison</h1>${results.map(stepSection).join('')}`
}
