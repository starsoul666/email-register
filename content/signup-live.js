const STORAGE_KEY = "signupProfile";
const RUNTIME_KEY = "signupRuntime";
const DOMAIN_SELECTOR = [
  'select[aria-label*="domain" i]',
  'select[name*="domain" i]',
  'select[id*="domain" i]',
  '[aria-label*="domain options" i]'
].join(", ");
const MANAGED_DOMAIN_SWITCH_PATTERNS = [/get a new email address/i];
const EXTERNAL_DOMAIN_SWITCH_PATTERNS = [/use your email instead/i, /use your child'?s existing email/i];
const MICROSOFT_MAIL_DOMAINS = new Set(["outlook.com", "hotmail.com", "live.com"]);
const NEXT_BUTTON_PATTERNS = [/^next$/i, /^continue$/i, /下一步/];
const NEXT_BUTTON_SELECTOR = [
  "#nextButton",
  'button[data-testid="nextButton"]',
  'input[type="submit"]',
  'button[type="submit"]'
].join(", ");
const CONSENT_BUTTON_PATTERNS = [
  /同意并继续/,
  /agree.*continue/i,
  /accept.*continue/i
];
const VERIFICATION_PAGE_PATTERNS = [
  /证明你不是机器人/,
  /verify you are not a robot/i,
  /长按该按钮/,
  /press and hold/i
];
const AUTO_FILL_SOURCES = new Set(["sidepanel", "message", "manual-fill", "header-start", "header-auto-run", "header-reset"]);
const STEP_TRANSITION_DELAY_MIN_MS = 2500;
const STEP_TRANSITION_DELAY_MAX_MS = 6000;
const HUMAN_TYPING_DELAY_MIN_MS = 80;
const HUMAN_TYPING_DELAY_MAX_MS = 220;
const FIELD_PAUSE_DELAY_MIN_MS = 400;
const FIELD_PAUSE_DELAY_MAX_MS = 1200;
const STEP_FIELD_GROUPS = [
  { key: "consent", label: "数据许可确认", fields: [] },
  { key: "username", label: "用户名", fields: ["memberName"] },
  { key: "password", label: "密码", fields: ["password"] },
  { key: "birth", label: "生日", fields: ["countryRegion", "birthMonth", "birthDay", "birthYear"] },
  { key: "name", label: "姓名", fields: ["firstName", "lastName"] }
];

let fillTimer = null;
let isFilling = false;
let lastAutoContinueSignature = "";
let verificationAutomationPaused = false;

const FIELD_CONFIGS = {
  memberName: {
    label: "邮箱/用户名",
    selectors: [
      "#MemberName",
      '[name="MemberName"]',
      'input[autocomplete="username"]',
      'input[type="email"]'
    ],
    labelPatterns: [/new email/i, /email/i, /phone number/i, /someone@example\.com/i]
  },
  password: {
    label: "密码",
    selectors: [
      "#NewPassword",
      '[name="NewPassword"]',
      'input[type="password"]'
    ],
    labelPatterns: [/create password/i, /^password$/i]
  },
  firstName: {
    label: "名",
    selectors: [
      "#FirstName",
      "#firstNameInput",
      '[name="FirstName"]',
      '[name="firstNameInput"]',
      'input[aria-label="First name"]',
      'input[placeholder="First name"]',
      'input[id*="firstName" i]'
    ],
    labelPatterns: [/^first name$/i, /^名字$/, /^名$/]
  },
  lastName: {
    label: "姓",
    selectors: [
      "#LastName",
      "#lastNameInput",
      '[name="LastName"]',
      '[name="lastNameInput"]',
      'input[aria-label="Last name"]',
      'input[placeholder="Last name"]',
      'input[id*="lastName" i]'
    ],
    labelPatterns: [/^last name$/i, /^姓氏$/, /^姓$/]
  },
  countryRegion: {
    label: "国家/地区",
    selectors: [
      "#Country",
      "#CountryCode",
      '[name="Country"]',
      '[name="countryRegion"]',
      '[name="CountryCode"]',
      '[name="country"]',
      'select[aria-label*="country" i]',
      'select[id*="country" i]',
      'select[id*="region" i]'
    ],
    labelPatterns: [/country/i, /region/i, /国家\/地区/, /国家地区/, /国家/, /地区/]
  },
  birthMonth: {
    label: "出生月",
    selectors: [
      "#BirthMonth",
      '[name="BirthMonth"]',
      'select[aria-label="Birth month"]',
      'select[aria-label="月"]'
    ],
    labelPatterns: [/birth month/i, /^month$/i, /^月$/]
  },
  birthDay: {
    label: "出生日",
    selectors: [
      "#BirthDay",
      '[name="BirthDay"]',
      'select[aria-label="Birth day"]',
      'select[aria-label="日"]'
    ],
    labelPatterns: [/birth day/i, /^day$/i, /^日$/]
  },
  birthYear: {
    label: "出生年",
    selectors: [
      "#BirthYear",
      '[name="BirthYear"]',
      'input[aria-label="Birth year"]',
      'input[placeholder="Year"]',
      'input[aria-label="年份"]'
    ],
    labelPatterns: [/birth year/i, /^year$/i, /^年份$/]
  },
  gender: {
    label: "性别",
    selectors: [
      "#Gender",
      '[name="Gender"]',
      'select[aria-label*="gender" i]',
      'input[aria-label*="gender" i]'
    ],
    labelPatterns: [/^gender$/i]
  }
};

const MONTH_ALIASES = new Map([
  ["1", ["1", "01", "jan", "january"]],
  ["2", ["2", "02", "feb", "february"]],
  ["3", ["3", "03", "mar", "march"]],
  ["4", ["4", "04", "apr", "april"]],
  ["5", ["5", "05", "may"]],
  ["6", ["6", "06", "jun", "june"]],
  ["7", ["7", "07", "jul", "july"]],
  ["8", ["8", "08", "aug", "august"]],
  ["9", ["9", "09", "sep", "sept", "september"]],
  ["10", ["10", "oct", "october"]],
  ["11", ["11", "nov", "november"]],
  ["12", ["12", "dec", "december"]]
]);
const COUNTRY_REGION_ALIASES = new Map([
  ["中国", ["china", "people's republic of china", "china mainland", "mainland china", "中国", "中国大陆"]]
]);

function normalizeWhitespace(value = "") {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function sleep(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function randomBetween(min, max) {
  const lower = Math.max(0, Number(min) || 0);
  const upper = Math.max(lower, Number(max) || lower);
  return lower + Math.floor(Math.random() * (upper - lower + 1));
}

function sleepRandom(min, max) {
  return sleep(randomBetween(min, max));
}

function isVisible(element) {
  if (!element || !element.isConnected) return false;
  const style = window.getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  return style.display !== "none"
    && style.visibility !== "hidden"
    && rect.width > 0
    && rect.height > 0;
}

function setNativeValue(element, value) {
  const stringValue = String(value ?? "");
  const prototype = element instanceof HTMLTextAreaElement
    ? HTMLTextAreaElement.prototype
    : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");

  if (descriptor?.set) {
    descriptor.set.call(element, stringValue);
  } else {
    element.value = stringValue;
  }
}

function dispatchInputEvents(element) {
  element.dispatchEvent(new Event("input", { bubbles: true }));
  element.dispatchEvent(new Event("change", { bubbles: true }));
  element.dispatchEvent(new Event("blur", { bubbles: true }));
}

function dispatchKeyboardEvent(element, type, key) {
  element.dispatchEvent(new KeyboardEvent(type, {
    bubbles: true,
    cancelable: true,
    composed: true,
    key
  }));
}

function dispatchBeforeInputEvent(element, data) {
  const event = typeof InputEvent === "function"
    ? new InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      composed: true,
      data,
      inputType: "insertText"
    })
    : new Event("beforeinput", { bubbles: true, cancelable: true, composed: true });
  element.dispatchEvent(event);
}

function dispatchInputTypingEvent(element, data) {
  const event = typeof InputEvent === "function"
    ? new InputEvent("input", {
      bubbles: true,
      composed: true,
      data,
      inputType: "insertText"
    })
    : new Event("input", { bubbles: true, composed: true });
  element.dispatchEvent(event);
}

function isFieldLocked(element) {
  return Boolean(element.disabled || element.readOnly || element.getAttribute("aria-disabled") === "true");
}

function findVisibleBySelectors(selectors = []) {
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (isVisible(element)) {
      return element;
    }
  }
  return null;
}

