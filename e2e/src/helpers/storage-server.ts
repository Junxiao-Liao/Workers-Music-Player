import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { request as playwrightRequest, type APIRequestContext } from '@playwright/test';
import { getPlatformProxy } from 'wrangler';
import { sessionTokens, type SessionUser } from './api';

type StoredBucket = {
	put(key: string, value: string | Uint8Array): Promise<unknown>;
	head(key: string): Promise<{ size: number } | null>;
	delete(key: string): Promise<void>;
};

type Statement = {
	bind(...values: unknown[]): Statement;
	all<TRow>(): Promise<{ results: TRow[] }>;
	run(): Promise<unknown>;
};

export type StorageBindings = {
	R2: StoredBucket;
	DB: { prepare(sql: string): Statement };
};

export type StorageServer = {
	origin: string;
	as(user: SessionUser): Promise<APIRequestContext>;
	withToken(token: string): Promise<APIRequestContext>;
	runDailyJob(at: Date): Promise<number>;
	inspect<TResult>(use: (bindings: StorageBindings) => Promise<TResult>): Promise<TResult>;
	close(): Promise<void>;
};

const e2eRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const backendRoot = path.resolve(e2eRoot, '../backend');
const quiet = { cwd: backendRoot, stdio: 'pipe' as const, env: { ...process.env, CI: '1' } };

const freePort = () =>
	new Promise<number>((resolve, reject) => {
		const server = createServer();
		server.once('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const address = server.address();
			server.close(() => (address && typeof address === 'object' ? resolve(address.port) : reject(new Error('No port'))));
		});
	});

const isHealthy = (origin: string) => fetch(`${origin}/api/health`).then(({ ok }) => ok, () => false);

const waitUntilHealthy = async (origin: string, attempts = 240): Promise<void> => {
	if (await isHealthy(origin)) return;
	if (attempts === 0) throw new Error('Storage server did not start');
	await new Promise((resolve) => setTimeout(resolve, 250));
	await waitUntilHealthy(origin, attempts - 1);
};

const stop = (child: ChildProcess) =>
	new Promise<void>((resolve) => {
		if (child.exitCode !== null || child.pid === undefined) return resolve();
		const force = setTimeout(() => process.kill(-child.pid!, 'SIGKILL'), 3000);
		child.once('exit', () => {
			clearTimeout(force);
			resolve();
		});
		process.kill(-child.pid, 'SIGTERM');
	});

export async function startStorageServer({ limitBytes, requestsPerMinute = 10_000, prepare = async () => undefined }: {
	limitBytes: number;
	requestsPerMinute?: number;
	prepare?: (bindings: StorageBindings) => Promise<void>;
}): Promise<StorageServer> {
	const workdir = mkdtempSync(path.join(tmpdir(), 'workers-music-player-storage-'));
	const state = path.join(workdir, 'state');
	const seed = path.join(workdir, 'seed.sql');
	const persisted = ['--local', '--persist-to', state];

	const inspect: StorageServer['inspect'] = async (use) => {
		const { env, dispose } = await getPlatformProxy<StorageBindings>({
			configPath: path.join(backendRoot, 'wrangler.toml'),
			persist: { path: path.join(state, 'v3') }
		});
		return use(env).finally(dispose);
	};

	execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'r-listener', ...persisted], quiet);
	writeFileSync(seed, execFileSync('node', [path.join(e2eRoot, 'scripts/seed.mjs')]));
	execFileSync('npx', ['wrangler', 'd1', 'execute', 'r-listener', ...persisted, '--file', seed], quiet);
	await inspect(prepare);

	const [port, inspectorPort] = [await freePort(), await freePort()];
	const origin = `http://127.0.0.1:${port}`;
	const variables = { SESSION_SECRET: 'e2e-secret', API_RATE_LIMIT_MAX: String(requestsPerMinute), AUTH_RATE_LIMIT_MAX: '1000', STORAGE_LIMIT_BYTES: String(limitBytes) };
	const child = spawn(
		'npx',
		[
			'wrangler', 'dev', ...persisted, '--port', String(port), '--inspector-port', String(inspectorPort), '--log-level', 'warn',
			...Object.entries(variables).flatMap(([name, value]) => ['--var', `${name}:${value}`])
		],
		{ ...quiet, detached: true, stdio: 'ignore' }
	);
	const withToken = (token: string) =>
		playwrightRequest.newContext({ baseURL: origin, extraHTTPHeaders: { Cookie: `session=${token}` } });
	const close = async () => {
		await stop(child);
		rmSync(workdir, { recursive: true, force: true });
	};
	await waitUntilHealthy(origin).catch(async (error) => {
		await close();
		throw error;
	});

	return {
		origin,
		withToken,
		as: (user) => withToken(sessionTokens[user]),
		runDailyJob: async (at) => (await fetch(`${origin}/cdn-cgi/local/scheduled?time=${at.getTime()}`)).status,
		inspect,
		close
	};
}
