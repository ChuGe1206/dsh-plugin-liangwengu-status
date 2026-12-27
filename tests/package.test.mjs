import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const readJson = (name) => JSON.parse(read(name));

test('manifest 声明了可发布 bundle、客户端入口和运行版本', () => {
  const manifest = readJson('package.json');

  assert.equal(manifest.name, 'dsh-plugin-liangwengu-status');
  assert.equal(manifest.version, '1.1.0');
  assert.ok(!manifest.private, 'publishable package must not be private');
  assert.deepEqual(manifest.publishConfig, { access: 'public' });
  assert.equal(manifest.type, 'module');
  assert.equal(manifest.engines.dsh, '^0.3.0-rc.5 || ^0.4.0-rc.1');
  assert.deepEqual(manifest.exports, {
    '.': './index.js',
    './client': './client.js',
    './locale/*.json': './locale/*.json',
    './icon': './icon.svg',
  });
  assert.deepEqual(manifest.dsh, {
    bundle: { patch: './cordis.patch.yml' },
    client: {
      platform: 'web',
      immediately: true,
      inject: ['@deepseek-ai/dsh-client-ui-conversation'],
    },
  });
  for (const expected of [
    'index.js',
    'client.js',
    'cordis.patch.yml',
    'locale/*.json',
    'docs/DETAIL.md',
    'icon.svg',
    'LICENSE',
  ]) {
    assert.ok(manifest.files.includes(expected), `files must include ${expected}`);
  }
});

test('bundle 所需的入口、Host 占位和 patch 都存在且可加载', async () => {
  for (const name of [
    'index.js',
    'client.js',
    'cordis.patch.yml',
    'locale/en.json',
    'locale/zh.json',
    'docs/DETAIL.md',
    'icon.svg',
  ]) {
    assert.ok(fs.existsSync(path.join(root, name)), `missing ${name}`);
  }

  const patch = read('cordis.patch.yml');
  assert.match(patch, /-\s*insert:/);
  assert.match(patch, /id:\s*liangwengu-status/);
  assert.match(patch, /name:\s*['"]dsh-plugin-liangwengu-status['"]/);

  const host = await import(`${pathToFileURL(path.join(root, 'index.js')).href}?t=${Date.now()}`);
  assert.equal(typeof host.apply, 'function');
});

test('中英文元数据齐全，并把详情指向已存在的文档', () => {
  for (const locale of ['zh', 'en']) {
    const { meta } = readJson(`locale/${locale}.json`);
    assert.equal(typeof meta.title, 'string');
    assert.equal(typeof meta.description, 'string');
    assert.ok(meta.title.length > 0);
    assert.ok(meta.description.length > 0);
    assert.equal(meta.detail, 'docs/DETAIL.md');
    assert.ok(fs.existsSync(path.join(root, meta.detail)));
  }

  const zh = readJson('locale/zh.json').meta;
  const en = readJson('locale/en.json').meta;
  assert.match(zh.title, /梁文峰.*梁文谷/);
  assert.match(zh.description, /头像/);
  assert.match(en.title, /Liang Wenfeng.*Liang Wengu/);
  assert.match(en.description, /avatar/i);
  assert.match(read('docs/DETAIL.md'), /北京时间/);
  assert.match(read('docs/DETAIL.md'), /09:00–12:00/);
  assert.match(read('docs/DETAIL.md'), /14:00–18:00/);
  assert.match(read('docs/DETAIL.md'), /2026/);
  assert.match(read('docs/DETAIL.md'), /2027/);
  assert.match(read('docs/DETAIL.md'), /gov\.cn/);
});

test('插件行图标是原创、自包含且尺寸受限的 SVG', () => {
  const iconPath = path.join(root, 'icon.svg');
  const icon = fs.readFileSync(iconPath, 'utf8');
  const bytes = fs.statSync(iconPath).size;

  assert.ok(bytes > 100, 'icon should contain artwork');
  assert.ok(bytes <= 256 * 1024, 'icon must fit the 256 KiB limit');
  assert.match(icon, /^<svg\b[^>]*\bwidth="36"[^>]*\bheight="36"[^>]*\bviewBox="0 0 36 36"/);
  assert.match(icon, /<\/svg>\s*$/);
  assert.match(icon, /lwg-icon/);
  for (const forbidden of [
    /<script\b/i,
    /<style\b/i,
    /<image\b/i,
    /<foreignObject\b/i,
    /<animate\w*\b/i,
    /\son\w+\s*=/i,
    /(?:href|src)\s*=\s*["'](?:https?:)?\/\//i,
  ]) {
    assert.doesNotMatch(icon, forbidden);
  }
});

test('Client 不发起网络请求、不读会话内容，也不直接写 DOM', () => {
  const source = read('client.js');

  for (const forbidden of [
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bWebSocket\b/,
    /\bEventSource\b/,
    /\bsendBeacon\b/,
    /\bdocument\.cookie\b/,
    /\blocalStorage\b/,
    /\bsession\.events\b/,
    /@deepseek-ai\//,
  ]) {
    assert.doesNotMatch(source, forbidden);
  }

  assert.match(source, /conversation\.session\.header\.utilities/);
  assert.match(source, /id:\s*'dsh-plugin-liangwengu-status'/);
  assert.match(source, /ctx\.slots\.register/);
  assert.match(source, /setInterval\(tick,\s*TICK_MS\)/);
  assert.match(source, /document\.addEventListener\('visibilitychange'/);
  assert.match(source, /window\.addEventListener\('focus', tick\)/);
});

test('许可证元数据与 MITNC-1.0 原文一致', () => {
  const manifest = readJson('package.json');
  const license = read('LICENSE');
  const readme = read('README.md');

  assert.equal(manifest.license, 'SEE LICENSE IN LICENSE');
  assert.ok(manifest.files.includes('LICENSE'));
  assert.match(
    license,
    /^MIT \+ NO CLAUDE License \(MITNC-1\.0\)\nSPDX-License-Identifier: LicenseRef-MITNC-1\.0\n\nCopyright \(c\) 2026 ChuGe1206\n/,
  );
  assert.match(license, /2\. NO CLAUDE EXCLUSION AND RESERVATION OF RIGHTS\./);
  assert.match(license, /3\. DISCLAIMER\./);
  assert.ok(fs.statSync(path.join(root, 'LICENSE')).size > 4000);
  assert.match(readme, /License: MITNC-1\.0/);
  assert.match(readme, /License-MITNC--1\.0-red\.svg/);
  assert.match(readme, /## License/);
});

test('README 提供打包安装命令，不再要求手工复制目录', () => {
  const readme = read('README.md');

  assert.match(
    readme,
    /dsh plugin --profile web add https:\/\/github\.com\/ChuGe1206\/dsh-plugin-liangwengu-status\/releases\/download\/v1\.1\.0\/dsh-plugin-liangwengu-status-1\.1\.0\.tgz/,
  );
  assert.doesNotMatch(readme, /将本目录放到本地/);
  assert.match(readme, /桌面应用独占管理/);
  assert.match(readme, /包名：`dsh-plugin-liangwengu-status`/);
});
