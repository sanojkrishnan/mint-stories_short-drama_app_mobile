const { withAppBuildGradle } = require('expo/config-plugins');

// Replace Expo's default release signing with the project signing policy.
module.exports = function withMintRelease(config) {
  return withAppBuildGradle(config, result => {
    const contents = result.modResults.contents;
    const hook = 'apply from: file("../../mint-release.gradle")';
    if (contents.includes(hook)) return result;
    const updated = contents.replace(/(release\s*\{\s*(?:\/\/[^\n]*\n\s*)*)signingConfig signingConfigs\.debug/, '$1signingConfig null');
    if (updated === contents) throw new Error('Review Android release signing after the Expo upgrade.');
    result.modResults.contents = updated + '\n' + hook + '\n';
    return result;
  });
};