function findByAssociatedLabel(labelPatterns = []) {
  if (!labelPatterns.length) return null;

  const labels = Array.from(document.querySelectorAll("label"));
  for (const label of labels) {
    const text = normalizeWhitespace(label.textContent).toLowerCase();
    if (!text) continue;
    if (!labelPatterns.some((pattern) => pattern.test(text))) continue;

    const htmlFor = label.getAttribute("for");
    if (htmlFor) {
      const target = document.getElementById(htmlFor);
      if (isVisible(target)) return target;
    }

    const nested = label.querySelector("input, select, textarea");
    if (isVisible(nested)) return nested;
  }

  return null;
}

function findField(config) {
  return findVisibleBySelectors(config.selectors) || findByAssociatedLabel(config.labelPatterns);
}

function normalizeProfile(profile = {}) {
  return {
    memberName: normalizeWhitespace(profile.memberName),
    password: String(profile.password || "").trim(),
    firstName: normalizeWhitespace(profile.firstName),
    lastName: normalizeWhitespace(profile.lastName),
    countryRegion: normalizeWhitespace(profile.countryRegion) || "中国",
    birthMonth: String(profile.birthMonth || "").trim(),
    birthDay: String(profile.birthDay || "").trim(),
    birthYear: String(profile.birthYear || "").trim(),
    gender: normalizeWhitespace(profile.gender).toLowerCase(),
    autoFill: profile.autoFill !== false,
    autoContinue: profile.autoContinue !== false,
    runtimeRunning: profile.runtimeRunning !== false
  };
}

