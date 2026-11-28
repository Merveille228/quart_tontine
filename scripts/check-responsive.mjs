import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const port = 4189;
const baseUrl = `http://127.0.0.1:${port}`;
const chromePath = process.env.CHROME_BIN || 'google-chrome';
const profilePath = await mkdtemp(join(tmpdir(), 'cauris-responsive-'));
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    stdio: 'ignore',
});
let chrome;
let socket;

class DevToolsPage {
    nextId = 0;
    pending = new Map();

    constructor(webSocketUrl) {
        this.socket = new WebSocket(webSocketUrl);
        this.ready = new Promise((resolve, reject) => {
            this.socket.addEventListener('open', resolve, { once: true });
            this.socket.addEventListener('error', reject, { once: true });
        });
        this.socket.addEventListener('message', ({ data }) => {
            const message = JSON.parse(String(data));
            const pending = this.pending.get(message.id);
            if (!pending) return;
            this.pending.delete(message.id);
            if (message.error) pending.reject(new Error(message.error.message));
            else pending.resolve(message.result);
        });
    }

    async send(method, params = {}) {
        await this.ready;
        const id = ++this.nextId;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            this.socket.send(JSON.stringify({ id, method, params }));
            setTimeout(() => {
                if (!this.pending.has(id)) return;
                this.pending.delete(id);
                reject(new Error(`DevTools request timed out: ${method}`));
            }, 10_000).unref();
        });
    }

    async evaluate(expression) {
        const result = await this.send('Runtime.evaluate', {
            expression,
            returnByValue: true,
            awaitPromise: true,
        });
        if (result.exceptionDetails) {
            throw new Error(result.exceptionDetails.text);
        }
        return result.result.value;
    }

    close() {
        this.socket.close();
    }
}

async function waitFor(check, description) {
    for (let attempt = 0; attempt < 100; attempt++) {
        if (await check()) return;
        await delay(100);
    }
    throw new Error(`Timed out waiting for ${description}`);
}

async function navigate(path) {
    await page.send('Page.navigate', { url: `${baseUrl}${path}` });
    await waitFor(
        () => page.evaluate("document.readyState === 'complete' && document.body.innerText.length > 0"),
        `page load: ${path}`,
    );
    await delay(250);
    await page.evaluate(`(() => {
      document.documentElement.style.setProperty('font-size', '200%', 'important');
      document.body.style.setProperty('font-size', '32px', 'important');
    })()`);
    await delay(150);
}

async function checkWidth(label, width) {
    const metrics = await page.evaluate(`({
      actual: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      body: document.body.scrollWidth
    })`);
    if (metrics.actual > metrics.viewport) {
        failures.push(`${label} at ${width}px: scrollWidth=${metrics.actual}, innerWidth=${metrics.viewport}`);
    }
}

const failures = [];
let page;
try {
    await waitFor(async () => {
        try {
            return (await fetch(baseUrl)).ok;
        } catch {
            return false;
        }
    }, 'Vite server');

    chrome = spawn(chromePath, [
        '--headless=new',
        '--no-sandbox',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--no-first-run',
        '--no-default-browser-check',
        '--remote-debugging-port=0',
        `--user-data-dir=${profilePath}`,
        'about:blank',
    ], { stdio: 'ignore' });

    const activePortPath = join(profilePath, 'DevToolsActivePort');
    await waitFor(async () => {
        try {
            return (await readFile(activePortPath, 'utf8')).length > 0;
        } catch {
            return false;
        }
    }, 'Chrome DevTools');
    const devToolsPort = Number((await readFile(activePortPath, 'utf8')).split('\n')[0]);
    const targetResponse = await fetch(`http://127.0.0.1:${devToolsPort}/json/new?about:blank`, { method: 'PUT' });
    if (!targetResponse.ok) throw new Error(`Unable to open Chrome target (${targetResponse.status})`);
    const target = await targetResponse.json();
    page = new DevToolsPage(target.webSocketDebuggerUrl);
    await page.send('Page.enable');
    await page.send('Runtime.enable');
    await page.send('Emulation.setDeviceMetricsOverride', {
        width: 360,
        height: 900,
        deviceScaleFactor: 1,
        mobile: true,
    });

    const routes = [
        '/',
        '/connexion',
        '/nouvelle',
        '/__responsive/nouvelle',
        '/exemple/semaine',
        '/exemple/calendrier',
        '/exemple/membres',
        '/exemple/admin',
    ];
    for (const width of [320, 360, 390, 430]) {
        await page.send('Emulation.setDeviceMetricsOverride', {
            width,
            height: 900,
            deviceScaleFactor: 1,
            mobile: true,
        });
        for (const colorScheme of ['light', 'dark']) {
            await page.send('Emulation.setEmulatedMedia', {
                features: [{ name: 'prefers-color-scheme', value: colorScheme }],
            });
            for (const route of routes) {
                await navigate(route);
                await checkWidth(`${route} (${colorScheme})`, width);

                if (route === '/exemple/membres') {
                    const opened = await page.evaluate(`(() => {
                      const button = [...document.querySelectorAll('button')]
                        .find((item) => item.innerText.includes('Choisir mon nom'));
                      if (!button) return false;
                      button.click();
                      return true;
                    })()`);
                    if (!opened) throw new Error('Name selection action is missing');
                    await delay(100);
                    if (!await page.evaluate("Boolean(document.querySelector('[role=\"dialog\"]'))")) {
                        throw new Error('Name selection sheet did not open');
                    }
                    await checkWidth(`choix du nom (${colorScheme})`, width);
                }
                if (route === '/exemple/admin') {
                    const opened = await page.evaluate(`(() => {
                      const button = [...document.querySelectorAll('button')]
                        .find((item) => item.innerText.includes('Supprimer cette tontine'));
                      if (!button) return false;
                      button.click();
                      return true;
                    })()`);
                    if (!opened) throw new Error('Tontine delete action is missing');
                    await delay(100);
                    const dialogText = await page.evaluate("document.querySelector('[role=\"dialog\"]')?.innerText ?? ''");
                    if (!dialogText.includes('Cette action est définitive.') || !dialogText.includes('Supprimer définitivement')) {
                        throw new Error('Tontine delete confirmation did not open correctly');
                    }
                    await checkWidth(`confirmation de suppression (${colorScheme})`, width);
                }
            }
        }
    }

    if (failures.length > 0) {
        console.error(failures.join('\n'));
        process.exitCode = 1;
    } else {
        console.log('Responsive check passed: 4 widths × 2 color schemes × 8 routes, with text at 200%.');
    }
} finally {
    page?.close();
    if (chrome && chrome.exitCode === null) {
        const exited = once(chrome, 'exit');
        chrome.kill();
        await exited;
    }
    if (vite.exitCode === null) {
        const exited = once(vite, 'exit');
        vite.kill();
        await exited;
    }
    await rm(profilePath, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
