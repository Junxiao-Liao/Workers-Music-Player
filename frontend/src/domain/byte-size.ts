type ByteSize = { amount: string; unit: string };

const units = [
	{ name: 'TB', bytes: 1e12 },
	{ name: 'GB', bytes: 1e9 },
	{ name: 'MB', bytes: 1e6 },
	{ name: 'KB', bytes: 1e3 }
];

const shownIn = (bytes: number, unitBytes: number) => Math.round((bytes / unitBytes) * 10) / 10;

function sizeOf(bytes: number): ByteSize {
	const unit = units.find((candidate) => shownIn(bytes, candidate.bytes) >= 1);
	return unit ? { amount: String(shownIn(bytes, unit.bytes)), unit: unit.name } : { amount: String(bytes), unit: 'B' };
}

const joined = ({ amount, unit }: ByteSize) => `${amount} ${unit}`;

export const formatBytes = (bytes: number): string => joined(sizeOf(bytes));

export function formatUsage(usedBytes: number, limitBytes: number): { used: string; limit: string } {
	const [used, limit] = [sizeOf(usedBytes), sizeOf(limitBytes)];
	return { used: used.unit === limit.unit ? used.amount : joined(used), limit: joined(limit) };
}
