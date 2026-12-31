export const adminKeys = {
	all: ['admin'] as const,
	people: (q: string) => ['admin', 'people', q] as const,
	personLibraries: (id: string) => ['admin', 'person', id] as const,
	libraries: (q: string) => ['admin', 'libraries', q] as const,
	storage: ['admin', 'storage'] as const,
	activity: ['admin', 'storage', 'activity'] as const,
	trash: ['admin', 'storage', 'trash'] as const
};