function getMemberNameParts(profile = {}) {
  const raw = normalizeWhitespace(profile.memberName);
  if (!raw) {
    return {
      raw: "",
      localPart: "",
      domain: "",
      isManagedDomain: false
    };
  }

  const atIndex = raw.lastIndexOf("@");
  if (atIndex <= 0 || atIndex === raw.length - 1) {
    return {
      raw,
      localPart: raw,
      domain: "",
      isManagedDomain: false
    };
  }

  const localPart = raw.slice(0, atIndex).trim();
  const domain = raw.slice(atIndex + 1).trim().toLowerCase();
  return {
    raw,
    localPart,
    domain,
    isManagedDomain: MICROSOFT_MAIL_DOMAINS.has(domain)
  };
}

async function getStoredProfile() {
  const stored = await chrome.storage.local.get([STORAGE_KEY, RUNTIME_KEY]);
  return normalizeProfile({
    ...(stored?.[STORAGE_KEY] || {}),
    runtimeRunning: Boolean(stored?.[RUNTIME_KEY]?.running)
  });
}

function getCurrentValue(element) {
  if (element?.getAttribute?.("role") === "combobox") {
    return normalizeWhitespace(
      element.querySelector?.('[data-testid="truncatedSelectedText"]')?.textContent
      || element.getAttribute("value")
      || element.textContent
    );
  }
  return normalizeWhitespace(
    element instanceof HTMLSelectElement
      ? element.value
      : element.value
  );
}

function shouldOverwrite(element, nextValue, force) {
  const currentValue = getCurrentValue(element);
  if (!currentValue) return true;
  if (currentValue === normalizeWhitespace(nextValue)) return false;
  return force;
}

function getMemberNameValue(profile) {
  const parts = getMemberNameParts(profile);
  if (!parts.raw) return "";
  if (parts.domain && isVisible(document.querySelector(DOMAIN_SELECTOR))) {
    return parts.localPart;
  }
  return parts.raw;
}

async function fillTextLikeField(element, value, options) {
  const { force = false, interactive = false } = options || {};
  if (!element || !value || isFieldLocked(element)) return false;
  if (!shouldOverwrite(element, value, force)) return false;
  element.focus();

  const targetValue = String(value ?? "");
  const currentValue = String(element.value ?? "");

  if (currentValue && currentValue !== targetValue) {
    if (!force) return false;
    setNativeValue(element, "");
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    await sleepRandom(HUMAN_TYPING_DELAY_MIN_MS, HUMAN_TYPING_DELAY_MAX_MS);
  }

  for (let index = 0; index < targetValue.length; index += 1) {
    const nextChar = targetValue[index];
    const nextValue = targetValue.slice(0, index + 1);
    dispatchKeyboardEvent(element, "keydown", nextChar);
    dispatchKeyboardEvent(element, "keypress", nextChar);
    dispatchBeforeInputEvent(element, nextChar);
    setNativeValue(element, nextValue);
    dispatchInputTypingEvent(element, nextChar);
    dispatchKeyboardEvent(element, "keyup", nextChar);
    await sleepRandom(HUMAN_TYPING_DELAY_MIN_MS, HUMAN_TYPING_DELAY_MAX_MS);
  }

  element.dispatchEvent(new Event("change", { bubbles: true }));
  if (interactive) {
    await sleepRandom(HUMAN_TYPING_DELAY_MIN_MS, HUMAN_TYPING_DELAY_MAX_MS);
  }
  element.dispatchEvent(new Event("blur", { bubbles: true }));
  return true;
}

