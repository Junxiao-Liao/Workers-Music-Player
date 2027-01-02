import type { Db } from '../db';
import type { Id } from '../shared/shared.type';
import type { Viewer } from '../tenants/library-scope';
import {
	createPlaybackRepository,
	type ListContinueListeningInput,
	type ListRecentInput,
	type PlaybackRepository
} from './playback.repository';
import type { PlaybackEventInput, RecentTracksPage } from './playback.type';

export type RecordEventsInput = {
	viewer: Viewer;
	events: PlaybackEventInput[];
	now?: Date;
};

export type PlaybackService = {
	recordEvents(input: RecordEventsInput): Promise<void>;
	listRecent(input: ListRecentInput): Promise<RecentTracksPage>;
	listContinueListening(input: ListContinueListeningInput): Promise<RecentTracksPage>;
};

export type PlaybackServiceDependencies = {
	playbackRepository: PlaybackRepository;
	now?: () => Date;
};

export function createPlaybackService(deps: PlaybackServiceDependencies): PlaybackService {
	const now = deps.now ?? (() => new Date());

	return {
		recordEvents: async (input) => {
			if (input.events.length === 0) return;

			const trackIds = Array.from(new Set(input.events.map((e) => e.trackId)));
			const visible = await deps.playbackRepository.filterVisibleTrackIds(
				trackIds,
				input.viewer
			);

			const stamp = input.now ?? now();
			const visibleEvents = input.events.filter((e) => visible.has(e.trackId));

			const latestByTrack = new Map<Id<'track'>, PlaybackEventInput>();
			for (const event of visibleEvents) {
				const current = latestByTrack.get(event.trackId);
				if (!current || new Date(event.startedAt).getTime() > new Date(current.startedAt).getTime()) {
					latestByTrack.set(event.trackId, event);
				}
			}

			for (const event of latestByTrack.values()) {
				const positionMs = event.event === 'ended' ? 0 : event.positionMs;
				await deps.playbackRepository.upsertHistory({
					userId: input.viewer.id,
					trackId: event.trackId,
					lastPlayedAt: new Date(event.startedAt),
					lastPositionMs: positionMs,
					now: stamp
				});
			}
		},

		listRecent: deps.playbackRepository.listRecent,

		listContinueListening: deps.playbackRepository.listContinueListening
	};
}

export function createPlaybackServiceForDb(db: Db): PlaybackService {
	return createPlaybackService({ playbackRepository: createPlaybackRepository(db) });
}
