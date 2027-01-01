export type Seconds = number;
export type ByteCount = number;
export type Sha256Hex = string;

export type CodecPreference = 'auto' | 'bundled';

export type ConversionPhase = 'reading' | 'converting' | 'verifying';

export type ConversionProgress = {
	phase: ConversionPhase;
	fraction: number;
};

export type SongTags = {
	title: string | null;
	artists: string[];
	album: string | null;
	trackNumber: number | null;
	year: number | null;
	genre: string | null;
	lyrics: string | null;
};

export type CoverImage = {
	blob: Blob;
	contentType: string;
	width: number;
	height: number;
};

export type KeepReason = 'already-small' | 'conversion-not-smaller' | 'no-native-decoder';

export type TagStripping = 'stripped' | 'nothing-to-strip' | 'unsafe-for-format';

export type ConversionOutcome =
	| { kind: 'converted'; encoder: 'native' | 'bundled' }
	| { kind: 'remuxed'; reason: KeepReason }
	| { kind: 'kept'; reason: KeepReason; tagStripping: TagStripping };

export type Verification = 'decoded' | 'structure-only';

export type SongIdentity = {
	originalSha256: Sha256Hex;
	tags: SongTags;
	cover: CoverImage | null;
};

export type PreparedSong = SongIdentity & {
	file: File;
	sha256: Sha256Hex;
	contentType: string;
	duration: Seconds;
	originalSize: ByteCount;
	size: ByteCount;
	outcome: ConversionOutcome;
	verification: Verification;
};

export type ConversionFailureKind =
	| 'cancelled'
	| 'unsupported-format'
	| 'corrupt-audio'
	| 'verification-failed'
	| 'outdated'
	| 'unexpected';

export type ConversionFailure = {
	kind: ConversionFailureKind;
	detail: string;
};

type Attempted<Song> = { ok: true; song: Song } | { ok: false; failure: ConversionFailure };

export type ConversionResult = Attempted<PreparedSong>;
export type IdentityResult = Attempted<SongIdentity>;

export class ConversionError extends Error {
	constructor(
		readonly kind: ConversionFailureKind,
		detail: string
	) {
		super(detail);
		this.name = 'ConversionError';
	}
}

const describe = (cause: unknown): string => (cause instanceof Error ? cause.message : String(cause));

export const toFailure = (cause: unknown): ConversionFailure =>
	cause instanceof ConversionError
		? { kind: cause.kind, detail: cause.message }
		: { kind: 'unexpected', detail: describe(cause) };

export const failingAs = async <T>(kind: ConversionFailureKind, operation: () => Promise<T>): Promise<T> => {
	try {
		return await operation();
	} catch (cause) {
		throw cause instanceof ConversionError ? cause : new ConversionError(kind, describe(cause));
	}
};
