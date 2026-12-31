import type { AudioCodec, InputAudioTrack } from 'mediabunny';
import type { Seconds } from '../domain';

export type SourceContainer = 'mp3' | 'adts' | 'flac' | 'mp4' | 'wav' | 'ogg' | 'webm' | 'matroska' | 'other';

export type SourceAudio = {
	track: InputAudioTrack;
	codec: AudioCodec;
	container: SourceContainer;
	duration: Seconds;
	declaredDuration: Seconds | null;
	canDecode: boolean;
	dispose: () => void;
};

export type PlanarBlock = {
	channels: Float32Array[];
	sampleRate: number;
};
