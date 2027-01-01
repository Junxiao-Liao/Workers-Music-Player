import type { BackendBindings } from './app.type';
import { createApp } from './app';
import { maintainStorage } from './storage/maintenance';

const app = createApp();

export default {
	fetch: app.fetch,
	scheduled: ({ scheduledTime }, env) => maintainStorage(env, new Date(scheduledTime))
} satisfies ExportedHandler<BackendBindings>;
