/**
 * Drives the Playwright MCP server over stdio, the way a coding agent does.
 *
 * Starts the real @playwright/mcp server, opens the web form, reads it, types into it,
 * submits it, reads the confirmation, and writes the whole session (including the
 * Playwright code the server returns for each action) to docs/mcp-session.md.
 *
 * Run with: npm run mcp:explore
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const SERVER = 'node_modules/@playwright/mcp/cli.js';
const url = process.env.BASE_URL ?? 'https://www.selenium.dev/selenium/web/web-form.html';

const child = spawn(process.execPath, [SERVER, '--headless', '--isolated'], {
  stdio: ['pipe', 'pipe', 'inherit'],
});

let buffer = '';
let nextId = 1;
const pending = new Map();
const transcript = [];
const steps = [];
const snippets = [];

child.stdout.on('data', (chunk) => {
  buffer += chunk.toString();
  let index;
  while ((index = buffer.indexOf('\n')) !== -1) {
    const line = buffer.slice(0, index).trim();
    buffer = buffer.slice(index + 1);
    if (!line) continue;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      continue;
    }
    if (message.id !== undefined && pending.has(message.id)) {
      const { resolve, label } = pending.get(message.id);
      pending.delete(message.id);
      transcript.push({ direction: 'response', label, body: message });
      resolve(message);
    }
  }
});

function send(method, params = {}, label = method) {
  const id = nextId++;
  transcript.push({ direction: 'request', label, body: { jsonrpc: '2.0', id, method, params } });
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, label });
    setTimeout(() => reject(new Error(`timeout waiting for ${method}`)), 60_000);
  });
}

function notify(method, params = {}) {
  transcript.push({ direction: 'request', label: method, body: { jsonrpc: '2.0', method, params } });
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
}

const textOf = (response) =>
  (response?.result?.content ?? [])
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n');

const call = (name, args, label = name) => send('tools/call', { name, arguments: args }, label);

try {
  const init = await send(
    'initialize',
    { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'ziad-explorer', version: '1.0.0' } },
    'initialize',
  );
  steps.push(['initialize', `server ${init.result?.serverInfo?.name} ${init.result?.serverInfo?.version}`]);
  notify('notifications/initialized');

  const tools = await send('tools/list', {}, 'tools/list');
  const names = (tools.result?.tools ?? []).map((tool) => tool.name);
  steps.push(['tools/list', `${names.length} tools: ${names.join(', ')}`]);

  await call('browser_navigate', { url });
  steps.push(['browser_navigate', `opened ${url}`]);

  const firstSnapshot = textOf(await call('browser_snapshot', {}));
  steps.push([
    'browser_snapshot',
    `${firstSnapshot.split('\n').length} lines; has the form heading: ${firstSnapshot.includes('Web form')}`,
  ]);

  await call('browser_type', {
    element: 'the Text input on the form',
    target: 'input[name="my-text"]',
    text: 'explored with MCP',
    submit: false,
  });
  steps.push(['browser_type', 'typed "explored with MCP" into the Text input']);

  await call('browser_click', {
    element: 'the Submit button',
    target: 'button[type="submit"]',
  });
  steps.push(['browser_click', 'clicked Submit']);

  const afterSubmit = textOf(await call('browser_snapshot', {}, 'browser_snapshot after submit'));
  const confirmed = afterSubmit.includes('Form submitted');
  steps.push(['browser_snapshot after submit', `confirmation on screen: ${confirmed}`]);

  const screenshot = await call('browser_take_screenshot', {});
  const image = (screenshot.result?.content ?? []).find((part) => part.type === 'image');
  steps.push(['browser_take_screenshot', image ? `returned a ${image.mimeType} image` : 'no image']);

  for (const entry of transcript) {
    if (entry.direction !== 'response') continue;
    const match = JSON.stringify(entry.body).match(/```js(.*?)```/s);
    if (match) snippets.push(match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"').trim());
  }
  steps.push(['Playwright code returned by the server', `${snippets.length} snippets`]);
} catch (error) {
  steps.push(['ERROR', error.message]);
} finally {
  child.kill();
}

const lines = [
  '# MCP session transcript',
  '',
  `Captured by \`npm run mcp:explore\` on ${new Date().toISOString()}.`,
  'The script starts the real `@playwright/mcp` server over stdio, speaks JSON-RPC to it,',
  'and records what came back. Nothing here is hand-written.',
  '',
  '## What the session did',
  '',
  ...steps.map(([step, detail]) => `- **${step}**: ${detail}`),
  '',
  '## Playwright code the server returned for each action',
  '',
  'These are the snippets an agent copies into a spec after exploring with MCP.',
  '',
  '```js',
  ...snippets,
  '```',
  '',
  '## Raw JSON-RPC (truncated per message)',
  '',
  ...transcript.map(({ direction, label, body }) => {
    const json = JSON.stringify(body);
    return `- ${direction} **${label}**: \`${json.length > 700 ? `${json.slice(0, 700)}...` : json}\``;
  }),
  '',
];

mkdirSync('docs', { recursive: true });
writeFileSync('docs/mcp-session.md', lines.join('\n'));
console.log(steps.map(([step, detail]) => `${step}: ${detail.split('\n')[0].slice(0, 150)}`).join('\n'));
