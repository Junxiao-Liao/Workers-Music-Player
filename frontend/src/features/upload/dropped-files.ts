const readBatch = (reader: FileSystemDirectoryReader) =>
	new Promise<FileSystemEntry[]>((resolve, reject) => {
		reader.readEntries(resolve, reject);
	});

async function readFolder(folder: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
	const reader = folder.createReader();
	const entries: FileSystemEntry[] = [];
	for (let batch = await readBatch(reader); batch.length > 0; batch = await readBatch(reader)) entries.push(...batch);
	return entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
}

const isFolder = (entry: FileSystemEntry): entry is FileSystemDirectoryEntry => entry.isDirectory;
const isFile = (entry: FileSystemEntry): entry is FileSystemFileEntry => entry.isFile;

async function filesIn(entry: FileSystemEntry): Promise<File[]> {
	if (isFile(entry)) return [await new Promise<File>((resolve, reject) => entry.file(resolve, reject))];
	return isFolder(entry) ? (await Promise.all((await readFolder(entry)).map(filesIn))).flat() : [];
}

export type Drop = { files: readonly File[]; fromFolder: boolean };

export async function droppedFiles(transfer: DataTransfer): Promise<Drop> {
	const plain = Array.from(transfer.files);
	const entries = Array.from(transfer.items, (item) => item.webkitGetAsEntry()).filter((entry) => entry !== null);
	if (!entries.some(isFolder)) return { files: plain, fromFolder: false };
	return { files: (await Promise.all(entries.map(filesIn))).flat(), fromFolder: true };
}
