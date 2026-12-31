// Check the APIs used by the desktop dependency overrides. No Electron
// download, running app, internet access or release credentials needed.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const desktop = createRequire(new URL('../electron/package.json', import.meta.url));
const builder = createRequire(desktop.resolve('app-builder-lib'));
const updater = createRequire(desktop.resolve('electron-updater'));
const universal = createRequire(builder.resolve('@electron/universal'));
const rebuild = createRequire(builder.resolve('@electron/rebuild'));

for (const load of [universal, builder]) {
    const { minimatch } = load('minimatch');
    assert(minimatch('dir/Info.plist', '*.plist', { matchBase: true }));
    assert(!minimatch('dir/app.js', '*.plist', { matchBase: true }));
}
for (const load of [builder, updater]) {
    assert(load('semver').gt('3.3.0', '3.3.0-rc.1'));
}
const { parseUpdateInfo, resolveFiles } = desktop('electron-updater/out/providers/Provider.js');
const base = new URL('https://example.invalid/releases/');
const info = parseUpdateInfo('version: 3.3.0\nfiles:\n  - url: Pandion.zip\n    sha512: placeholder\n',
    'latest-mac.yml', base);
assert.equal(info.version, '3.3.0');
assert.equal(resolveFiles(info, base)[0].url.href, new URL('Pandion.zip', base).href);

const root = await mkdtemp(join(tmpdir(), 'pandion-archive-'));
try {
    await mkdir(join(root, 'source'));
    await writeFile(join(root, 'source', 'sample.h'), 'sample header');
    await writeFile(join(root, 'source', 'other.txt'), 'other');
    const file = join(root, 'archive.tar.gz');
    await builder('tar').create({ cwd: root, file, portable: true, gzip: true }, ['source']);
    const target = join(root, 'file');
    await mkdir(target);
    await builder('tar').extract({ file, cwd: target, strip: 1 });
    assert.equal(await readFile(join(target, 'sample.h'), 'utf8'), 'sample header');

    // Exercise node-gyp's real streaming path, including its checksum check.
    // Serve only the synthetic archive on a disposable loopback port.
    const bytes = await readFile(file);
    const sha = createHash('sha256').update(bytes).digest('hex');
    const archive = 'node-' + process.version + '-headers.tar.gz';
    const server = createServer((req, res) => {
        if (req.url.endsWith('/' + archive)) res.end(bytes);
        else if (req.url.endsWith('/SHASUMS256.txt')) res.end(sha + '  ' + archive + '\n');
        else res.writeHead(404).end();
    });
    try {
        await new Promise((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', resolve);
        });
        const gyp = rebuild('node-gyp')();
        gyp.parseArgv([process.execPath, 'node-gyp', 'install',
            '--dist-url=http://127.0.0.1:' + server.address().port, '--noproxy=127.0.0.1']);
        gyp.devDir = join(root, 'headers');
        const command = gyp.todo.shift();
        assert.equal(command.name, 'install');
        await gyp.commands.install(command.args);
        const dest = join(gyp.devDir, process.versions.node);
        assert.equal(await readFile(join(dest, 'sample.h'), 'utf8'), 'sample header');
        await assert.rejects(readFile(join(dest, 'other.txt')), { code: 'ENOENT' });
    } finally {
        server.close();
    }
} finally {
    await rm(root, { recursive: true, force: true });
}
console.log('Desktop dependency API checks passed.');
