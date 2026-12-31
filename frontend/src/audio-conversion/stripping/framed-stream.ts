import { strippedFrom, type StrippedFile } from './domain';
import { audioExtent } from './tag-envelope';

export const stripFramedStream = async (file: Blob): Promise<StrippedFile> => {
	const { start, end } = await audioExtent(file);
	return strippedFrom(file, [file.slice(start, end)]);
};
