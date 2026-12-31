import { createSHA256 } from 'hash-wasm';
import type { Sha256Hex } from '../domain';

const chunkSize = 4 * 1024 * 1024;

export const sha256Of = async (file: Blob, onFraction: (fraction: number) => void = () => undefined): Promise<Sha256Hex> => {
	const hasher = await createSHA256();
	for (let offset = 0; offset < file.size; offset += chunkSize) {
		const chunk = file.slice(offset, offset + chunkSize);
		hasher.update(new Uint8Array(await chunk.arrayBuffer()));
		onFraction((offset + chunk.size) / file.size);
	}
	return hasher.digest('hex');
};
