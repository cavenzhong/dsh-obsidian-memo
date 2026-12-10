module.exports = {
  hooks: {
    beforePacking(manifest) {
      // The installed package contains no developer commands or build tools.
      delete manifest.scripts
      delete manifest.devDependencies
      return manifest
    },
  },
}
