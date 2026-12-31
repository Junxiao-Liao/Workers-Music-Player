import { createTheme } from '@mui/material/styles';
import { alphaCss } from './color-mix';

const sansFontFamily = 'var(--ui-font-sans)';
const focusRing = 'color-mix(in srgb, var(--ui-accent-mark) 40%, transparent)';

export const theme = createTheme({
	cssVariables: {
		colorSchemeSelector: 'data-mui-color-scheme'
	},
	colorSchemes: {
		light: {
			palette: {
				primary: { main: '#7d4b00', dark: '#5f3900', light: '#9a6209', contrastText: '#ffffff' },
				secondary: { main: '#505452', contrastText: '#ffffff' },
				error: { main: '#a02318' },
				background: { default: '#d9dad7', paper: '#e6e7e4' },
				divider: '#bcbeba',
				text: { primary: '#17191a', secondary: '#505452', disabled: '#767a78' }
			}
		},
		dark: {
			palette: {
				primary: { main: '#ffb000', dark: '#ffc13b', light: '#ffc13b', contrastText: '#1a1200' },
				secondary: { main: '#9a9c98', contrastText: '#0e0f10' },
				error: { main: '#ff8674' },
				background: { default: '#0e0f10', paper: '#151718' },
				divider: '#2a2e30',
				text: { primary: '#e8e6e1', secondary: '#9a9c98', disabled: '#686d70' }
			}
		}
	},
	shape: {
		borderRadius: 4
	},
	typography: {
		fontFamily: sansFontFamily,
		fontSize: 14,
		body1: { lineHeight: 1.55 },
		body2: { lineHeight: 1.5 },
		h4: { fontWeight: 600, fontSize: '1.25rem', lineHeight: 1.2 },
		h5: { fontWeight: 600, fontSize: '1.125rem', lineHeight: 1.25 },
		h6: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.3 },
		button: { fontWeight: 500 }
	},
	components: {
		MuiButton: {
			defaultProps: { disableElevation: true },
			styleOverrides: {
				root: {
					borderRadius: 4,
					minHeight: 38,
					paddingInline: 17,
					textTransform: 'none',
					fontWeight: 600,
					transition: 'transform 140ms ease, background-color 140ms ease, border-color 140ms ease, color 140ms ease',
					'&:active': { transform: 'scale(0.98)' },
					'&.Mui-focusVisible': { boxShadow: `0 0 0 3px ${focusRing}` }
				},
				outlined: ({ theme: currentTheme }) => ({
					borderColor: alphaCss(currentTheme.vars.palette.divider, 1),
					'&:hover': { borderColor: alphaCss(currentTheme.vars.palette.text.secondary, 0.55) }
				})
			}
		},
		MuiIconButton: {
			styleOverrides: {
				root: {
					transition: 'transform 140ms ease, background-color 140ms ease, color 140ms ease',
					'&:active': { transform: 'scale(0.94)' },
					'&.Mui-focusVisible': { boxShadow: `0 0 0 3px ${focusRing}` }
				}
			}
		},
		MuiPaper: {
			styleOverrides: {
				root: {
					backgroundImage: 'none'
				}
			}
		},
		MuiCard: {
			styleOverrides: {
				root: ({ theme: currentTheme }) => ({
					borderRadius: 4,
					border: `1px solid ${alphaCss(currentTheme.vars.palette.divider, 0.9)}`,
					boxShadow: 'none'
				})
			}
		},
		MuiDialog: {
			styleOverrides: {
				paper: ({ theme: currentTheme }) => ({
					borderRadius: 4,
					border: `1px solid ${alphaCss(currentTheme.vars.palette.divider, 0.95)}`,
					backgroundImage: 'none',
					boxShadow: '0 24px 80px rgba(0, 0, 0, 0.32)',
					'&.MuiDialog-paperFullScreen': {
						borderRadius: 0,
						border: 0
					}
				})
			}
		},
		MuiPopover: {
			styleOverrides: {
				paper: ({ theme: currentTheme }) => ({
					border: `1px solid ${alphaCss(currentTheme.vars.palette.divider, 0.95)}`,
					boxShadow: '0 18px 54px rgba(0, 0, 0, 0.28)'
				})
			}
		},
		MuiOutlinedInput: {
			styleOverrides: {
				root: ({ theme: currentTheme }) => ({
					borderRadius: 4,
					backgroundColor: alphaCss(currentTheme.vars.palette.background.paper, 0.72),
					'& fieldset': { borderColor: alphaCss(currentTheme.vars.palette.divider, 1) },
					'&:hover fieldset': { borderColor: alphaCss(currentTheme.vars.palette.text.secondary, 0.5) },
					'&.Mui-focused fieldset': { borderColor: 'var(--rl-accent)', boxShadow: `0 0 0 3px ${focusRing}` }
				})
			}
		},
		MuiInputLabel: {
			styleOverrides: {
				root: { fontWeight: 600 }
			}
		},
		MuiListItemButton: {
			styleOverrides: {
				root: {
					borderRadius: 4,
					transition: 'background-color 130ms ease, transform 130ms ease',
					'&:active': { transform: 'scale(0.995)' },
					'&.Mui-focusVisible': { boxShadow: `inset 0 0 0 2px ${focusRing}` }
				}
			}
		},
		MuiBottomNavigation: {
			styleOverrides: {
				root: ({ theme: currentTheme }) => ({
					backgroundColor: alphaCss(currentTheme.vars.palette.background.paper, 0.9),
					backdropFilter: 'blur(24px) saturate(1.2)',
					WebkitBackdropFilter: 'blur(24px) saturate(1.2)'
				})
			}
		},
		MuiBottomNavigationAction: {
			styleOverrides: {
				root: {
					minWidth: 0,
					paddingLeft: 2,
					paddingRight: 2,
					'&.Mui-selected': { color: 'var(--rl-accent)' },
					'& .MuiBottomNavigationAction-label': {
						maxWidth: '100%',
						overflow: 'hidden',
						textOverflow: 'ellipsis',
						whiteSpace: 'nowrap',
						fontSize: '0.68rem',
						fontWeight: 650,
						lineHeight: 1.2
					}
				}
			}
		},
		MuiTabs: {
			styleOverrides: {
				indicator: { borderRadius: 4, height: 3, backgroundColor: 'var(--rl-accent)' }
			}
		},
		MuiTab: {
			styleOverrides: {
				root: {
					textTransform: 'none',
					'&.Mui-selected': { color: 'var(--rl-accent)' }
				}
			}
		},
		MuiSlider: {
			styleOverrides: {
				root: {
					color: 'var(--rl-accent)',
					'& .MuiSlider-rail': { opacity: 0.22 },
					'& .MuiSlider-thumb': {
						transition: 'transform 130ms ease, box-shadow 130ms ease',
						'&:hover, &.Mui-focusVisible': { transform: 'scale(1.1)', boxShadow: `0 0 0 6px ${focusRing}` }
					}
				}
			}
		},
		MuiLinearProgress: {
			styleOverrides: {
				root: {
					backgroundColor: 'color-mix(in srgb, var(--rl-accent) 15%, transparent)',
					'& .MuiLinearProgress-bar': { backgroundColor: 'var(--rl-accent)' }
				}
			}
		},
		MuiAlert: {
			styleOverrides: {
				root: ({ theme: currentTheme }) => ({
					borderRadius: 4,
					border: `1px solid ${alphaCss(currentTheme.vars.palette.divider, 0.8)}`
				})
			}
		},
		MuiChip: {
			styleOverrides: {
				root: {
					fontFamily: 'var(--rl-font-mono)',
					fontVariantNumeric: 'tabular-nums'
				}
			}
		}
	}
});
