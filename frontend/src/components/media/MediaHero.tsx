import type { ReactNode } from 'react';
import { Box, Typography } from '@mui/material';

type MediaHeroProps = {
	artwork: ReactNode;
	title: string;
	subtitle?: ReactNode;
	description?: ReactNode;
	meta?: ReactNode;
	actions?: ReactNode;
	mobileCentered?: boolean;
};

export function MediaHero({ artwork, title, subtitle, description, meta, actions, mobileCentered = false }: MediaHeroProps) {
	return (
		<Box sx={{ py: 1 }}>
			<Box
				sx={{
					display: 'grid',
					gridTemplateColumns: {
						xs: mobileCentered ? '1fr' : 'auto minmax(0, 1fr)',
						md: 'auto minmax(0, 1fr) auto'
					},
					gap: { xs: 2, md: 3 },
					alignItems: { xs: mobileCentered ? 'center' : 'center', md: 'end' },
					justifyItems: { xs: mobileCentered ? 'center' : 'stretch', md: 'stretch' },
					textAlign: { xs: mobileCentered ? 'center' : 'left', md: 'left' }
				}}
			>
				<Box sx={{ flexShrink: 0 }}>{artwork}</Box>
				<Box sx={{ minWidth: 0 }}>
					<Typography variant="h4" sx={{ overflowWrap: 'anywhere', lineHeight: 1.12 }}>{title}</Typography>
					{subtitle ? (
						<Typography variant="h6" color="text.secondary" sx={{ overflowWrap: 'anywhere', mt: 0.5 }}>
							{subtitle}
						</Typography>
					) : null}
					{description ? <Typography color="text.secondary" variant="body2" sx={{ overflowWrap: 'anywhere', mt: 0.5 }}>{description}</Typography> : null}
					{meta ? <Typography color="text.secondary" variant="body2" sx={{ mt: 0.75, fontWeight: 600 }}>{meta}</Typography> : null}
				</Box>
				{actions ? (
					<Box
						sx={{
							gridColumn: { xs: '1 / -1', md: 'auto' },
							display: 'flex',
							flexWrap: 'wrap',
							gap: 1,
							alignItems: 'center',
							justifyContent: { xs: mobileCentered ? 'center' : 'flex-start', md: 'flex-end' },
							'& .MuiButton-root': { flexShrink: 0 }
						}}
					>
						{actions}
					</Box>
				) : null}
			</Box>
		</Box>
	);
}
