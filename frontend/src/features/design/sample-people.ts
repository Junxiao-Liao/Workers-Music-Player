export type SamplePerson = { id: string; username: string };

export const people: readonly SamplePerson[] = ['ada', 'grace.hopper', 'lin', '王小明', 'miles', 'nina', 'otis', 'zadie'].map((username) => ({
	id: username,
	username
}));

export function searchPeople(query: string, signal: AbortSignal): Promise<readonly SamplePerson[]> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => resolve(people.filter(({ username }) => username.includes(query.toLowerCase()))), 250);
		signal.addEventListener('abort', () => {
			clearTimeout(timer);
			reject(signal.reason);
		});
	});
}
