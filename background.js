const SUPPORTED_HOST_PATTERN = /^https:\/\/signup\.live\.com\//i;
const SIGNUP_URL = "https://signup.live.com/signup";
const SIGNUP_ORIGIN = "https://signup.live.com";

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

async function getReusableSignupTab() {
  const signupTabs = await chrome.tabs.query({ url: ["https://signup.live.com/*"] }).catch(() => []);
  if (!Array.isArray(signupTabs) || !signupTabs.length) {
    return null;
  }

  const activeTab = await getActiveTab();
  if (activeTab?.windowId) {
    const sameWindowTab = signupTabs.find((tab) => tab.windowId === activeTab.windowId);
    if (sameWindowTab) {
      return sameWindowTab;
    }
  }

  return signupTabs[0] || null;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isSupportedUrl(url = "") {
  return SUPPORTED_HOST_PATTERN.test(String(url || ""));
}

async function waitForTabComplete(tabId, timeoutMs = 15000) {
  const existing = await chrome.tabs.get(tabId).catch(() => null);
  if (existing?.status === "complete") {
    return existing;
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(handleUpdated);
      reject(new Error("Timed out while waiting for signup tab to finish loading."));
    }, timeoutMs);

    function handleUpdated(updatedTabId, changeInfo, tab) {
      if (updatedTabId !== tabId) return;
      if (changeInfo.status !== "complete") return;
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(handleUpdated);
      resolve(tab);
    }

    chrome.tabs.onUpdated.addListener(handleUpdated);
  });
}

async function pingActiveSignupTab() {
  const tab = await getActiveTab();
  if (!tab) {
    return { ok: false, supported: false, reason: "No active tab." };
  }

  const supported = isSupportedUrl(tab.url);
  if (!supported) {
    return {
      ok: true,
      supported: false,
      tabId: tab.id,
      url: tab.url || ""
    };
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "SIGNUP_PING" });
    return {
      ok: true,
      supported: true,
      tabId: tab.id,
      url: tab.url || "",
      pageReady: Boolean(response?.ready),
      status: response?.status || null
    };
  } catch (error) {
    return {
      ok: false,
      supported: true,
      tabId: tab.id,
      url: tab.url || "",
      reason: error instanceof Error ? error.message : String(error || "Unknown error")
    };
  }
}

async function fillActiveSignupTab(force = true, source = "sidepanel") {
  const tab = await getActiveTab();
  if (!tab?.id) {
    return { ok: false, reason: "No active tab." };
  }

  if (!isSupportedUrl(tab.url)) {
    return {
      ok: false,
      reason: "Active tab is not signup.live.com.",
      supported: false,
      url: tab.url || ""
    };
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "SIGNUP_FILL",
      payload: {
        force: Boolean(force),
        source: String(source || "sidepanel")
      }
    });

    return {
      ok: true,
      supported: true,
      tabId: tab.id,
      url: tab.url || "",
      result: response || {}
    };
  } catch (error) {
    return {
      ok: false,
      supported: true,
      tabId: tab.id,
      url: tab.url || "",
      reason: error instanceof Error ? error.message : String(error || "Unknown error")
    };
  }
}

async function navigateToSignupPageAndFill(source = "sidepanel") {
  const reusableTab = await getReusableSignupTab();
  const tab = reusableTab?.id
    ? await chrome.tabs.update(reusableTab.id, { url: SIGNUP_URL, active: true })
    : await chrome.tabs.create({ url: SIGNUP_URL, active: true });

  if (!tab?.id) {
    return { ok: false, reason: "Failed to open signup.live.com." };
  }

  await waitForTabComplete(tab.id).catch(() => null);
  await sleep(450);

  try {
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "SIGNUP_FILL",
      payload: {
        force: true,
        source: String(source || "sidepanel")
      }
    });

    return {
      ok: true,
      supported: true,
      navigated: true,
      tabId: tab.id,
      url: SIGNUP_URL,
      result: response || null
    };
  } catch (error) {
    return {
      ok: true,
      supported: true,
      navigated: true,
      tabId: tab.id,
      url: SIGNUP_URL,
      reason: error instanceof Error ? error.message : String(error || "Unknown error"),
      result: null
    };
  }
}

async function clearSignupSiteData() {
  const signupTabs = await chrome.tabs.query({ url: ["https://signup.live.com/*"] }).catch(() => []);
  await Promise.allSettled((signupTabs || []).map((tab) => {
    if (!tab?.id) return Promise.resolve();
    return chrome.tabs.sendMessage(tab.id, { type: "CLEAR_PAGE_STORAGE" });
  }));

  await chrome.browsingData.remove(
    { origins: [SIGNUP_ORIGIN] },
    {
      cookies: true,
      localStorage: true
    }
  );

  return {
    ok: true,
    clearedTabs: Array.isArray(signupTabs) ? signupTabs.length : 0
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PING_ACTIVE_SIGNUP_TAB") {
    pingActiveSignupTab().then(sendResponse);
    return true;
  }

  if (message?.type === "FILL_ACTIVE_SIGNUP_TAB") {
    fillActiveSignupTab(
      message?.payload?.force !== false,
      message?.payload?.source || "sidepanel"
    ).then(sendResponse);
    return true;
  }

  if (message?.type === "OPEN_SIGNUP_PAGE_AND_FILL") {
    navigateToSignupPageAndFill(message?.payload?.source || "sidepanel").then(sendResponse);
    return true;
  }

  if (message?.type === "CLEAR_SIGNUP_SITE_DATA") {
    clearSignupSiteData().then(sendResponse).catch((error) => {
      sendResponse({
        ok: false,
        reason: error instanceof Error ? error.message : String(error || "Unknown error")
      });
    });
    return true;
  }

  return false;
});