function normalizeOptionText(value = "") {
  return normalizeWhitespace(value).toLowerCase();
}

function extractDigits(value = "") {
  const digits = String(value || "").match(/\d+/g);
  return digits ? String(Number(digits.join("")) || "") : "";
}

function getCountryRegionAliases(rawTarget = "") {
  const direct = normalizeOptionText(rawTarget);
  const aliases = (COUNTRY_REGION_ALIASES.get(rawTarget) || [rawTarget]).map(normalizeOptionText);
  return Array.from(new Set([direct, ...aliases].filter(Boolean)));
}

function matchesCountryRegionCandidate(candidate = "", rawTarget = "") {
  const normalizedCandidate = normalizeOptionText(candidate);
  if (!normalizedCandidate) return false;
  return getCountryRegionAliases(rawTarget).some((alias) => (
    normalizedCandidate === alias
    || normalizedCandidate.includes(alias)
    || alias.includes(normalizedCandidate)
  ));
}

function matchesNumericCandidate(candidate = "", rawTarget = "") {
  const targetDigits = String(Number(rawTarget) || "");
  if (!targetDigits) return false;
  return extractDigits(candidate) === targetDigits;
}

function optionMatchesTarget(optionValue, optionText, kind, rawTarget) {
  if (kind === "countryRegion") {
    return matchesCountryRegionCandidate(optionValue, rawTarget)
      || matchesCountryRegionCandidate(optionText, rawTarget);
  }

  if (kind === "birthMonth" || kind === "birthDay") {
    return matchesNumericCandidate(optionValue, rawTarget)
      || matchesNumericCandidate(optionText, rawTarget);
  }

  return normalizeOptionText(optionValue) === normalizeOptionText(rawTarget)
    || normalizeOptionText(optionText) === normalizeOptionText(rawTarget);
}

function selectOption(select, targetValue, kind, options) {
  const { interactive = false } = options || {};
  const selectOptions = Array.from(select.options || []);
  if (!selectOptions.length) return false;

  const rawTarget = String(targetValue || "").trim();
  if (!rawTarget) return false;

  let targetOption = null;

  if (kind === "birthMonth") {
    const aliases = MONTH_ALIASES.get(String(Number(rawTarget) || "")) || [];
    targetOption = selectOptions.find((option) => {
      const byValue = normalizeOptionText(option.value);
      const byText = normalizeOptionText(option.textContent);
      return aliases.includes(byValue) || aliases.includes(byText);
    });
  }

  if (kind === "countryRegion") {
    const aliases = (COUNTRY_REGION_ALIASES.get(rawTarget) || [rawTarget]).map(normalizeOptionText);
    targetOption = selectOptions.find((option) => {
      const byValue = normalizeOptionText(option.value);
      const byText = normalizeOptionText(option.textContent);
      return aliases.includes(byValue) || aliases.includes(byText);
    });
  }

  if (!targetOption) {
    targetOption = selectOptions.find((option) => optionMatchesTarget(option.value, option.textContent, kind, rawTarget));
  }

  if (!targetOption && /^[0-9]+$/.test(rawTarget)) {
    targetOption = selectOptions.find((option) => {
      const byValue = String(Number(option.value) || "");
      const byText = String(Number(normalizeWhitespace(option.textContent)) || "");
      return byValue === rawTarget || byText === rawTarget;
    });
  }

  if (!targetOption) return false;
  const currentValue = normalizeOptionText(select.value || select.selectedOptions?.[0]?.textContent || "");
  const targetMatchValue = normalizeOptionText(targetOption.value || targetOption.textContent || "");
  if (currentValue === targetMatchValue) return false;

  if (interactive) {
    select.focus();
  }
  select.value = targetOption.value;
  dispatchInputEvents(select);
  return true;
}

function getOptionLikeText(element) {
  return normalizeWhitespace([
    element?.querySelector?.('[data-testid="truncatedSelectedText"]')?.textContent,
    element?.textContent,
    element?.getAttribute?.("aria-label"),
    element?.getAttribute?.("data-value"),
    element?.getAttribute?.("value")
  ].filter(Boolean).join(" "));
}

function getVisibleDropdownOptions() {
  return Array.from(
    document.querySelectorAll('[role="option"], [role="listbox"] button, [role="listbox"] [data-value]')
  ).filter((element) => isVisible(element) && !isFieldLocked(element));
}

