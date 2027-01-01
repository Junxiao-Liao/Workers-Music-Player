import { Hono } from 'hono';
import type { BackendEnv } from '../app.type';
import { libraryPeopleRoute } from './libraries/library-people.route';
import { librariesRoute } from './libraries/libraries.route';
import { peopleRoute } from './people/people.route';
import { songsRoute } from './songs/songs.route';

export const adminRoute = new Hono<BackendEnv>()
	.route('/', peopleRoute)
	.route('/', librariesRoute)
	.route('/', libraryPeopleRoute)
	.route('/', songsRoute);
