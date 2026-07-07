const nodeExternals = require('webpack-node-externals');

// Bundle workspace libs (@sahayak/*) into the server build; keep real
// node_modules external. Nest merges this with its default webpack config.
module.exports = (options) => ({
  ...options,
  externals: [
    nodeExternals({
      allowlist: [/^@sahayak\//],
      additionalModuleDirs: ['../../node_modules'],
    }),
  ],
});
