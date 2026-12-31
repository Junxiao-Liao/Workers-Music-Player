const UNIQUE_VIOLATION = 'UNIQUE constraint failed';

const messagesOf = (error: unknown): string[] =>
	error instanceof Error ? [error.message, ...messagesOf(error.cause)] : [];

export function isUniqueViolation(error: unknown, column: string): boolean {
	return messagesOf(error).some(
		(message) => message.includes(UNIQUE_VIOLATION) && message.includes(column)
	);
}
