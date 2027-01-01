// GitHub Pages publishes this project below /routine; other deployments remain at the root.
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    baseUrl: process.env.EXPO_PUBLIC_DEPLOY_BASE || '',
  },
});
