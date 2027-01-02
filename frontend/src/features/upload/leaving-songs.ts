import { sectionOf, sectionRoot } from '../../layout/navigation';
import { router } from '../../router';

const isSongs = (pathname: string) => sectionOf(pathname) !== '' && sectionRoot(pathname) === '/library';

export function onLeavingSongs(leave: () => void) {
	let inSongs = isSongs(router.state.location.pathname);
	router.subscribe(({ location }) => {
		const wasInSongs = inSongs;
		inSongs = isSongs(location.pathname);
		if (wasInSongs && !inSongs) leave();
	});
}
