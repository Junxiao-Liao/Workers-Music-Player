export const coverResponse = (object: R2ObjectBody): Response =>
	new Response(object.body, {
		headers: {
			'Content-Type': object.httpMetadata?.contentType ?? 'application/octet-stream',
			'Content-Length': String(object.size),
			'Cache-Control': 'public, max-age=31536000, immutable'
		}
	});