async function selectFluentComboboxOption(element, targetValue, kind, options) {
  const { interactive = false } = options || {};
  const rawTarget = String(targetValue || "").trim();
  if (!element || !rawTarget || isFieldLocked(element)) return false;
  if (optionMatchesTarget(element.getAttribute("value"), getCurrentValue(element), kind, rawTarget)) {
    return false;
  }

  if (interactive) {
    element.focus();
  }
  element.click();
  await sleep(180);

  const candidates = getVisibleDropdownOptions();
  const targetOption = candidates.find((option) => optionMatchesTarget(
    option.getAttribute?.("value"),
    getOptionLikeText(option),
    kind,
    rawTarget
  ));

  if (!targetOption) {
    document.body.click();
    return false;
  }

  targetOption.click();
  await sleep(180);

  const refreshed = element.id ? document.getElementById(element.id) : element;
  return optionMatchesTarget(refreshed?.getAttribute?.("value"), getCurrentValue(refreshed), kind, rawTarget);
}

function selectGenderValue(select, gender, options) {
  const { force = false, interactive = false } = options || {};
  const map = {
    male: ["male", "m", "man", "boy", "男"],
    female: ["female", "f", "woman", "girl", "女"],
    other: ["other", "x", "non-binary", "nonbinary", "其他"]
  };

  const aliases = map[gender] || [gender];
  const selectOptions = Array.from(select.options || []);
  const target = selectOptions.find((option) => {
    const value = normalizeOptionText(option.value);
    const text = normalizeOptionText(option.textContent);
    return aliases.includes(value) || aliases.includes(text);
  });

  if (!target) return false;
  if (!shouldOverwrite(select, target.value, force)) return false;
  if (interactive) {
    select.focus();
  }
  select.value = target.value;
  dispatchInputEvents(select);
  return true;
}

function getActionText(element) {
  return normalizeWhitespace([
    element?.textContent,
    element?.value,
    element?.getAttribute?.("aria-label"),
    element?.getAttribute?.("title")
  ].filter(Boolean).join(" "));
}

function findActionElement(patterns = []) {
  const candidates = Array.from(
    document.querySelectorAll('a, button, [role="button"], [role="link"], input[type="button"], input[type="submit"]')
  );

  for (const element of candidates) {
    if (!isVisible(element)) continue;
    if (isFieldLocked(element)) continue;
    const text = getActionText(element);
    if (!text) continue;
    if (patterns.some((pattern) => pattern.test(text))) {
      return element;
    }
  }

  return null;
}

function findNextButton() {
  const direct = document.querySelector(NEXT_BUTTON_SELECTOR);
  if (isVisible(direct) && !isFieldLocked(direct)) {
    return direct;
  }

  return findActionElement(NEXT_BUTTON_PATTERNS);
}

function findConsentButton() {
  return findActionElement(CONSENT_BUTTON_PATTERNS);
}

function isConsentPage() {
  const url = new URL(location.href);
  if (url.searchParams.get("lic") === "1" && findConsentButton()) {
    return true;
  }

  const pageText = normalizeWhitespace(document.body?.innerText || "");
  return Boolean(findConsentButton()) && /个人数据导出许可|data export permission|personal data/i.test(pageText);
}

function isVerificationPage() {
  const pageText = normalizeWhitespace(document.body?.innerText || "");
  return VERIFICATION_PAGE_PATTERNS.some((pattern) => pattern.test(pageText));
}

function syncVerificationAutomationState() {
  verificationAutomationPaused = isVerificationPage();
  return verificationAutomationPaused;
}

function getVisibleFieldElement(kind) {
  return findField(FIELD_CONFIGS[kind]);
}

function getFieldElementValue(kind) {
  const element = getVisibleFieldElement(kind);
  if (!element) return "";
  return getCurrentValue(element);
}

