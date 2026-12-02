import React from "react";
import { StyleSheet, Text } from "react-native";
import { fonts } from "../../theme";

/** Text with Poppins by default (web :root font). weight maps to loaded font files. */
const WEIGHT_TO_FONT = {
  300: fonts.light,
  400: fonts.regular,
  500: fonts.medium,
  600: fonts.semibold,
  700: fonts.bold,
  800: fonts.extrabold,
  900: fonts.black,
  light: fonts.light,
  normal: fonts.regular,
  medium: fonts.medium,
  semibold: fonts.semibold,
  bold: fonts.bold,
  extrabold: fonts.extrabold,
  black: fonts.black,
};

export function fontFor(weight = 400, family = "poppins") {
  if (family === "outfit") {
    const map = { 400: fonts.outfit, 500: fonts.outfitMedium, 600: fonts.outfitSemibold, 700: fonts.outfitBold, 800: fonts.outfitExtrabold, 900: fonts.outfitBlack };
    return map[weight] || map[Math.min(900, Math.max(400, Math.round(Number(weight) / 100) * 100))] || fonts.outfit;
  }
  if (family === "inter") {
    const map = { 400: fonts.inter, 500: fonts.interMedium, 600: fonts.interSemibold, 700: fonts.interBold };
    return map[weight] || fonts.inter;
  }
  return WEIGHT_TO_FONT[weight] || fonts.regular;
}

/** Phone "font size" setting is capped so layouts match the web mobile view (no overflow / overlap at large OS font scale). */
export const MAX_FONT_SCALE = 1.15;

// Poppins has a tall ascent: a lineHeight under ~1.35× fontSize clips the top of the glyphs on Android.
const fixLineHeight = (style) => {
  const flat = StyleSheet.flatten(style);
  if (!flat?.lineHeight || !flat?.fontSize) return null;
  const min = Math.ceil(flat.fontSize * 1.35);
  return flat.lineHeight < min ? { lineHeight: min } : null;
};

export default function Txt({ weight = 400, family = "poppins", style, children, ...rest }) {
  return (
    <Text maxFontSizeMultiplier={MAX_FONT_SCALE} {...rest} style={[{ fontFamily: fontFor(weight, family), color: "#1e1e1e" }, style, fixLineHeight(style)]}>
      {children}
    </Text>
  );
}
