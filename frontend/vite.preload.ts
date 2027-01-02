const firstPages = /\/(?:AppShell|HomePage|SongsLayout|SongsPage|SigninPage)-/;

export const preloadedWith = (file: string, dependencies: string[]): string[] =>
	file.endsWith('.html') || firstPages.test(`/${file}`) ? dependencies : dependencies.filter((dependency) => dependency.endsWith('.css'));
