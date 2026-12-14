import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from '../../../src/mcp/server.js';
import { httpWorld } from './helpers.js';

test('una consulta demasiado grande es 400 en HTTP y un error de herramienta en MCP', async (t) => {
  const w = await httpWorld(t);
  const mcp = createServer(w.store, {}, null, { env: w.env, cwd: () => w.repo });
  const cases = [
    ['a'.repeat(65_536), '', 200],
    ['a'.repeat(65_537), 'got 65537 bytes', 400],
    ['é'.repeat(32_769), 'got 65538 bytes', 400],
    ['x '.repeat(768), '', 200],
    ['x '.repeat(769), 'got 769 terms', 400],
  ];
  for (const [query, message, status] of cases) {
    for (const format of ['', '&response_format=compact']) {
      const res = await w.call('GET', `/search?all_projects=true&q=${encodeURIComponent(query)}${format}`);
      assert.equal(res.status, status, `${message || 'ok'} ${format}`);
      if (message) assert.match(res.json.error, new RegExp(`${message}.*shorten the query and retry`));
    }
    const prompts = await w.call('GET', `/prompts/search?q=${encodeURIComponent(query)}`);
    assert.equal(prompts.status, status, `prompts ${message || 'ok'}`);
    const rpc = await mcp.handle({
      jsonrpc: '2.0', id: 1, method: 'tools/call',
      params: { name: 'mem_search', arguments: { query, all_projects: true, response_format: 'compact' } },
    });
    assert.equal(rpc.error, undefined);
    assert.equal(rpc.result.isError === true, status === 400, `mcp ${message || 'ok'}`);
    if (message) assert.match(rpc.result.content[0].text, new RegExp(`${message}.*shorten the query and retry`));
  }
});
