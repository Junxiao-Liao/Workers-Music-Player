import { apiError } from '../http/api-error';
import type { FileContent } from './storage.type';

type StreamedContent = Extract<FileContent, { kind: 'stream' }>;

type DigestStream = WritableStream<Uint8Array> & { digest: Promise<ArrayBuffer> };
type WorkerCrypto = { DigestStream: new (algorithm: string) => DigestStream };

const { DigestStream } = crypto as unknown as WorkerCrypto;

const damaged = () => apiError(400, 'upload_damaged', 'The file did not arrive intact.');

const hexOf = (digest: ArrayBuffer): string => Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');

export async function requireMatch({ stream, sha256 }: StreamedContent): Promise<void> {
	const digest = new DigestStream('SHA-256');
	await stream.pipeTo(digest);
	if (hexOf(await digest.digest) !== sha256) throw damaged();
}

export function rejectMismatch(error: unknown): never {
	throw error instanceof Error && /checksum|hash|digest/i.test(error.message) ? damaged() : error;
}
