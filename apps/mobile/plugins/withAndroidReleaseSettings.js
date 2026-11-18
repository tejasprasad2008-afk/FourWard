const { withGradleProperties } = require('@expo/config-plugins');

function withAndroidReleaseSettings(config) {
  return withGradleProperties(config, (config) => {
    const props = config.modResults;
    const setOrAddProp = (key, value) => {
      const existing = props.find((p) => p.type === 'property' && p.key === key);
      if (existing) {
        existing.value = value;
      } else {
        props.push({ type: 'property', key, value });
      }
    };
    setOrAddProp('android.enableMinifyInReleaseBuilds', 'false');
    setOrAddProp('android.enableShrinkResourcesInReleaseBuilds', 'false');
    return config;
  });
}

module.exports = withAndroidReleaseSettings;
