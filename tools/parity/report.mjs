import { SURFACES, failures, warnings } from './matrix.mjs';

const escapeHtml = text =>
  String(text).replace(
    /[&<>"]/g,
    char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char],
  );

const statusClass = status => status.replace(/[^a-z]/g, '-');

const badge = status => `<span class="s ${statusClass(status)}">${escapeHtml(status)}</span>`;

const stepCell = (row, surface) => {
  const { status, cause } = row.cells[surface];
  const why = cause ? `<small>${escapeHtml(cause)}</small>` : '';
  const shot =
    surface === 'web' && row.screenshot
      ? `<a href="${escapeHtml(row.screenshot)}"><img src="${escapeHtml(row.screenshot)}" alt="${escapeHtml(`${row.story} ${row.step}`)}"></a>`
      : '';
  return `<td>${badge(status)}${why}${shot}</td>`;
};

const header = first =>
  `<tr>${first.map(name => `<th>${escapeHtml(name)}</th>`).join('')}${SURFACES.map(surface => `<th>${surface}</th>`).join('')}</tr>`;

const list = items =>
  items
    .map(
      item =>
        `<li><b>${escapeHtml(`${item.story} / ${item.step} / ${item.surface}`)}</b>: ${escapeHtml(item.cause)}</li>`,
    )
    .join('') || '<li>none</li>';

export function renderReport({ meta, rows, summary }) {
  const verdictRows = Object.entries(summary.verdicts)
    .map(
      ([story, verdicts]) =>
        `<tr><td>${escapeHtml(story)}</td>${SURFACES.map(surface => `<td>${badge(verdicts[surface])}</td>`).join('')}</tr>`,
    )
    .join('');
  const stepRows = rows
    .map(
      row =>
        `<tr><td>${escapeHtml(row.story)}${row.tier ? ` <em>${escapeHtml(row.tier)}</em>` : ''}</td><td>${escapeHtml(row.step)}${row.mutates ? ' <em>mutates</em>' : ''}</td><td><code>${escapeHtml(row.verb ?? '')}</code></td>${SURFACES.map(surface => stepCell(row, surface)).join('')}</tr>`,
    )
    .join('');
  return `<!doctype html><meta charset="utf-8"><title>Story-surface check</title>
<style>body{font:14px system-ui;margin:24px;background:#111;color:#eee}table{border-collapse:collapse;margin-bottom:32px}th,td{border:1px solid #333;padding:6px 8px;vertical-align:top;text-align:left}td small{display:block;color:#9ab;max-width:260px}img{display:block;width:200px;margin-top:6px;border:1px solid #333;border-radius:4px}.s{font-weight:600}.pass{color:#4caf50}.fail{color:#ff5070}.warn,.skip,.partial{color:#e0b040}.n-a,.pending{color:#888}.handoff-web{color:#7ab0ff}em{color:#e0b040;font-size:12px}</style>
<h1>Story-surface check</h1>
<p>${escapeHtml(`${meta.base} · target ${meta.target} · ${meta.execute ? 'execute' : 'read-only'} · ${meta.startedAt}`)}</p>
<h2>Stories</h2><table>${header(['story'])}${verdictRows}</table>
<h2>Steps</h2><table>${header(['story', 'step', 'verb'])}${stepRows}</table>
<h2>Failures</h2><ul>${list(failures(rows))}</ul>
<h2>Warnings</h2><ul>${list(warnings(rows))}</ul>`;
}
