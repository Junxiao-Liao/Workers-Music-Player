import styles from './avatar.module.css';

function initials(name: string): string {
	const words = name.trim().split(/[\s._-]+/).filter(Boolean);
	const [first, second] = words;
	const letters = [first, second].map((word) => (word ? Array.from(word)[0] : '')).join('');
	return (/^[\p{Script=Latin}\d]+$/u.test(letters) ? letters : letters.slice(0, 1)).toUpperCase();
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
	return (
		<span
			aria-hidden
			data-initials={initials(name)}
			className={styles.avatar}
			style={{ width: size, height: size, fontSize: Math.round(size * 0.41) }}
		/>
	);
}
