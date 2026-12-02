/**
 * MIUI / Android 10+ "force dark" repaints light-only apps (dark cards, invisible text).
 * The design is light-only (web panel), so opt out: <item name="android:forceDarkAllowed">false</item> in AppTheme,
 * and use a Light (not DayNight) parent so dark-mode phones never get a black window / launch background.
 */
const { withAndroidStyles } = require("expo/config-plugins");

module.exports = function withNoForceDark(config) {
  return withAndroidStyles(config, (cfg) => {
    const styles = cfg.modResults.resources.style || [];
    const appTheme = styles.find((s) => s.$?.name === "AppTheme");
    if (appTheme) {
      appTheme.$.parent = "Theme.AppCompat.Light.NoActionBar";
      appTheme.item = (appTheme.item || []).filter((i) => i.$?.name !== "android:forceDarkAllowed" && i.$?.name !== "android:windowBackground");
      appTheme.item.push({ $: { name: "android:forceDarkAllowed", "tools:targetApi": "29" }, _: "false" });
      appTheme.item.push({ $: { name: "android:windowBackground" }, _: "@android:color/white" });
    }
    return cfg;
  });
};
