import React, { forwardRef, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import Txt from "./Txt";
import { fonts, palette } from "../../theme";

/** Labelled form input used by the ported web forms (label text-sm font-semibold, input rounded-xl border-gray-200). */
const Field = forwardRef(function Field({ label, required, hint, error, multiline, style, inputStyle, accent = palette.gray900, right, ...rest }, ref) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={style}>
      {label ? (
        <Txt weight={600} style={styles.label}>
          {label}
          {required ? <Txt weight={600} style={{ color: palette.red500 }}> *</Txt> : null}
        </Txt>
      ) : null}
      <View style={[styles.wrap, multiline && { height: undefined, minHeight: 96, alignItems: "flex-start", paddingVertical: 10 }, { borderColor: error ? palette.red500 : focused ? accent : palette.gray200 }, rest.editable === false && { backgroundColor: palette.gray50 }]}>
        <TextInput
          ref={ref}
          maxFontSizeMultiplier={1.15}
          placeholderTextColor={palette.gray400}
          multiline={multiline}
          textAlignVertical={multiline ? "top" : "center"}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
          }}
          style={[styles.input, multiline && { minHeight: 76 }, inputStyle]}
        />
        {right}
      </View>
      {error ? <Txt weight={500} style={styles.error}>{error}</Txt> : hint ? <Txt style={styles.hint}>{hint}</Txt> : null}
    </View>
  );
});

export default Field;

const styles = StyleSheet.create({
  label: { fontSize: 13, color: palette.gray700, marginBottom: 6 },
  wrap: { flexDirection: "row", alignItems: "center", height: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, backgroundColor: palette.white },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 14, color: palette.gray900, paddingVertical: 0, includeFontPadding: false },
  error: { fontSize: 12, color: palette.red500, marginTop: 4 },
  hint: { fontSize: 11, color: palette.gray500, marginTop: 4 },
});
