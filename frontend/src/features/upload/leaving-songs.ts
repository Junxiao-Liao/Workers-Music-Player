import { sectionOf } from '../../layout/navigation';
import { router } from '../../router';

const songSections: ReadonlySet<string> = new Set(['library', 'artists', 'libraries']);

const isSongs = (pathname: string) => songSections.has(sectionOf(pathname));

export function onLeavingSongs(leave: () => void) {
	let inSongs = isSongs(router.state.location.pathname);
	router.subscribe(({ location }) => {
		const wasInSongs = inSongs;
		inSongs = isSongs(location.pathname);
		if (wasInSongs && !inSongs) leave();
	});
}
