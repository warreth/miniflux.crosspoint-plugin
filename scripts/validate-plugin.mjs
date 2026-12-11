#!/usr/bin/env node
// Validate this repository's SD-plugin payload against the Plugin Hub contract.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const PAYLOAD_SUFFIX = '.crosspoint-plugin';
const MAX_MANIFEST_BYTES = 8 * 1024;
const MAX_DEVICE_BYTES = 8 * 1024;
const MAX_ON_DEVICE_README_BYTES = 16 * 1024;

function fail(message) {
  throw new Error(message);
}

function readJson(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (error) {
    fail(`cannot read ${path.relative(process.cwd(), file)}: ${error.message}`);
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    fail(`${path.relative(process.cwd(), file)} is not valid JSON: ${error.message}`);
  }
}

function isSafeRelativeFile(value) {
  if (typeof value !== 'string' || !value || value.startsWith('/') || value.includes('\\')) return false;
  if (value.includes('\0')) return false;
  return value.split('/').every((segment) => segment && segment !== '.' && segment !== '..' && !segment.startsWith('.'));
}

function collectFiles(dir, base = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) fail(`symlink not allowed in payload: ${path.relative(base, full)}`);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.')) fail(`hidden directory not allowed in payload: ${path.relative(base, full)}`);
      collectFiles(full, base, out);
    } else if (entry.isFile()) {
      if (entry.name.startsWith('.')) fail(`hidden file not allowed in payload: ${path.relative(base, full)}`);
      out.push(path.relative(base, full).split(path.sep).join('/'));
    } else {
      fail(`unsupported file type in payload: ${path.relative(base, full)}`);
    }
  }
  return out;
}

function requireString(object, key, where) {
  if (typeof object[key] !== 'string' || !object[key].trim()) fail(`${where}.${key} must be a non-empty string`);
  return object[key];
}

function validateDevice(device, manifest) {
  requireString(device, 'title', 'device.json');
  if (device.description !== undefined) requireString(device, 'description', 'device.json');
  if (device.version !== undefined && device.version !== manifest.version) {
    fail(`device.json version ${device.version} does not match manifest version ${manifest.version}`);
  }
  if (!device.browse && !device.events) fail('device.json must contain browse and/or events');

  if (device.config && device.config.file !== undefined) {
    if (!isSafeRelativeFile(device.config.file)) fail('device.json config.file must be a safe relative path');
  }
  if (device.token && device.token.file !== undefined) {
    if (!isSafeRelativeFile(device.token.file)) fail('device.json token.file must be a safe relative path');
  }

  if (device.browse) {
    const browse = device.browse;
    if (typeof browse.url !== 'string' || !browse.url) fail('device.json browse.url is required');
    if (browse.format !== undefined && !['json', 'xml'].includes(browse.format)) {
      fail('device.json browse.format must be json or xml');
    }
    if (browse.page_size !== undefined && (!Number.isInteger(browse.page_size) || browse.page_size < 1 || browse.page_size > 16)) {
      fail('device.json browse.page_size must be 1..16');
    }
    if (browse.lists_url && (!manifest.compatibility || !(manifest.compatibility.requires || []).includes('catalog.list_index_mapping'))) {
      fail('browse.lists_url needs compatibility.requires to include catalog.list_index_mapping');
    }
  }

  const templates = JSON.stringify(device);
  if (/\{id_enc\}|\{title_enc\}|\{author_enc\}|\{url_enc\}|\{list_id_enc\}/.test(templates) &&
      (!manifest.compatibility || !(manifest.compatibility.requires || []).includes('catalog.encoded_item_fields'))) {
    fail('encoded item templates need compatibility.requires to include catalog.encoded_item_fields');
  }
  if (device.download) {
    if (typeof device.download.url !== 'string' || !device.download.url) fail('device.json download.url is required');
    if (device.download.dest_dir !== undefined && typeof device.download.dest_dir !== 'string') {
      fail('device.json download.dest_dir must be a string');
    }
    if (device.download.filename !== undefined && typeof device.download.filename !== 'string') {
      fail('device.json download.filename must be a string');
    }
  }

  if (device.events) {
    for (const [name, handler] of Object.entries(device.events)) {
      if (!handler || typeof handler !== 'object') fail(`device.json events.${name} must be an object`);
      const actions = ['request', 'download'].filter((key) => handler[key]);
      if (actions.length !== 1) fail(`device.json events.${name} needs exactly one of request/download`);
      const action = handler[actions[0]];
      if (typeof action.url !== 'string' || !action.url) fail(`device.json events.${name}.${actions[0]}.url is required`);
      if (actions[0] === 'download' && (typeof action.dest !== 'string' || !action.dest.startsWith('/'))) {
        fail(`device.json events.${name}.download.dest must be an absolute SD path`);
      }
    }
  }
}

