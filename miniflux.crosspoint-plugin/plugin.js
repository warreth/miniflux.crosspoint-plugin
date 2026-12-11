// Miniflux settings card for the CrossPoint Web UI.
// The reader only browses and downloads; the companion bridge builds the EPUB.
CrossPoint.registerPlugin(async (container, api) => {
  const CONFIG_PATH = api.dir + '/config.json';

  if (!document.getElementById('mf-style')) {
    const style = document.createElement('style');
    style.id = 'mf-style';
    style.textContent = `
      .mf-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
      .mf-head h2 { margin: 0; }
      .mf-pill { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border: 1px solid transparent; border-radius: 999px; font-size: 0.78rem; font-weight: 600; white-space: nowrap; }
      .mf-pill::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor; flex: 0 0 auto; }
      .mf-pill[data-tone="neutral"] { color: var(--muted-color); background: color-mix(in srgb, var(--muted-color) 10%, transparent); border-color: color-mix(in srgb, var(--muted-color) 24%, transparent); }
      .mf-pill[data-tone="success"] { color: var(--success-color); background: color-mix(in srgb, var(--success-color) 10%, transparent); border-color: color-mix(in srgb, var(--success-color) 28%, transparent); }
      .mf-pill[data-tone="warning"] { color: var(--warning-text); background: color-mix(in srgb, var(--warning-color) 12%, transparent); border-color: color-mix(in srgb, var(--warning-color) 30%, transparent); }
      .mf-pill[data-tone="error"] { color: var(--danger-color); background: var(--danger-bg); border-color: var(--danger-border); }
      .mf-pill[data-tone="info"] { color: var(--info-color); background: color-mix(in srgb, var(--info-color) 10%, transparent); border-color: color-mix(in srgb, var(--info-color) 28%, transparent); }
      .mf-lead { margin: 6px 0 4px; color: var(--muted-color); max-width: 64ch; }
      .mf-optional { color: var(--muted-color); font-weight: 400; font-size: 0.85em; }
      #plugin-container .mf-url-row .setting-control { display: block; width: 100%; }
      #plugin-container .mf-url-row input[type="url"] { width: 100%; }
      .mf-token-wrap { display: flex; align-items: center; gap: 8px; }
      .mf-token-wrap input { flex: 1 1 auto; min-width: 0; }
      .mf-reveal { flex: 0 0 auto; min-height: 38px; padding: 0 10px; border: 1px solid var(--control-border); border-radius: 6px; background: transparent; color: var(--accent-color); font-size: 0.85rem; font-weight: 600; }
      .mf-reveal:hover { background: var(--border-color); }
      .mf-actions { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 2px; }
      .mf-result { min-height: 1.45em; margin: 12px 0 0; color: var(--label-color); overflow-wrap: anywhere; }
      .mf-result[data-tone="error"] { color: var(--danger-color); }
      .mf-result[data-tone="warning"] { color: var(--warning-text); }
      .mf-result[data-tone="success"] { color: var(--success-color); }
      .mf-hint { margin: 14px 0 0; color: var(--label-color); }
      .mf-hint a { color: var(--accent-color); font-weight: 600; }
      .mf-hint a[aria-disabled="true"] { color: inherit; font-weight: 400; text-decoration: none; pointer-events: none; }
      .mf-note { margin: 8px 0 0; color: var(--muted-color); font-size: 0.85rem; max-width: 70ch; }
      @media (max-width: 600px) {
        #plugin-container .mf-url-row input[type="url"] { padding-left: 8px; padding-right: 8px; }
        .mf-reveal { min-height: 44px; }
        .mf-actions .btn-small { flex: 1 1 150px; }
      }
    `;
    document.head.appendChild(style);
  }

  container.innerHTML = `
    <div class="mf-head">
      <h2>Miniflux</h2>
      <span class="mf-pill" id="mf-pill" data-tone="neutral" aria-hidden="true">Not configured</span>
    </div>
    <p class="mf-lead">Your Miniflux feeds, built into an EPUB digest by your bridge.</p>
    <div class="setting-row mf-url-row">
      <label class="setting-name" for="mf-url">Bridge URL</label>
      <span class="setting-control">
        <input id="mf-url" type="url" inputmode="url" autocomplete="url" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="http://192.168.1.50:8080">
      </span>
    </div>
    <div class="setting-row">
      <label class="setting-name" for="mf-token">Bridge token <span class="mf-optional">optional</span></label>
      <span class="setting-control mf-token-wrap">
        <input id="mf-token" type="password" autocomplete="off" spellcheck="false" placeholder="Empty on a trusted LAN">
        <button type="button" class="mf-reveal" id="mf-reveal" aria-controls="mf-token" aria-label="Show token" aria-pressed="false">Show</button>
      </span>
    </div>
    <div class="mf-actions">
      <button type="button" class="btn-small btn-add" id="mf-save">Save settings</button>
      <button type="button" class="btn-small" id="mf-test">Test connection</button>
    </div>
    <p class="mf-result" id="mf-result" role="status" aria-live="polite"></p>
    <p class="mf-hint">Manage feeds, Link Expansion, and EPUB options in your <a id="mf-bridge-link" target="_blank" rel="noopener noreferrer" aria-disabled="true">Bridge Web UI</a>.</p>
    <p class="mf-note">Settings are stored in plain text on the SD card. Set a token if the bridge can be reached by other people.</p>
  `;

  const $ = (id) => document.getElementById(id);
  const urlInput = $('mf-url');
  const tokenInput = $('mf-token');
  const revealButton = $('mf-reveal');
  const saveButton = $('mf-save');
  const testButton = $('mf-test');
  const pill = $('mf-pill');
  const result = $('mf-result');
  const bridgeLink = $('mf-bridge-link');

  let savedConfig = {};
  let busy = true;
  let loadFailed = false;
  let corruptConfig = false;

  function setStatus(tone, label, detail) {
    pill.dataset.tone = tone;
    pill.textContent = label;
    result.dataset.tone = tone;
    result.textContent = detail || '';
  }

  function base64Utf8(value) {
    const bytes = new TextEncoder().encode(value);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  }

  function normalizeUrl(raw) {
    const value = String(raw || '').trim();
    if (!value) throw new Error('Enter the bridge URL, for example http://192.168.1.50:8080');
    if (/\s/.test(value)) throw new Error('The bridge URL cannot contain spaces.');
    let parsed;
    try {
      parsed = new URL(value);
    } catch (error) {
      throw new Error('Use a full URL beginning with http:// or https://.');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new Error('Use a full URL beginning with http:// or https://.');
    }
    if (!parsed.hostname) throw new Error('The bridge URL needs a host name or IP address.');
    if (parsed.username || parsed.password) throw new Error('Put credentials in the Bridge token field, not in the URL.');
    if (parsed.search || parsed.hash) throw new Error('Remove the query string or # fragment from the bridge URL.');
    const path = parsed.pathname.replace(/\/+$/, '');
    return parsed.origin + path;
  }

  function currentSettings() {
    return {
      bridge_url: normalizeUrl(urlInput.value),
      bridge_token: tokenInput.value.trim()
    };
  }

  function updateBridgeLink() {
    let href = '';
    try {
      href = normalizeUrl(urlInput.value) + '/';
    } catch (error) {
      href = '';
    }
    if (href) {
      bridgeLink.href = href;
      bridgeLink.setAttribute('aria-disabled', 'false');
    } else {
      bridgeLink.removeAttribute('href');
      bridgeLink.setAttribute('aria-disabled', 'true');
    }
  }

  function connectLabel(health) {
    const version = typeof health.version === 'string' ? health.version.replace(/^v/i, '') : '';
    const unread = Number(health.unread_count);
    const parts = [];
    if (version) parts.push('Miniflux Bridge v' + version);
    if (Number.isFinite(unread)) {
      parts.push(unread + (unread === 1 ? ' unread article' : ' unread articles'));
    }
    return parts.join(' \u00b7 ') || 'The bridge is running.';
  }

  async function testConnection(settings) {
    const headers = { Accept: 'application/json' };
    if (settings.bridge_token) headers['X-Bridge-Token'] = settings.bridge_token;
    let response;
    try {
      response = await api.relay('GET', settings.bridge_url + '/api/health', headers, '');
    } catch (error) {
      const status = error && error.status;
      if (status === 502) {
        throw new Error('Could not reach the bridge. Check the URL and that the bridge is running.');
      }
      throw new Error('Could not reach the bridge: ' + ((error && error.message) || 'connection failed'));
    }
    if (response.status === 401 || response.status === 403) {
      setStatus('error', 'Token rejected', 'The bridge rejected the token (HTTP ' + response.status + '). Check the Bridge token and try again.');
      return;
    }
    if (response.status === 404) {
      setStatus('error', 'Wrong address', 'No /api/health at this URL. Check that it points at the Miniflux bridge, not the reader.');
      return;
    }
    if (response.status < 200 || response.status >= 300) {
      setStatus('error', 'Bridge error', 'The bridge answered HTTP ' + response.status + '. Check its log and try again.');
      return;
    }
    let health;
    try {
      health = JSON.parse(response.body);
    } catch (error) {
      setStatus('error', 'Unexpected reply', 'The bridge answered, but not with the health JSON this plugin expects. Update the bridge.');
      return;
    }
    if (!health || typeof health !== 'object' || health.status !== 'ok') {
      setStatus('error', 'Bridge not ready', 'The bridge is running but is not ready. Check its Miniflux connection and log.');
      return;
    }
    if (health.miniflux_connected === false) {
      const version = typeof health.version === 'string' ? health.version.replace(/^v/i, '') : '';
      const bridgeName = version ? 'Miniflux Bridge v' + version : 'The bridge';
      setStatus('warning', 'Miniflux offline', bridgeName + ' is running, but it cannot reach Miniflux. Check the bridge settings.');
      return;
    }
    setStatus('success', 'Connected', connectLabel(health) + '.');
  }

  function setBusy(value) {
    busy = value;
    saveButton.disabled = value || loadFailed;
    testButton.disabled = value;
    urlInput.disabled = value;
    tokenInput.disabled = value;
    revealButton.disabled = value;
  }

  revealButton.addEventListener('click', () => {
    const show = tokenInput.type === 'password';
    tokenInput.type = show ? 'text' : 'password';
    revealButton.textContent = show ? 'Hide' : 'Show';
    revealButton.setAttribute('aria-pressed', String(show));
    revealButton.setAttribute('aria-label', show ? 'Hide token' : 'Show token');
  });

  urlInput.addEventListener('input', updateBridgeLink);

  saveButton.addEventListener('click', async () => {
    if (busy || loadFailed) return;
    let settings;
    try {
      settings = currentSettings();
    } catch (error) {
      setStatus('error', 'Check the URL', error.message);
      urlInput.focus();
      return;
    }
    setBusy(true);
    saveButton.textContent = 'Saving\u2026';
    try {
      savedConfig = Object.assign({}, savedConfig, settings);
      await api.writeFile(CONFIG_PATH, base64Utf8(JSON.stringify(savedConfig)));
      urlInput.value = settings.bridge_url;
      updateBridgeLink();
      setStatus('success', 'Saved', 'Settings saved. Open Miniflux on the reader to browse.');
    } catch (error) {
      setStatus('error', 'Not saved', 'Could not write config.json: ' + ((error && error.message) || 'unknown error'));
    } finally {
      setBusy(false);
      saveButton.textContent = 'Save settings';
    }
  });

  testButton.addEventListener('click', async () => {
    if (busy) return;
    let settings;
    try {
      settings = currentSettings();
    } catch (error) {
      setStatus('error', 'Check the URL', error.message);
      urlInput.focus();
      return;
    }
    setBusy(true);
    testButton.textContent = 'Testing\u2026';
    setStatus('info', 'Checking\u2026', 'Contacting the bridge through the reader.');
    try {
      await testConnection(settings);
      // A successful test would otherwise hide why Save is disabled.
      if (loadFailed && result.dataset.tone === 'success') {
        setStatus('warning', 'Connected', 'The bridge is reachable, but the saved settings were not loaded. Reload the page before using Save so existing settings are not overwritten.');
      }
    } catch (error) {
      setStatus('error', 'Unreachable', (error && error.message) || 'Could not reach the bridge.');
    } finally {
      setBusy(false);
      testButton.textContent = 'Test connection';
    }
  });

  setBusy(true);
  setStatus('neutral', 'Loading\u2026', 'Reading saved settings.');

  try {
    const response = await fetch('/download?path=' + encodeURIComponent(CONFIG_PATH), { cache: 'no-store' });
    if (response.ok) {
      const text = await response.text();
      if (text.trim()) {
        try {
          const config = JSON.parse(text);
          if (config && typeof config === 'object' && !Array.isArray(config)) savedConfig = config;
          else corruptConfig = true;
        } catch (error) {
          corruptConfig = true;
        }
      }
    } else if (response.status !== 404) {
      loadFailed = true;
    }
  } catch (error) {
    loadFailed = true;
  }

  setBusy(false);

  if (typeof savedConfig.bridge_url === 'string' && savedConfig.bridge_url.trim()) {
    urlInput.value = savedConfig.bridge_url;
    tokenInput.value = typeof savedConfig.bridge_token === 'string' ? savedConfig.bridge_token : '';
    updateBridgeLink();
    setStatus('neutral', 'Not tested', 'Saved settings loaded. Test the connection to confirm.');
  } else if (loadFailed) {
    setStatus('warning', 'Not loaded', 'Could not read saved settings. Reload the page before saving so existing settings are not overwritten.');
  } else if (corruptConfig) {
    setStatus('warning', 'Not loaded', 'The saved settings could not be read: config.json is corrupt. Saving replaces them with the values entered here.');
  } else {
    setStatus('neutral', 'Not configured', 'Enter your bridge address to get started.');
  }
});
