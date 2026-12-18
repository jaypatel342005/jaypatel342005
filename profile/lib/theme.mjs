export const DEFAULT_THEME = {
  light: {
    card: "#FBF3EC",
    border: "#EAD3CC",
    text: "#1E0B0C",
    secondaryText: "#7A5E5A",
    squares: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"]
  },
  dark: {
    card: "#140A0B",
    border: "#2E1A1C",
    text: "#FBF3EC",
    secondaryText: "#A98F8B",
    squares: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"]
  }
};

/**
 * Resolve light/dark palette tokens plus derived 7-step portrait ramps and language swatches.
 */
export function resolveTheme(configTheme = {}, mode = "light") {
  const base = DEFAULT_THEME[mode];
  const custom = configTheme?.[mode] ?? {};
  const squares = Array.isArray(custom.squares) && custom.squares.length >= 5
    ? custom.squares
    : base.squares;

  const palette = {
    mode,
    card: custom.card || base.card,
    border: custom.border || base.border,
    text: custom.text || base.text,
    secondaryText: custom.secondaryText || base.secondaryText,
    squares,
    tileBg: mode === "light" ? "#F7EBE3" : "#1C0E10",
    pillBg: mode === "light" ? "#F3E5DE" : "#221113",
    subtleText: mode === "light" ? "#8E726E" : "#8E7673",
    accent: mode === "light" ? squares[3] : squares[4],
    accentDeep: mode === "light" ? squares[4] : squares[3],
    // 7 shades for portrait mosaic.
    // Light mode index 0..6 goes lightest (skin highlights) -> darkest (hair/shadows).
    // Dark mode index 0..6 is flipped: darkest (hair/shadows) -> brightest (skin highlights),
    // so both modes always read positively as a face.
    portraitShades:
      mode === "light"
        ? ["#F7C6BF", "#F3A89F", "#F08A80", "#E9504D", "#E1141A", "#BA0E14", "#7B070B"]
        : ["#FFA29E", "#FF5A5E", "#E1141A", "#B31218", "#821016", "#5A0D12", "#3B090C"],
    langColors:
      mode === "light"
        ? ["#9A0B10", "#E1141A", "#F08A80", "#D97757", "#B86B63", "#7A5E5A"]
        : ["#FF5A5E", "#E1141A", "#D97757", "#9A1218", "#C46C6A", "#7E6460"]
  };

  return palette;
}
