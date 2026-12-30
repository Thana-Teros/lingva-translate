const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');

const appDirectory = path.resolve(__dirname, '..');
const settingsDirectory = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'lingva-llm-test-'));
const administrator = 'isolated-admin-token-for-http-test';
const providers = ['ollama', 'lmstudio', 'custom'];
const calls = [];

const server = http.createServer(async (req, res) => {
    const [provider, ...suffix] = req.url.split('/').filter(Boolean);
    const endpoint = '/' + suffix.join('/');
    const reply = (code, value) => {
        res.writeHead(code, { 'content-type': 'application/json' });
        res.end(JSON.stringify(value));
    };
    if (provider === 'libre' && endpoint === '/languages') {
        return reply(200, [{ code: 'en', name: 'English' }, { code: 'fr', name: 'French' }]);
    }
    if (!providers.includes(provider)) return reply(404, { error: 'unknown provider' });
    if (req.headers.authorization !== `Bearer mock-${provider}`) return reply(401, { error: 'wrong mock credential' });
    if (req.method === 'GET' && endpoint === (provider === 'ollama' ? '/api/tags' : '/v1/models')) {
        calls.push({ provider, endpoint, method: 'GET' });
        return reply(200, provider === 'ollama' ? { models: [{ name: 'simulated-ollama' }] } : { data: [{ id: `simulated-${provider}` }] });
    }
    if (req.method !== 'POST' || endpoint !== (provider === 'ollama' ? '/api/generate' : '/v1/chat/completions')) return reply(404, {});
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString());
    const prompt = provider === 'ollama' ? body.prompt : body.messages?.find(m => m.role === 'user')?.content;
    const system = provider === 'ollama' ? body.system : body.messages?.find(m => m.role === 'system')?.content;
    if (body.model !== `simulated-${provider}` || typeof prompt !== 'string') return reply(400, { error: 'invalid payload' });
    calls.push({ provider, endpoint, prompt, system, method: 'POST' });
    if (prompt === 'Truncated response') {
        return reply(200, provider === 'ollama' ? { done: true, done_reason: 'length', response: 'Partial' } :
            { choices: [{ finish_reason: 'length', message: { content: 'Partial' } }] });
    }
    const response = prompt === 'Reformulate this sentence.' ? 'Reformulation simulée.' : 'Bonjour, réponse simulée.';
    return reply(200, provider === 'ollama' ? { done: true, done_reason: 'stop', response } :
        { choices: [{ finish_reason: 'stop', message: { content: response } }] });
});

function listen(httpServer) {
    return new Promise(resolve => httpServer.listen(0, '127.0.0.1', () => resolve(httpServer.address().port)));
}

async function main() {
    const mockPort = await listen(server);
    const reservation = http.createServer();
    const appPort = await listen(reservation);
    await new Promise(resolve => reservation.close(resolve));
    const mockUrl = `http://127.0.0.1:${mockPort}`;
    const base = `http://127.0.0.1:${appPort}`;
    const env = { ...process.env, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1',
        LINGVA_TRANSLATION_PROVIDER: 'libretranslate', LINGVA_LIBRETRANSLATE_URL: `${mockUrl}/libre`,
        LINGVA_GOOGLE_API_KEY: '', LINGVA_ENABLE_GOOGLE_SCRAPER: '0', LINGVA_OFFLINE: '0',
        LINGVA_AUDIO_MODE: 'off', LINGVA_DICTIONARY_MODE: 'off', NEXT_PUBLIC_LINGVA_MANAGER: '1',
        LINGVA_ADMIN_TOKEN: administrator, LINGVA_SETTINGS_DIR: settingsDirectory };
    for (const provider of providers) {
        const prefix = `LINGVA_${provider.toUpperCase()}`;
        env[`${prefix}_URL`] = `${mockUrl}/${provider}${provider === 'ollama' ? '' : '/v1'}`;
        env[`${prefix}_MODEL`] = `simulated-${provider}`;
        env[`${prefix}_KEY`] = `mock-${provider}`;
    }
    const service = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(appPort)],
        { cwd: appDirectory, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    let logs = '';
    service.stdout.on('data', data => { logs += data.toString(); });
    service.stderr.on('data', data => { logs += data.toString(); });
    const call = async (route, body, expected = 200) => {
        const response = await fetch(base + route, body === undefined ? undefined : {
            method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
        });
        const answer = await response.json();
        assert.equal(response.status, expected, `${route}: ${JSON.stringify(answer)}`);
        return answer;
    };
    const settings = (action, provider, extra = {}, expected = 200) => call('/api/settings', {
        password: administrator, action, id: provider, ...extra
    }, expected);
    const params = { source: 'en', target: 'fr' };
    try {
        let ready = false;
        for (let i = 0; i < 30; i++) {
            if (service.exitCode !== null) throw new Error('Next stopped: ' + logs);
            try { await call('/api/engines'); ready = true; break; } catch { await new Promise(resolve => setTimeout(resolve, 500)); }
        }
        assert(ready, 'Next did not start: ' + logs);
        const engines = await call('/api/engines');
        assert.deepEqual(Object.keys(engines).sort(), ['libretranslate', ...providers].sort());
        assert(!JSON.stringify(engines).includes('mock-'));
        console.log('PASS — découverte des trois moteurs, aucun secret exposé dans la liste publique');
        await settings('unlock', 'ollama', { password: 'bad-password' }, 403);
        const profiles = await settings('unlock', 'ollama');
        assert(profiles.ollama.hasKey && !JSON.stringify(profiles).includes('mock-ollama'));
        console.log('PASS — authentification administrateur et masquage des clés');
        for (const provider of providers) {
            const profile = { url: env[`LINGVA_${provider.toUpperCase()}_URL`], model: `simulated-${provider}`, key: '' };
            const list = await settings('models', provider, profile);
            assert.deepEqual(list.models, [`simulated-${provider}`]);
            const text = await call('/api/text', { ...params, engine: provider, query: 'Hello world' });
            assert.equal(text.translation, 'Bonjour, réponse simulée.');
            const doc = await call('/api/local', { ...params, engine: provider, text: 'Hello in a document', context: 'Previous passage', useContext: true });
            assert.equal(doc.translation, 'Bonjour, réponse simulée.');
            assert(calls.at(-1).system.includes('Previous passage'));
            await call('/api/local', { ...params, engine: provider, text: 'Another passage', context: 'Private previous passage', useContext: false });
            assert(!calls.at(-1).system.includes('Private previous passage'));
            const before = calls.length;
            await call('/api/text', { ...params, engine: provider, query: 'Truncated response' }, 502);
            assert.equal(calls.length, before + 1, 'response must not trigger another provider');
            console.log(`PASS — ${provider}: listing, text, document/EPUB context, truncation and no fallback`);
        }
        await settings('disable', 'ollama');
        assert(!('ollama' in await call('/api/engines')));
        const before = calls.length;
        await call('/api/text', { ...params, engine: 'ollama', query: 'Hello' }, 403);
        assert.equal(calls.length, before);
        await settings('toggle', 'ollama', { enabled: true });
        assert('ollama' in await call('/api/engines'));
        console.log('PASS — désactivation et rétablissement depuis le gestionnaire');
        console.log(`TOTAL — ${calls.length} échanges HTTP exclusivement avec les serveurs simulés sur 127.0.0.1`);
    } finally {
        service.kill();
        await new Promise(resolve => server.close(resolve));
        fs.rmSync(settingsDirectory, { recursive: true, force: true });
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
