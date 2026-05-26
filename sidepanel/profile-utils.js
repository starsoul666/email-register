(function initProfileUtils(root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.SidepanelProfileUtils = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function createProfileUtils() {
  function mergeGeneratedProfileForReset(currentProfile = {}, generatedProfile = {}) {
    return {
      ...generatedProfile,
      autoFill: currentProfile.autoFill !== false,
      autoContinue: currentProfile.autoContinue !== false
    };
  }

  return {
    mergeGeneratedProfileForReset
  };
});
