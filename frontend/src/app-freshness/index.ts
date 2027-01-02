import { isOutdated, reloadOnce } from '../app-update';
import { forgetTouches, isTouched } from '../app-touch';
import { rejoinLastLibrary } from '../queries/session';
import { isQuiet } from './quiet';
import { onNewPage, onReturn } from './returns';

const recheckMs = 30 * 60_000;
const longAbsenceMs = 30 * 60_000;

export function keepFresh() {
	let outdated = false;

	const refresh = () => {
		if (outdated && isQuiet()) reloadOnce();
	};
	const check = async () => {
		outdated ||= await isOutdated();
		if (!isTouched()) refresh();
	};

	onNewPage(refresh);
	onReturn((awayMs) => {
		forgetTouches();
		if (awayMs >= longAbsenceMs && isQuiet()) void rejoinLastLibrary();
		void check();
	});
	window.setInterval(() => {
		if (!document.hidden) void check();
	}, recheckMs);
	void check();
}
