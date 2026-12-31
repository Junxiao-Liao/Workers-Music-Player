export const isValidUsername = (username: string): boolean => /^[a-z0-9_-]{3,32}$/i.test(username);
