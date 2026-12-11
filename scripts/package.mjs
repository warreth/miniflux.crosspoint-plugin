#!/usr/bin/env node
// Build the clean release ZIP for the SD-plugin payload.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { validateRepository } from './validate-plugin.mjs';

const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const outDir = path.resolve(outIndex === -1 ? path.join('private', 'dist') : args[outIndex + 1] || 'dist');

try {
  const { id, payloadDir, manifest, files } = validateRepository(process.cwd());
  fs.mkdirSync(outDir, { recursive: true });

  const zipName = `${id}-${manifest.version}.crosspoint-plugin.zip`;
  const zipPath = path.join(outDir, zipName);
  fs.rmSync(zipPath, { force: true });

  const stage = fs.mkdtempSync(path.join(os.tmpdir(), `${id}-zip-`));
  try {
    const root = path.join(stage, `${id}.crosspoint-plugin`);
    for (const file of files) {
      const source = path.join(payloadDir, file);
      const destination = path.join(root, file);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(source, destination);
    }
    execFileSync('zip', ['-X', '-D', '-r', '-q', zipPath, `${id}.crosspoint-plugin`], { cwd: stage });
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }

  const digest = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
  fs.writeFileSync(path.join(outDir, 'SHA256SUMS'), `${digest}  ${zipName}\n`);
  console.log(zipPath);
  console.log(`sha256 ${digest}`);
} catch (error) {
  console.error(`Packaging failed: ${error.message}`);
  process.exit(1);
}
