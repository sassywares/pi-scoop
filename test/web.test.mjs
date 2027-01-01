import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import { syncBuiltinESMExports } from 'node:module';
import { afterEach, beforeEach, mock, test } from 'node:test';
import scoop from '../extensions/web-search.ts';

const tools = [];
scoop({ registerTool: tool => tools.push(tool) });
const search = params => tools.find(t => t.name === 'web_search').execute('test', params);
const page = (url, maxChars) => tools.find(t => t.name === 'web_fetch').execute('test', { url, maxChars });
const publicUrl = 'https://public.test/';
const publicAnswer = { address: '93.184.216.34', family: 4 };

// All tool requests, including DNS, must stay inside this test process.
const responses = [];
beforeEach(() => {
  delete process.env.EXA_API_KEY;
  responses.length = 0;
  mock.method(globalThis, 'fetch', async () => responses.shift() ?? assert.fail('Unexpected request'));
  mock.method(dns, 'lookup', async hostname => {
    assert.equal(hostname, 'public.test');
    return [publicAnswer];
  });
  syncBuiltinESMExports();
});

afterEach(() => {
  mock.restoreAll();
  syncBuiltinESMExports();
  delete process.env.EXA_API_KEY;
});

function respond(response) {
  responses.push(response);
}

test('registers each tool exactly once', () => {
  assert.deepEqual(tools.map(t => t.name).sort(), ['web_fetch', 'web_search']);
});

test('default search calls Exa MCP and parses streamed text', async () => {
  const text = 'Title: Scoop\nURL: https://example.org/\nText: Read   this';
  const payload = { result: { content: [{ type: 'text', text }] } };
  respond(new Response(`event: message\ndata: ${JSON.stringify(payload)}\n\n`));
  const { details } = await search({ query: '  scoop ' });
  const [url, request] = fetch.mock.calls[0].arguments;
  assert.equal(url, 'https://mcp.exa.ai/mcp?tools=web_search_exa');
  assert.equal(request.headers['x-api-key'], undefined);
  assert.deepEqual(JSON.parse(request.body).params, {
    name: 'web_search_exa', arguments: { query: 'scoop', numResults: 5 },
  });
  assert.equal(details.provider, 'exa-mcp');
  assert.deepEqual(details.results, [{ title: 'Scoop', url: 'https://example.org/', snippet: 'Read this' }]);
});

test('explicit key selects direct API and bounds snippets and result count', async () => {
  process.env.EXA_API_KEY = ' fixture ';
  respond(Response.json({ results: [
    { title: 'Missing URL' }, { url: publicUrl, text: 'x'.repeat(401) }, { url: 'https://another.test/' },
  ] }));
  const { details } = await search({ query: 'scoop', numResults: 1 });
  const [url, request] = fetch.mock.calls[0].arguments;
  assert.equal(url, 'https://api.exa.ai/search');
  assert.equal(request.headers['x-api-key'], 'fixture');
  assert.equal(JSON.parse(request.body).numResults, 1);
  assert.equal(details.provider, 'exa-api');
  assert.deepEqual(details.results, [{ title: publicUrl, url: publicUrl, snippet: 'x'.repeat(399) + '…' }]);
});

for (const [provider, key, empty] of [
  ['MCP', ' ', { result: { content: [{ type: 'text', text: 'No matches' }] } }],
  ['API', 'fixture', { results: [] }],
]) {
  test(`${provider}: empty results are not a provider failure`, async () => {
    process.env.EXA_API_KEY = key;
    respond(Response.json(empty));
    const result = await search({ query: 'nothing' });
    assert.equal(result.details.count, 0);
    assert.equal(result.content[0].text, 'No web search results found for: nothing');
  });

  test(`${provider}: rate limit and HTTP errors surface without fallback`, async () => {
    process.env.EXA_API_KEY = key;
    respond(new Response(null, { status: 429 }));
    respond(new Response('unavailable', { status: 503 }));
    await assert.rejects(search({ query: 'test' }), new RegExp(`Exa ${provider} rate limit`));
    await assert.rejects(search({ query: 'test' }), new RegExp(`Exa ${provider} error 503: unavailable`));
    assert.equal(fetch.mock.callCount(), 2);
  });
}

