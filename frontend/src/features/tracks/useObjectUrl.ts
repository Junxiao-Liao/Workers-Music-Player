import { useEffect, useState } from 'react';

export function useObjectUrl(blob: Blob | null): string | null {
	const [shown, setShown] = useState<{ blob: Blob; url: string } | null>(null);
	useEffect(() => {
		if (!blob) return undefined;
		const url = URL.createObjectURL(blob);
		setShown({ blob, url });
		return () => URL.revokeObjectURL(url);
	}, [blob]);
	return blob && shown?.blob === blob ? shown.url : null;
}
