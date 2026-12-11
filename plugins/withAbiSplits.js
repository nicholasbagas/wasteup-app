// Config plugin: satu build Gradle menghasilkan APK terpisah per arsitektur CPU
// (bukan satu APK "universal" berisi semua arsitektur), agar file yang diunduh ke HP jauh lebih kecil.
//   app-arm64-v8a-release.apk   → HP Android 64-bit (hampir semua HP sejak ±2017)
//   app-armeabi-v7a-release.apk → HP lama / Android Go 32-bit
// android/ dibuat ulang oleh `expo prebuild`, jadi perubahan dilakukan di sini, bukan di android/ langsung.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// wasteup-abi-splits';

module.exports = function withAbiSplits(config, { abis = ['arm64-v8a', 'armeabi-v7a'] } = {}) {
  return withAppBuildGradle(config, (c) => {
    if (c.modResults.language !== 'groovy') throw new Error('withAbiSplits: build.gradle Groovy diharapkan');
    let src = c.modResults.contents;
    if (!src.includes(MARK)) {
      const block = `\n    ${MARK}\n    splits {\n        abi {\n            enable true\n            reset()\n            include ${abis.map((a) => `'${a}'`).join(', ')}\n            universalApk false\n        }\n    }\n`;
      const i = src.search(/\nandroid\s*\{/);
      if (i < 0) throw new Error('withAbiSplits: blok android { } tidak ditemukan');
      const open = src.indexOf('{', i) + 1;
      src = src.slice(0, open) + block + src.slice(open);
    }
    c.modResults.contents = src;
    return c;
  });
};