test('MCP rejects malformed replies, remote errors and missing content', async () => {
  respond(new Response('invalid'));
  respond(Response.json({ error: { message: 'offline' } }));
  respond(Response.json({ result: { content: [] } }));
  await assert.rejects(search({ query: 'test' }), /unreadable response/);
  await assert.rejects(search({ query: 'test' }), /Exa MCP error: offline/);
  await assert.rejects(search({ query: 'test' }), /returned no content/);
});

function redirect(location) {
  return new Response(null, { status: 302, headers: { location } });
}

test('fetch follows relative redirects and extracts readable HTML', async () => {
  respond(redirect('/article'));
  respond(new Response('<head><title>A &amp; B</title></head><script>hidden</script><p>Hello!</p>', {
    headers: { 'content-type': 'text/html' },
  }));
  const { content, details } = await page(publicUrl);
  assert.equal(details.finalUrl, publicUrl + 'article');
  assert.equal(details.title, 'A & B');
  assert.equal(details.truncated, false);
  assert.match(content[0].text, /\n\nHello!$/);
  assert.equal(dns.lookup.mock.callCount(), 2);
});

test('fetch stops after five redirects and rejects non-text pages', async () => {
  for (let i = 0; i < 6; i++) respond(redirect('/again'));
  await assert.rejects(page(publicUrl), /Too many redirects \(maximum 5\)/);
  assert.equal(fetch.mock.callCount(), 6);
  respond(new Response(null, { headers: { 'content-type': 'application/pdf' } }));
  await assert.rejects(page(publicUrl), /Unsupported content type/);
});

test('rejects both declared and streamed bodies above 2 MiB', async () => {
  const limit = 2 * 1024 * 1024;
  respond(new Response('small', { headers: { 'content-length': String(limit + 1) } }));
  respond(new Response(new Uint8Array(limit + 1)));
  await assert.rejects(page(publicUrl), /Response is too large.*2097152/);
  await assert.rejects(page(publicUrl), /Response is too large.*2097152/);
});

test('truncates text at the default or requested character limit', async () => {
  for (const requested of [undefined, 1000, 50000]) {
    const limit = requested ?? 12000;
    respond(new Response('a'.repeat(limit + 1)));
    const { content, details } = await page(publicUrl, requested);
    assert.equal(details.truncated, true);
    assert.equal(details.returnedChars, limit);
    assert.equal(details.totalChars, limit + 1);
    assert.ok(content[0].text.endsWith(`\n\n${'a'.repeat(limit)}\n\n[truncated: showing ${limit} of ${limit + 1} characters]`));
  }
});

const blocked = /local or private network addresses is blocked/;
for (const [url, reason = blocked] of [
  ['file:///example', /Unsupported URL protocol/],
  ['https://user:pass@public.test/', /embedded credentials/],
  ['http://localhost/'], ['http://printer.local/'], ['http://127.0.0.1/'],
  ['http://10.0.0.1/'], ['http://169.254.1.1/'], ['http://[::1]/'],
  ['http://[fd00::1]/'], ['http://[fe80::1]/'], ['http://[::ffff:127.0.0.1]/'],
  ['https://mixed.test/'],
]) {
  test(`refuses ${url} directly and as a redirect before requesting it`, async () => {
    dns.lookup.mock.mockImplementation(async host => host === 'mixed.test'
      ? [publicAnswer, { address: '192.168.1.1', family: 4 }] : [publicAnswer]);
    await assert.rejects(page(url), reason);
    assert.equal(fetch.mock.callCount(), 0);
    respond(redirect(url));
    await assert.rejects(page(publicUrl), reason);
    assert.equal(fetch.mock.callCount(), 1);
    assert.equal(fetch.mock.calls[0].arguments[1].redirect, 'manual');
  });
}
