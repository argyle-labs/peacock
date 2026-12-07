// A stand-in for `orca mcp-serve` in surfaces.test.mjs. It splits replies
// across writes and sends a notification in the same write as a reply, so the
// client's line framing is exercised. `--exit-on-start` exits before
// answering anything.
import { createInterface } from 'node:readline';

if (process.argv.includes('--exit-on-start')) process.exit(3);

const tools = ['system.list', 'tool.broken', 'tool.structured', 'tool.exit'];
const reply = (id, result) => JSON.stringify({ jsonrpc: '2.0', id, result });
const notice = JSON.stringify({ jsonrpc: '2.0', method: 'notifications/message', params: {} });

const results = {
  'system.list': () => ({
    content: [{ type: 'text', text: JSON.stringify({ members: [{ id: 'a' }] }) }],
  }),
  'tool.broken': () => ({ isError: true, content: [{ type: 'text', text: 'no such system' }] }),
  'tool.structured': () => ({ structuredContent: { total: 2 }, content: [] }),
};

createInterface({ input: process.stdin }).on('line', line => {
  const message = JSON.parse(line);
  if (message.method === 'initialize') {
    process.stdout.write(`${reply(message.id, { protocolVersion: '2024-11-05' })}\n`);
  } else if (message.method === 'tools/list') {
    process.stdout.write(`${reply(message.id, { tools: tools.map(name => ({ name })) })}\n`);
  } else if (message.method === 'tools/call') {
    if (message.params.name === 'tool.exit') process.exit(1);
    const text = reply(message.id, results[message.params.name]());
    const half = Math.floor(text.length / 2);
    process.stdout.write(`${notice}\n${text.slice(0, half)}`);
    setTimeout(() => process.stdout.write(`${text.slice(half)}\n`), 20);
  }
});
