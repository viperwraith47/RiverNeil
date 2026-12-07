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
      default: "#121212",
      paper: "#181818",
    },
    surface: "#181818",
    elevated: "#282828",
    brandDark: "#191414",
    primary: {
      main: "#1db954",
    },
    error: {
      main: "#e91429",
    },
    text: {
      primary: "#ffffff",
      secondary: "#b3b3b3",
    },
    divider: "rgba(255, 255, 255, 0.1)",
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
    body2: {
      fontSize: "0.875rem",
      lineHeight: 1.43,
    },
    caption: {
      fontSize: "0.75rem",
      fontWeight: 400,
      color: "#b3b3b3",
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 9999,
          textTransform: "none",
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        sizeSmall: {
          borderRadius: 4,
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
          color: "#ffffff",
          "& .MuiSlider-thumb": {
            width: 12,
            height: 12,
          },
        },
        rail: {
          opacity: 0.3,
          backgroundColor: "#b3b3b3",
        },
      },
    },
    MuiCard: {
      defaultProps: {
        elevation: 1,
      },
      styleOverrides: {
        root: ({ theme }) => ({
          backgroundColor: theme.palette.surface,
          transition: "box-shadow 200ms cubic-bezier(0.4, 0, 0.2, 1)",
          "&:hover": {
            boxShadow: theme.shadows[4],
          },
        }),
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          "&.Mui-selected": {
            backgroundColor: "rgba(29, 185, 84, 0.15)",
            color: "#1db954",
            "&:hover": {
              backgroundColor: "rgba(29, 185, 84, 0.22)",
            },
          },
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          backgroundColor: "transparent",
          backgroundImage: "none",
          borderRight: "none",
        },
      },
    },
    MuiTooltip: {
      defaultProps: {
        arrow: false,
      },
      styleOverrides: {
        tooltip: {
          backgroundColor: "#282828",
          borderRadius: 4,
          fontSize: "0.75rem",
          padding: "6px 10px",
        },
      },
    },
  },
});
