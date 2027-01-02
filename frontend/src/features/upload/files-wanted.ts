const longestChoiceMs = 5 * 60_000;

let wantedAt = -Infinity;

export const noteFilesWanted = () => {
	wantedAt = Date.now();
};

export const areFilesWanted = () => Date.now() - wantedAt < longestChoiceMs;