function isFieldSatisfied(kind, profile) {
  const element = getVisibleFieldElement(kind);
  if (!element) return false;

  if (kind === "memberName") {
    const value = getFieldElementValue(kind);
    if (!value) return false;
    const member = getMemberNameParts(profile);
    if (member.domain && isVisible(document.querySelector(DOMAIN_SELECTOR))) {
      const domainField = document.querySelector(DOMAIN_SELECTOR);
      if (!(domainField instanceof HTMLSelectElement)) return false;
      const selectedDomain = normalizeOptionText(domainField.value || domainField.selectedOptions?.[0]?.textContent || "");
      return normalizeOptionText(member.localPart) === normalizeOptionText(value)
        && selectedDomain.includes(member.domain);
    }
    return true;
  }

  if (kind === "countryRegion") {
    const targetAliases = (COUNTRY_REGION_ALIASES.get(profile.countryRegion) || [profile.countryRegion]).map(normalizeOptionText);
    const currentValue = normalizeOptionText(getCurrentValue(element));
    return targetAliases.some((alias) => currentValue === alias || currentValue.includes(alias) || alias.includes(currentValue));
  }

  if (kind === "birthMonth") {
    const aliases = MONTH_ALIASES.get(String(Number(profile.birthMonth) || "")) || [];
    if (!aliases.length) return false;
    const currentValue = getCurrentValue(element);
    return aliases.includes(normalizeOptionText(currentValue)) || matchesNumericCandidate(currentValue, profile.birthMonth);
  }

  if (kind === "birthDay") {
    const targetDay = String(Number(profile.birthDay) || "");
    if (!targetDay) return false;
    const currentValue = extractDigits(getCurrentValue(element));
    return currentValue === targetDay;
  }

  if (kind === "birthYear") {
    return getFieldElementValue(kind) === String(profile.birthYear || "").trim();
  }

  return Boolean(getFieldElementValue(kind));
}

function detectCurrentStep(profile) {
  if (isConsentPage()) {
    return {
      key: "consent",
      label: "数据许可确认",
      visibleFields: [],
      actionButton: findConsentButton(),
      completed: Boolean(findConsentButton())
    };
  }

  if (isVerificationPage()) {
    return {
      key: "verification",
      label: "验证码 / 人工确认",
      visibleFields: [],
      actionButton: null,
      completed: false
    };
  }

  for (const group of STEP_FIELD_GROUPS) {
    if (group.key === "consent") continue;
    const visibleFields = group.fields.filter((fieldName) => Boolean(getVisibleFieldElement(fieldName)));
    if (!visibleFields.length) continue;
    return {
      ...group,
      visibleFields,
      completed: visibleFields.every((fieldName) => isFieldSatisfied(fieldName, profile))
    };
  }

  return null;
}

function isBlockingErrorText(text = "") {
  return /error|required|invalid|problem|try another|already has|isn't available|not allowed|didn't work|must have|can't contain|temporary problem/i
    .test(text);
}

function collectVisibleErrors() {
  const selectors = [
    '[role="alert"]',
    '[aria-live="assertive"]',
    '[data-testid*="error" i]',
    '[id*="error" i]'
  ];

  const candidates = Array.from(document.querySelectorAll(selectors.join(", ")));
  const errors = [];

  for (const element of candidates) {
    if (!isVisible(element)) continue;
    const text = normalizeWhitespace(element.textContent);
    if (!text) continue;
    if (!isBlockingErrorText(text)) continue;
    if (!errors.includes(text)) {
      errors.push(text);
    }
  }

  return errors;
}

function hasVisibleBlockingError() {
  return collectVisibleErrors().length > 0;
}

function describeFieldLabel(fieldName) {
  return FIELD_CONFIGS[fieldName]?.label || fieldName;
}

function getStepStatus(profile) {
  const step = detectCurrentStep(profile);
  const errors = collectVisibleErrors();
  const nextButton = findNextButton();

  if (!step) {
    return {
      stepKey: "",
      stepLabel: "",
      completed: false,
      missingFields: [],
      errors,
      canContinue: Boolean(nextButton && !isFieldLocked(nextButton) && !errors.length)
    };
  }

  if (step.key === "consent") {
    return {
      stepKey: step.key,
      stepLabel: step.label,
      completed: false,
      missingFields: [],
      errors,
      canContinue: Boolean(step.actionButton && !isFieldLocked(step.actionButton) && !errors.length)
    };
  }

  if (step.key === "verification") {
    return {
      stepKey: step.key,
      stepLabel: step.label,
      completed: false,
      missingFields: [],
      errors,
      canContinue: false
    };
  }

  const missingFields = step.visibleFields
    .filter((fieldName) => !isFieldSatisfied(fieldName, profile))
    .map(describeFieldLabel);

  return {
    stepKey: step.key,
    stepLabel: step.label,
    completed: missingFields.length === 0,
    missingFields,
    errors,
    canContinue: Boolean(nextButton && !isFieldLocked(nextButton) && missingFields.length === 0 && !errors.length)
  };
}

