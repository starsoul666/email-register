const test = require("node:test");
const assert = require("node:assert/strict");

const { mergeGeneratedProfileForReset } = require("../sidepanel/profile-utils.js");

test("mergeGeneratedProfileForReset uses fresh generated account data and keeps current toggles", () => {
  const currentProfile = {
    memberName: "old-account@outlook.com",
    autoFill: false,
    autoContinue: false
  };
  const generatedProfile = {
    rawInput: "邮箱: new-account@outlook.com",
    memberName: "new-account@outlook.com",
    password: "LiveDemo!1234",
    emailType: "outlook.com"
  };

  assert.deepEqual(mergeGeneratedProfileForReset(currentProfile, generatedProfile), {
    rawInput: "邮箱: new-account@outlook.com",
    memberName: "new-account@outlook.com",
    password: "LiveDemo!1234",
    emailType: "outlook.com",
    autoFill: false,
    autoContinue: false
  });
});

test("mergeGeneratedProfileForReset falls back to enabled toggles when current profile has no values", () => {
  const generatedProfile = {
    memberName: "fresh-account@hotmail.com",
    password: "LiveDemo!5678"
  };

  assert.deepEqual(mergeGeneratedProfileForReset({}, generatedProfile), {
    memberName: "fresh-account@hotmail.com",
    password: "LiveDemo!5678",
    autoFill: true,
    autoContinue: true
  });
});
