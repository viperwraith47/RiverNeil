import { createTheme } from "@mui/material/styles";

declare module "@mui/material/styles" {
  interface Palette {
    surface: string;
    elevated: string;
    brandDark: string;
  }
  interface PaletteOptions {
    surface?: string;
    elevated?: string;
    brandDark?: string;
  }
}

export const theme = createTheme({
  palette: {
    mode: "dark",
    background: {
      default: "#11100E",
      paper: "#1C1A18",
    },
    surface: "#161513",
    elevated: "#262421",
    brandDark: "#12110F",
    primary: {
      main: "#E09A3E",
      dark: "#C07F2A",
      light: "#EDB15F",
    },
    error: {
      main: "#E0675E",
    },
    text: {
      primary: "#EFE9DE",
      secondary: "#AAA398",
      disabled: "#8A847A",
    },
    divider: "rgba(239, 233, 222, 0.09)",
    action: {
      hover: "rgba(239, 233, 222, 0.06)",
      selected: "rgba(224, 154, 62, 0.14)",
      focus: "rgba(239, 233, 222, 0.08)",
      disabled: "rgba(239, 233, 222, 0.3)",
      disabledBackground: "rgba(239, 233, 222, 0.06)",
    },
  },
  typography: {
    fontFamily: [
      "-apple-system",
      '"Segoe UI"',
      "Roboto",
      '"Helvetica Neue"',
      "Arial",
      "sans-serif",
    ].join(","),
    h4: {
      fontWeight: 800,
      fontSize: "1.75rem",
      lineHeight: 1.2,
      letterSpacing: "-0.02em",
    },
    h5: {
      fontWeight: 700,
      fontSize: "1.25rem",
      lineHeight: 1.3,
    },
    h6: {
      fontWeight: 700,
      fontSize: "1.125rem",
      lineHeight: 1.4,
    },
    body1: {
      fontSize: "0.9375rem",
      lineHeight: 1.5,
    },
    body2: {
      fontSize: "0.875rem",
      lineHeight: 1.43,
    },
    caption: {
      fontSize: "0.75rem",
      fontWeight: 400,
      color: "#AAA398",
    },
    overline: {
      fontSize: "0.6875rem",
      fontWeight: 600,
      letterSpacing: "0.08em",
      color: "#8A847A",
    },
  },
  shape: {
    borderRadius: 10,
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: "#11100E",
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 9999,
          textTransform: "none",
          fontWeight: 600,
          transition:
            "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1), color 150ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 150ms cubic-bezier(0.22, 1, 0.36, 1)",
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          transition:
            "background-color 150ms cubic-bezier(0.22, 1, 0.36, 1), color 150ms cubic-bezier(0.22, 1, 0.36, 1), transform 120ms cubic-bezier(0.22, 1, 0.36, 1)",
          "&:active": {
            transform: "scale(0.93)",
          },
        },
        sizeSmall: {
          borderRadius: 6,
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 9999,
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 9999,
        },
      },
    },
    MuiSlider: {
      styleOverrides: {
        root: {
          color: "#E09A3E",
          "& .MuiSlider-thumb": {
            width: 12,
            height: 12,
            backgroundColor: "#EFE9DE",
            border: "2px solid #E09A3E",
            "&:hover, &.Mui-focusVisible": {
              boxShadow: "0 0 0 6px rgba(224, 154, 62, 0.18)",
            },
          },
        },
        rail: {
          opacity: 1,
          backgroundColor: "rgba(239, 233, 222, 0.16)",
        },
        track: {
          backgroundColor: "#E09A3E",
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 0,
      },
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.palette.surface,
          border: "1px solid rgba(239, 233, 222, 0.06)",
          transition:
            "transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms cubic-bezier(0.22, 1, 0.36, 1), border-color 200ms cubic-bezier(0.22, 1, 0.36, 1)",
          "&:hover": {
            borderColor: "rgba(239, 233, 222, 0.14)",
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
          },
        }),
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundColor: "#1C1A18",
          backgroundImage: "none",
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          "&.Mui-selected": {
            backgroundColor: "rgba(224, 154, 62, 0.14)",
            color: "#E09A3E",
            "&:hover": {
              backgroundColor: "rgba(224, 154, 62, 0.22)",
            },
          },
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          borderRight: "none",
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: "#262421",
          borderRadius: 10,
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)",
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 16,
          backgroundImage: "none",
        },
      },
    },
    MuiTooltip: {
      defaultProps: {
        arrow: false,
      },
      styleOverrides: {
        tooltip: {
          backgroundColor: "#262421",
          borderRadius: 6,
          fontSize: "0.75rem",
          padding: "6px 10px",
          boxShadow: "0 8px 20px rgba(0, 0, 0, 0.4)",
        },
      },
    },
    MuiSkeleton: {
      styleOverrides: {
        root: {
          backgroundColor: "rgba(239, 233, 222, 0.08)",
        },
      },
    },
    MuiTabs: {
      styleOverrides: {
        indicator: {
          backgroundColor: "#E09A3E",
          height: 3,
          borderRadius: 2,
        },
      },
    },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
          textTransform: "none",
          fontWeight: 600,
          "&.Mui-selected": {
            backgroundColor: "rgba(224, 154, 62, 0.14)",
            color: "#E09A3E",
            "&:hover": {
              backgroundColor: "rgba(224, 154, 62, 0.22)",
            },
          },
        },
      },
    },
    MuiSwitch: {
      styleOverrides: {
        switchBase: {
          "&.Mui-checked": {
            color: "#E09A3E",
            "& + .MuiSwitch-track": {
              backgroundColor: "#E09A3E",
              opacity: 0.4,
            },
          },
        },
      },
    },
  },
});