function buildAutoContinueSignature(step, profile) {
  const values = (step.visibleFields || []).map((fieldName) => `${fieldName}:${getFieldElementValue(fieldName)}`).join("|");
  return [
    location.pathname,
    step.key,
    values,
    getMemberNameParts(profile).domain
  ].join("::");
}

async function maybeAutoContinue(profile, source) {
  if (!profile.autoContinue) {
    return { clicked: false, reason: "Auto continue is disabled." };
  }

  const step = detectCurrentStep(profile);
  if (!step) {
    lastAutoContinueSignature = "";
    return { clicked: false, reason: "No supported step detected." };
  }

  if (!step.completed) {
    lastAutoContinueSignature = "";
    return { clicked: false, reason: `${step.label} step is not complete.` };
  }

  if (hasVisibleBlockingError()) {
    lastAutoContinueSignature = "";
    return { clicked: false, reason: "Visible validation error detected." };
  }

  const actionButton = step.actionButton || findNextButton();
  if (!actionButton) {
    return { clicked: false, reason: `${step.label} action button not found.` };
  }

  if (isFieldLocked(actionButton)) {
    return { clicked: false, reason: `${step.label} action button is disabled.` };
  }

  const signature = buildAutoContinueSignature(step, profile);
  if (source !== "sidepanel" && signature === lastAutoContinueSignature) {
    return { clicked: false, reason: "This step was already auto-continued." };
  }

  lastAutoContinueSignature = signature;
  await sleepRandom(STEP_TRANSITION_DELAY_MIN_MS, STEP_TRANSITION_DELAY_MAX_MS);

  if (syncVerificationAutomationState()) {
    return { clicked: false, reason: "Manual verification detected. Automation is paused." };
  }

  const refreshedButton = step.key === "consent" ? findConsentButton() : findNextButton();
  if (!refreshedButton || isFieldLocked(refreshedButton) || hasVisibleBlockingError()) {
    return { clicked: false, reason: `${step.label} action button is no longer clickable.` };
  }

  refreshedButton.click();
  return { clicked: true, step: step.key, stepLabel: step.label };
}

async function inspectPageState() {
  syncVerificationAutomationState();
  const profile = await getStoredProfile();
  const status = getStepStatus(profile);
  return {
    ready: true,
    href: location.href,
    status
  };
}

async function ensureMemberNameMode(profile) {
  const member = getMemberNameParts(profile);
  if (!member.raw) return false;

  const domainField = document.querySelector(DOMAIN_SELECTOR);
  const hasVisibleDomainField = isVisible(domainField);

  if (member.isManagedDomain && !hasVisibleDomainField) {
    const switchLink = findActionElement(MANAGED_DOMAIN_SWITCH_PATTERNS);
    if (switchLink) {
      switchLink.click();
      await sleep(300);
      return true;
    }
  }

  if (!member.isManagedDomain && member.domain && hasVisibleDomainField) {
    const switchLink = findActionElement(EXTERNAL_DOMAIN_SWITCH_PATTERNS);
    if (switchLink) {
      switchLink.click();
      await sleep(300);
      return true;
    }
  }

  return false;
}

function fillMemberDomain(profile, options) {
  const member = getMemberNameParts(profile);
  if (!member.domain) return false;
  const domainField = document.querySelector(DOMAIN_SELECTOR);
  if (!(domainField instanceof HTMLSelectElement) || !isVisible(domainField)) {
    return false;
  }
  return selectOption(domainField, member.domain, "memberDomain", options);
}

async function fillField(kind, profile, options) {
  const config = FIELD_CONFIGS[kind];
  const element = findField(config);
  if (!element) return false;

  if (kind === "memberName") {
    const filledMember = await fillTextLikeField(element, getMemberNameValue(profile), options);
    const filledDomain = fillMemberDomain(profile, options);
    return filledMember || filledDomain;
  }

  if (kind === "password") {
    return fillTextLikeField(element, profile.password, options);
  }

  if (kind === "firstName") {
    return fillTextLikeField(element, profile.firstName, options);
  }

  if (kind === "lastName") {
    return fillTextLikeField(element, profile.lastName, options);
  }

  if (kind === "birthYear") {
    return fillTextLikeField(element, profile.birthYear, options);
  }

  if (kind === "countryRegion") {
    if (element instanceof HTMLSelectElement) {
      return selectOption(element, profile.countryRegion, kind, options);
    }
    if (element.getAttribute("role") === "combobox") {
      return selectFluentComboboxOption(element, profile.countryRegion, kind, options);
    }
    return false;
  }

  if (kind === "birthMonth" || kind === "birthDay") {
    if (element instanceof HTMLSelectElement) {
      return selectOption(element, profile[kind], kind, options);
    }
    if (element.getAttribute("role") === "combobox") {
      return selectFluentComboboxOption(element, profile[kind], kind, options);
    }
    return false;
  }

  if (kind === "gender") {
    if (!profile.gender) return false;
    if (element instanceof HTMLSelectElement) {
      return selectGenderValue(element, profile.gender, options);
    }
    return fillTextLikeField(element, profile.gender, options);
  }

  return false;
}

