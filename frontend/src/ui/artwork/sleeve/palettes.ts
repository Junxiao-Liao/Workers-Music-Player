export type Hex = `#${string}`;

export type Palette = {
	paper: Hex;
	ink: Hex;
	band: Hex;
	bandInk: Hex;
};

const stock = (paper: Hex, ink: Hex, band: Hex, bandInk: Hex): Palette => ({ paper, ink, band, bandInk });

export const palettes: readonly Palette[] = [
	stock('#d6a026', '#1c1a15', '#1f3f45', '#f3e6c8'),
	stock('#b03f2a', '#fbeedd', '#efc9a8', '#2a120b'),
	stock('#1e4e56', '#f3e9d2', '#e2703a', '#1d120b'),
	stock('#e6ddca', '#22211e', '#2f5d50', '#f0f1e0'),
	stock('#566234', '#f6eed8', '#d9d6a4', '#201d10'),
	stock('#23365e', '#f1e8d4', '#e3a49a', '#1b1020'),
	stock('#cf7442', '#22130d', '#f0e3c9', '#22130d'),
	stock('#9fb19b', '#16261f', '#1f4438', '#eef2e2'),
	stock('#58202a', '#f5e0cb', '#e0b7ab', '#2b0f14'),
	stock('#8eaab6', '#12222b', '#20405a', '#eef3f2'),
	stock('#2f3031', '#efe9dc', '#b9aecb', '#17131f'),
	stock('#c3a276', '#1f170c', '#28565c', '#f3ead6'),
	stock('#2c58a0', '#f4ecd9', '#efc44f', '#1d190b'),
	stock('#dba7a2', '#2a1216', '#5e2440', '#f6e3dc'),
	stock('#4c3763', '#f0e6ea', '#9fc2b2', '#14211c'),
	stock('#bcb662', '#1e1d0c', '#33402c', '#f0efd8')
];

export const inverted = ({ paper, ink, band, bandInk }: Palette): Palette => ({ paper: band, ink: bandInk, band: paper, bandInk: ink });
