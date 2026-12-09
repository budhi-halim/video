#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-only
// Fetch the exact source archives shipped beside the browser application.
// Uses Node.js built-ins only; no package installation is needed to run it.

import { createHash, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--output-dir')) {
  throw new Error('Usage: node scripts/vendor-sources.mjs [--output-dir <directory>]');
}
const outputDirectory = args.length ? path.resolve(args[1]) : path.join(projectRoot, 'third_party');

const archives = [
  {
    filename: 'speak.js-source.tar.gz',
    url: 'https://codeload.github.com/kripken/speak.js/tar.gz/9c6f642f7d78bab51d16b2e8b79cdf205643ec35',
    bytes: 2324352,
    sha256: 'af30b74e164bdcaef792185ae1bfbe533c9c7a5226643cda5ed37cee7bd0eed5',
    commit: '9c6f642f7d78bab51d16b2e8b79cdf205643ec35',
  },
  {
    filename: 'mespeak-2.0.2.tgz',
    url: 'https://registry.npmjs.org/mespeak/-/mespeak-2.0.2.tgz',
    bytes: 1659986,
    sha256: 'e7bf9285dd555ba921e975e944f451a0c2cde82f6f8b6072d5a162b0daa93a53',
    integrity: 'sha512-vrSqilK/IXXpgPqyFQjuJLqwO6TYgVXd84hGj76F1jQ/DEBna4wjSntyTz/zlaH/6oJm8cRj50AkpKcLzQiuxQ==',
    commit: '5edce8f28455a74af54273fe60358c5098ed8f89',
  },
  {
    filename: 'mediabunny-1.66.5.tgz',
    url: 'https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.5.tgz',
    bytes: 2431599,
    sha256: '5ff58a9c422550422e75def409bf69e6f722eb49b4135b3d8a352d073547c198',
    integrity: 'sha512-g2H+TdA0cKszM4ZKae9JszxWKLUpmte1Je/F9TY5Et0uO9a6k82V7HGrI3X9RT6ILFOK3Vi2nB9SjifWn5yyPw==',
    commit: '52ca0157194bad6ae3f2a4238cf7cffaa7b8449a',
  },
  {
    filename: 'three-0.187.0.tgz',
    url: 'https://registry.npmjs.org/three/-/three-0.187.0.tgz',
    bytes: 4795351,
    sha256: 'ff540832ded0cfe919764d24a3d88f3e2a05f23303f876423e4f893841e90728',
    integrity: 'sha512-Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA==',
    commit: '7e89746a687bb88271253698fa108b1dd59825d0',
  },
];

function verify(bytes, archive) {
  if (bytes.length !== archive.bytes) {
    throw new Error(`${archive.filename}: expected ${archive.bytes} bytes, received ${bytes.length}.`);
  }
  const digest = createHash('sha256').update(bytes).digest();
  const expected = Buffer.from(archive.sha256, 'hex');
  if (!timingSafeEqual(digest, expected)) {
    throw new Error(`${archive.filename}: SHA-256 mismatch. Expected ${archive.sha256}; received ${digest.toString('hex')}.`);
  }
  if (archive.integrity) {
    const actual = `sha512-${createHash('sha512').update(bytes).digest('base64')}`;
    if (actual !== archive.integrity) throw new Error(`${archive.filename}: npm integrity mismatch.`);
  }
}

async function download(archive) {
  const response = await fetch(archive.url, {
    redirect: 'follow',
    headers: { 'User-Agent': 'SweetTimes-Source-Vendor/1.0' },
    signal: AbortSignal.timeout(45000),
  });
  if (!response.ok) throw new Error(`${archive.filename}: download failed (${response.status} ${response.statusText}).`);
  const bytes = Buffer.from(await response.arrayBuffer());
  verify(bytes, archive);
  return bytes;
}

await mkdir(outputDirectory, { recursive: true });
for (const archive of archives) {
  const destination = path.join(outputDirectory, archive.filename);
  let existing;
  try {
    existing = await readFile(destination);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (existing) {
    // An existing mismatched file is an error, not permission to replace it.
    verify(existing, archive);
    console.log(`Verified ${archive.filename} (${archive.bytes} bytes)`);
    continue;
  }
  const bytes = await download(archive);
  const temporary = `${destination}.part-${process.pid}`;
  try {
    await writeFile(temporary, bytes, { flag: 'wx' });
    await rename(temporary, destination);
  } finally {
    await unlink(temporary).catch((error) => {
      if (error.code !== 'ENOENT') throw error;
    });
  }
  console.log(`Downloaded and verified ${archive.filename} (${archive.bytes} bytes)`);
}
console.log(`Source archives are ready: ${outputDirectory}`);