async function performFill({ force = false, source = "auto" } = {}) {
  if (isFilling) {
    return { ok: true, filledCount: 0, filledFields: [], message: "Fill already in progress." };
  }

  isFilling = true;

  try {
    if (syncVerificationAutomationState()) {
      const profile = await getStoredProfile();
      const stepStatus = getStepStatus(profile);
      return {
        ok: true,
        filledCount: 0,
        filledFields: [],
        step: stepStatus.stepKey,
        stepLabel: stepStatus.stepLabel,
        missingFields: stepStatus.missingFields,
        errors: stepStatus.errors,
        canContinue: false,
        continued: false,
        continueStep: "",
        continueReason: "Manual verification detected. Automation is paused.",
        message: "已进入人工验证，请在页面中手工长按完成验证。"
      };
    }

    const profile = await getStoredProfile();
    if (!AUTO_FILL_SOURCES.has(String(source || "")) && (!profile.autoFill || !profile.runtimeRunning)) {
      return {
        ok: true,
        filledCount: 0,
        filledFields: [],
        message: !profile.autoFill ? "Auto fill is disabled." : "Automation runtime is stopped."
      };
    }

    await ensureMemberNameMode(profile);

    const fieldOptions = {
      force,
      interactive: ["sidepanel", "message", "manual-fill", "header-start"].includes(source)
        || String(source || "").startsWith("header-start")
    };
    const filledFields = [];
    for (const fieldName of Object.keys(FIELD_CONFIGS)) {
      if (await fillField(fieldName, profile, fieldOptions)) {
        filledFields.push(FIELD_CONFIGS[fieldName].label);
        await sleepRandom(FIELD_PAUSE_DELAY_MIN_MS, FIELD_PAUSE_DELAY_MAX_MS);
      }
    }

    const continueResult = await maybeAutoContinue(profile, source);
    const stepStatus = getStepStatus(profile);

    return {
      ok: true,
      filledCount: filledFields.length,
      filledFields,
      step: stepStatus.stepKey,
      stepLabel: stepStatus.stepLabel,
      missingFields: stepStatus.missingFields,
      errors: stepStatus.errors,
      canContinue: stepStatus.canContinue,
      continued: continueResult.clicked,
      continueStep: continueResult.step || "",
      continueReason: continueResult.reason || "",
      message: continueResult.clicked
        ? `Fields filled and continued from ${continueResult.stepLabel || continueResult.step || "current"} step.`
        : (filledFields.length ? "Fields filled." : "No matching field was filled.")
    };
  } finally {
    isFilling = false;
  }
}

function scheduleAutoFill(reason) {
  clearTimeout(fillTimer);
  if (syncVerificationAutomationState()) {
    return;
  }
  fillTimer = window.setTimeout(() => {
    performFill({ force: false, source: reason }).catch(() => {});
  }, 250);
}

function clearPageStorage() {
  try {
    window.localStorage.clear();
  } catch {}

  try {
    window.sessionStorage.clear();
  } catch {}

  return { ok: true };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "SIGNUP_PING") {
    inspectPageState().then(sendResponse);
    return true;
  }

  if (message?.type === "SIGNUP_FILL") {
    performFill({
      force: Boolean(message?.payload?.force),
      source: message?.payload?.source || "message"
    }).then(sendResponse);
    return true;
  }

  if (message?.type === "CLEAR_PAGE_STORAGE") {
    sendResponse(clearPageStorage());
    return false;
  }

  return false;
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local") return;
  if (!changes?.[STORAGE_KEY] && !changes?.[RUNTIME_KEY]) return;
  scheduleAutoFill("storage");
});

const observer = new MutationObserver(() => {
  scheduleAutoFill("mutation");
});

observer.observe(document.documentElement, {
  childList: true,
  subtree: true
});

window.addEventListener("load", () => scheduleAutoFill("load"), { once: true });
window.addEventListener("pageshow", () => scheduleAutoFill("pageshow"));
scheduleAutoFill("startup");
