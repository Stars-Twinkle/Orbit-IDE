'use strict';

/**
 * 编码体检：拦住"UTF-8 被当成 GBK 处理"这类事故。
 *
 * 背景：本仓库的 main 曾经把 src/renderer/main.js 存成了
 * UTF-8 -> CP936 -> UTF-8 有损往返的结果，汉字收尾引号被吃掉，
 * 整个渲染层语法错误、vite build 直接失败，而 git 历史里没有干净版本。
 *
 * 用法：
 *   node scripts/check-encoding.cjs
 * 退出码 0 = 干净，1 = 发现可疑内容（会打印 文件:行:列 与片段）。
 */

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'release',
  'vendor',
  '.tools',
  '.work',
  '.chrome-ui',
  'build',
]);
const TEXT_EXTS = new Set([
  '.js', '.cjs', '.mjs', '.css', '.html', '.md', '.json',
  '.bat', '.cmd', '.ps1', '.iss', '.nsi', '.c', '.cpp', '.h', '.hpp',
  '.cs', '.txt', '.yml', '.yaml',
]);
// 只在代码文件里启用"汉字紧跟半角问号"的启发式，避免误伤 Markdown 里的正常问句。
const CODE_EXTS = new Set([
  '.js', '.cjs', '.mjs', '.css', '.html', '.c', '.cpp', '.h', '.hpp', '.cs',
]);

const RULES = [
  {
    name: 'U+FFFD（替换字符，说明解码已失败）',
    test: (line) => /\uFFFD/.test(line),
    all: true,
  },
  {
    name: '私用区字符 U+E000–U+F8FF（GBK 往返的典型残留）',
    test: (line) => /[\uE000-\uF8FF]/.test(line),
    all: true,
  },
  {
    name: '已知乱码标记（GBK 错字模式）',
    test: (line) => /\u951f\u65a4\u62f7|\u9239\u20ac/.test(line),
    all: true,
  },
  {
    name: '汉字后紧跟半角 ?（极可能是被吃掉的收尾引号）',
    test: (line) => /[\u4e00-\u9fff]\?/.test(line),
    all: false,
  },
];

function decode(buffer) {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString('utf16le');
  }
  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return buffer.subarray(3).toString('utf8');
  }
  return buffer.toString('utf8');
}

function walk(dir, out) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith('.') && entry.name !== '.gitignore') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      walk(full, out);
    } else if (entry.isFile() && TEXT_EXTS.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
}

function main() {
  const files = [];
  walk(ROOT, files);

  const problems = [];
  for (const file of files) {
    const ext = path.extname(file).toLowerCase();
    const text = decode(fs.readFileSync(file));
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      for (const rule of RULES) {
        if (!rule.all && !CODE_EXTS.has(ext)) continue;
        if (rule.test(line)) {
          problems.push({
            file: path.relative(ROOT, file).replace(/\\/g, '/'),
            line: i + 1,
            rule: rule.name,
            snippet: line.trim().slice(0, 120),
          });
        }
      }
    }
  }

  if (!problems.length) {
    console.log(`编码体检通过：扫描 ${files.length} 个文本文件，未发现疑似乱码。`);
    return;
  }

  console.error(`编码体检失败：扫描 ${files.length} 个文本文件，发现 ${problems.length} 处可疑内容。`);
  console.error('提示：这类内容通常来自 UTF-8 被按 GBK 读写。修复时请以 dist/ 构建产物或备份为准。\n');
  for (const item of problems.slice(0, 40)) {
    console.error(`  ${item.file}:${item.line}  [${item.rule}]`);
    console.error(`    ${item.snippet}`);
  }
  if (problems.length > 40) console.error(`  … 其余 ${problems.length - 40} 处省略`);
  process.exitCode = 1;
}

main();