export function validateRepository(root = process.cwd()) {
  const directories = fs.readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.endsWith(PAYLOAD_SUFFIX));
  if (directories.length !== 1) {
    fail(`expected exactly one direct-child *${PAYLOAD_SUFFIX} directory, found ${directories.length}`);
  }
  const payloadName = directories[0].name;
  const payloadDir = path.join(root, payloadName);
  const id = payloadName.slice(0, -PAYLOAD_SUFFIX.length);
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) fail(`plugin id "${id}" must use lowercase letters, digits, and hyphens`);

  const manifestPath = path.join(payloadDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) fail('payload is missing manifest.json');
  const manifest = readJson(manifestPath);

  if (manifest.name !== id) fail(`manifest.name "${manifest.name}" must equal the payload folder stem "${id}"`);
  if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(manifest.version)) {
    fail('manifest.version must be plain MAJOR.MINOR.PATCH');
  }
  requireString(manifest, 'title', 'manifest.json');
  requireString(manifest, 'description', 'manifest.json');
  if (/\r?\n/.test(manifest.description)) fail('manifest.description must be one line');
  requireString(manifest, 'author', 'manifest.json');
  if (manifest.mount !== undefined && !['settings', 'files'].includes(manifest.mount)) {
    fail('manifest.mount must be settings or files');
  }

  if (!Array.isArray(manifest.files) || manifest.files.length === 0) fail('manifest.files must be a non-empty array');
  if (new Set(manifest.files).size !== manifest.files.length) fail('manifest.files contains duplicates');
  for (const file of manifest.files) {
    if (!isSafeRelativeFile(file)) fail(`unsafe manifest.files entry: ${JSON.stringify(file)}`);
    const full = path.join(payloadDir, file);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) fail(`manifest.files entry does not exist: ${file}`);
  }
  if (!manifest.files.includes('manifest.json')) fail('manifest.files must include manifest.json');
  if (!manifest.files.includes('device.json') && !manifest.files.includes('plugin.js')) {
    fail('manifest.files must include device.json or plugin.js');
  }

  const actual = collectFiles(payloadDir);
  const declared = new Set(manifest.files);
  const extra = actual.filter((file) => !declared.has(file));
  const missing = manifest.files.filter((file) => !actual.includes(file));
  if (extra.length) fail(`payload has files not declared in manifest.files: ${extra.join(', ')}`);
  if (missing.length) fail(`manifest.files lists missing files: ${missing.join(', ')}`);

  const manifestBytes = fs.statSync(manifestPath).size;
  if (manifestBytes > MAX_MANIFEST_BYTES) fail(`manifest.json is ${manifestBytes} bytes; firmware cap is ${MAX_MANIFEST_BYTES}`);

  const devicePath = path.join(payloadDir, 'device.json');
  if (fs.existsSync(devicePath)) {
    const deviceBytes = fs.statSync(devicePath).size;
    if (deviceBytes > MAX_DEVICE_BYTES) fail(`device.json is ${deviceBytes} bytes; firmware cap is ${MAX_DEVICE_BYTES}`);
    validateDevice(readJson(devicePath), manifest);
  }
  if (!fs.existsSync(path.join(payloadDir, 'plugin.js')) && !fs.existsSync(devicePath)) {
    fail('payload needs device.json or plugin.js');
  }

  const pluginPath = path.join(payloadDir, 'plugin.js');
  if (fs.existsSync(pluginPath)) {
    const source = fs.readFileSync(pluginPath, 'utf8');
    const check = spawnSync(process.execPath, ['--check', pluginPath], { encoding: 'utf8' });
    if (check.status !== 0) fail(`plugin.js has a syntax error:\n${check.stderr || check.stdout}`);
    if (!source.includes('CrossPoint.registerPlugin')) fail('plugin.js must call CrossPoint.registerPlugin');
    const registerAt = source.indexOf('CrossPoint.registerPlugin');
    const awaitAt = source.indexOf('await ');
    if (awaitAt !== -1 && awaitAt < registerAt) fail('plugin.js must call CrossPoint.registerPlugin before any await');
    if (/<script[^>]+src=["']https?:/i.test(source) || /<link[^>]+href=["']https?:/i.test(source) || /@import\s+url\(\s*["']?https?:/i.test(source)) {
      fail('plugin.js must not load external CDN assets');
    }
  }

  const readmePath = path.join(payloadDir, 'README.md');
  if (fs.existsSync(readmePath) && fs.statSync(readmePath).size > MAX_ON_DEVICE_README_BYTES) {
    fail(`payload README.md exceeds the ${MAX_ON_DEVICE_README_BYTES}-byte on-device limit`);
  }
  if (!fs.existsSync(path.join(payloadDir, 'DETAILS.md'))) {
    console.warn('warning: DETAILS.md is missing; Plugin Hub prefers it for the details page');
  }

  return { id, payloadDir, payloadName, manifest, files: manifest.files };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const result = validateRepository();
    console.log(`Validated ${result.payloadName} v${result.manifest.version}: ${result.files.length} runtime files, manifest ${fs.statSync(path.join(result.payloadDir, 'manifest.json')).size} B.`);
  } catch (error) {
    console.error(`Validation failed: ${error.message}`);
    process.exit(1);
  }
}
