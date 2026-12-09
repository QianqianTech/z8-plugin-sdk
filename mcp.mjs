import { open, realpath } from 'node:fs/promises';
import { basename, isAbsolute, relative, resolve, sep } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod/v4';

const maxBytes = 3 * 1024 * 1024;
const token = process.env.Z8_PLUGIN_TOKEN;
const workspace = process.env.Z8_PLUGIN_WORKSPACE;
if (!/^z8dev_[\w-]{43}$/.test(token ?? '') || !workspace || !isAbsolute(workspace)) {
  throw new Error('Set Z8_PLUGIN_TOKEN and an absolute Z8_PLUGIN_WORKSPACE.');
}
const root = await realpath(workspace);
const localOrigin = process.env.Z8_PLUGIN_DEV_ORIGIN;
if (localOrigin && !/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(localOrigin)) {
  throw new Error('Z8_PLUGIN_DEV_ORIGIN is restricted to a local test server.');
}
const endpoint = (localOrigin ?? 'https://www.z8.com.cn') + '/z8-api/plugins/developer/releases';

async function api(body) {
  const response = await fetch(endpoint, {
    method: body ? 'POST' : 'GET', body, redirect: 'error',
    headers: { Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(45_000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? 'Z8 rejected the request. HTTP ' + response.status);
  return { content: [{ type: 'text', text: JSON.stringify(data) }] };
}

async function archive(path) {
  if (isAbsolute(path) || !/\.zip$/i.test(path)) throw new Error('Choose a relative ZIP file in the configured workspace.');
  const file = await realpath(resolve(root, path));
  const within = relative(root, file);
  if (!within || within === '..' || within.startsWith('..' + sep) || isAbsolute(within)) {
    throw new Error('The ZIP file must be in the configured workspace.');
  }
  const handle = await open(file);
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size < 1 || stat.size > maxBytes) throw new Error('The ZIP must be a regular file of at most 3 MiB.');
    const buffer = Buffer.alloc(stat.size + 1);
    const { bytesRead } = await handle.read({ buffer });
    if (bytesRead !== stat.size) throw new Error('The ZIP changed while reading. Create a fresh ZIP and retry.');
    return new File([buffer.subarray(0, bytesRead)], basename(file), { type: 'application/zip' });
  } finally {
    await handle.close();
  }
}

const server = new McpServer({ name: 'z8-plugin-publisher', version: '0.1.0' });
server.registerTool('z8_plugin_list_releases', {
  description: 'List plugin versions and review status for the authenticated Z8 developer.',
  inputSchema: {},
  annotations: { readOnlyHint: true },
}, () => api());
server.registerTool('z8_plugin_submit_release', {
  description: 'Send a packaged desktop plugin and its CNY price to Z8 for review.',
  inputSchema: {
    zip: z.string().min(1).max(512),
    title: z.string().trim().min(1).max(80),
    summary: z.string().trim().min(1).max(320),
    compatibility: z.string().trim().min(1).max(160),
    channel: z.enum(['preview', 'stable']),
    price_fen: z.int().min(0).max(1_000_000),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
}, async ({ zip, ...fields }) => {
  const form = new FormData();
  form.set('archive', await archive(zip));
  for (const [key, value] of Object.entries(fields)) form.set(key, String(value));
  return api(form);
});
await server.connect(new StdioServerTransport());
