import { spawn } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const e2eRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shardCount = Number(process.env.E2E_SHARDS ?? 3);
const outputRoot = path.join(e2eRoot, 'test-results');
const playwrightArgs = process.argv.slice(2);

function completes(child) {
	return new Promise((resolve) => child.on('exit', (code) => resolve(code ?? 1)));
}

if (!process.env.E2E_REUSE_BUILD) {
	const built = await completes(spawn('npm', ['run', 'build', '-w', 'workers-music-player-frontend'], { cwd: path.dirname(e2eRoot), stdio: 'inherit' }));
	if (built !== 0) process.exit(built);
}

const results = await Promise.all(Array.from({ length: shardCount }, async (_, index) => {
	const shard = `${index + 1}/${shardCount}`;
	const outputDirectory = path.join(outputRoot, `shard-${index + 1}`);
	mkdirSync(outputRoot, { recursive: true });
	const logPath = path.join(outputRoot, `shard-${index + 1}.log`);
	const log = createWriteStream(logPath);
	const child = spawn(process.execPath, [
		path.join(e2eRoot, 'scripts', 'run.mjs'), `--shard=${shard}`, `--output=${outputDirectory}`, '--reporter=list', ...playwrightArgs
	], { env: { ...process.env, E2E_REUSE_BUILD: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
	for (const stream of [child.stdout, child.stderr]) {
		stream.on('data', (chunk) => {
			log.write(chunk);
			const lines = chunk.toString().split('\n').filter((line) => /✓|✘|\d+ (passed|failed|flaky)|Error:/.test(line));
			for (const line of lines) console.log(`[${shard}] ${line.trim()}`);
		});
	}
	const code = await completes(child);
	if (code !== 0) console.error(`[${shard}] failed, full log: ${logPath}`);
	return code;
}));

process.exitCode = results.some((code) => code !== 0) ? 1 : 0;
