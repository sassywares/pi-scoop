import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const root = join(import.meta.dirname, '..');
const home = mkdtempSync(join(tmpdir(), 'scoop-'));
const env = {
  HOME: home,
  PATH: process.env.PATH,
  PI_CODING_AGENT_DIR: join(home, 'agent'),
  PI_OFFLINE: '1',
  npm_config_update_notifier: 'false',
};

function run(bin, args, cwd = home) {
  return execFileSync(bin, args, { cwd, env, encoding: 'utf8', timeout: 30_000 });
}

function pi(...args) {
  const cli = process.env.PI_CLI ? [process.execPath, process.env.PI_CLI] : ['pi'];
  return run(cli[0], [...cli.slice(1), ...args, '--no-approve']);
}

try {
  const supplied = process.argv[2];
  let archive = supplied;
  if (!supplied) {
    run('npm', ['pack', '--offline', '--ignore-scripts', '--pack-destination', home], root);
    const archives = readdirSync(home).filter(name => name.endsWith('.tgz'));
    assert.equal(archives.length, 1);
    archive = join(home, archives[0]);
  }
  const integrity = () => 'sha512-' + createHash('sha512').update(readFileSync(archive)).digest('base64');
  const before = integrity();
  if (supplied) assert.equal(before, process.env.SCOOP_INTEGRITY, 'wrong input archive');
  console.log('Before smoke:', before);
  const files = run('tar', ['-tzf', archive]).trim().split('\n').sort();
  assert.deepEqual(files, [
    'package/LICENSE',
    'package/README.md',
    'package/extensions/web-search.ts',
    'package/package.json',
  ]);
  run('tar', ['-xzf', archive]);
  const pkg = join(home, 'package');
  const manifest = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
  assert.equal(manifest.name, '@sassywares/pi-scoop');
  assert.deepEqual(manifest.pi.extensions, ['./extensions/web-search.ts']);
  pi('install', pkg);

  // Report the real session's tool registry without sending a model prompt.
  const probe = join(home, 'probe.mjs');
  writeFileSync(probe, `
    import { writeFileSync } from 'node:fs';
    export default function (pi) {
      pi.on('session_start', () => {
        const names = pi.getAllTools().map(tool => tool.name);
        writeFileSync('tools.json', JSON.stringify(names));
      });
    }
  `);
  pi('--mode', 'rpc', '--offline', '--no-session', '--no-mcp', '-e', probe);
  const tools = JSON.parse(readFileSync(join(home, 'tools.json'), 'utf8'));
  for (const name of ['web_search', 'web_fetch']) {
    assert.equal(tools.filter(tool => tool === name).length, 1, `Expected one ${name}`);
  }
  const after = integrity();
  assert.equal(after, before, 'archive changed during smoke');
  console.log('After smoke:', after);
  const verified = supplied || join(root, basename(archive));
  if (!supplied) copyFileSync(archive, verified);
  console.log(`${verified}: ${files.length} files, web_search × 1, web_fetch × 1`);
  console.log('SHA-256:', createHash('sha256').update(readFileSync(archive)).digest('hex'));
} finally {
  rmSync(home, { recursive: true, force: true });
}
