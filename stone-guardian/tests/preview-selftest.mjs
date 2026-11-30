// 立即接入30秒握手窗口；Windows官方--selftest-browser不可用时复用同一CLI产物与真实浏览器容器。
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
const scene = process.argv[2] || 'feed', visible = process.argv.includes('--visible');
const cli = join(process.env.LOCALAPPDATA, 'Programs', 'douyin-interact-bridge-cli', 'douyin-interact-bridge-cli.exe');
const gameRoot = fileURLToPath(new URL('../game/', import.meta.url));
const containerScript = fileURLToPath(new URL('./container.mjs', import.meta.url));
const preview = spawn(cli, ['preview', gameRoot, ...(visible ? [] : ['--no-open']), '--port', '0', '--scene', scene], { stdio: ['ignore', 'pipe', 'pipe'] });
const log = createWriteStream(join(tmpdir(), 'sg-art-preview-' + scene + '.log'));
let buf = '', attached = false;
function output(data) {
  const text = data.toString(); log.write(text); buf += text;
  if (!attached) {
    const match = buf.match(/模拟器：(http[^\s，（）]+)/);
    if (match) {
      attached = true;
      console.log('PREVIEW_URL', match[1]);
      const test = spawn(process.execPath, [containerScript, match[1], scene,
        ...(process.argv.includes('--full') ? ['--full'] : [])], { stdio: 'inherit' });
      test.on('exit', code => {
        console.log('SELFTEST_EXIT', code);
        if (!visible || code !== 0) preview.kill();
        if (code !== 0) process.exitCode = code || 1;
      });
    }
  }
  if (/预览自检通过|运行报告|首个可交互帧|模拟器 Feed 卡片展示/.test(text)) process.stdout.write(text);
}
preview.stdout.on('data', output); preview.stderr.on('data', output);
preview.on('exit', code => { log.end(); if (!attached) { console.error(buf); process.exitCode = code || 1; } });
