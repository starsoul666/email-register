const STORAGE_KEY = "signupProfile";
const RUNTIME_KEY = "signupRuntime";
const ACCOUNT_RECORDS_KEY = "signupAccountRecords";
const PANEL_STATE_KEY = "signupPanelState";
const LOG_LEVEL_LABELS = {
  info: "信息",
  ok: "成功",
  warn: "警告",
  error: "错误"
};
const RECORD_STATUS_LABELS = {
  running: "进行中",
  pending: "待确认",
  success: "成功",
  failed: "失败"
};
const SUCCESS_URL_PATTERNS = [
  /^https:\/\/outlook\.live\.com\//i,
  /^https:\/\/account\.microsoft\.com\//i,
  /^https:\/\/privacynotice\.account\.microsoft\.com\//i
];
const STEP_DEFINITIONS = [
  { key: "open", title: "打开注册页", skippable: false },
  { key: "consent", title: "同意数据许可", skippable: false },
  { key: "username", title: "填写邮箱 / 用户名", skippable: false },
  { key: "password", title: "填写密码并继续", skippable: false },
  { key: "birth", title: "填写生日", skippable: false },
  { key: "name", title: "填写姓名", skippable: false },
  { key: "verification", title: "验证码 / 人工确认", skippable: true },
  { key: "review", title: "结果确认", skippable: true }
];
const STEP_INDEX_BY_KEY = Object.fromEntries(STEP_DEFINITIONS.map((step, index) => [step.key, index + 1]));
const STEP_KEYS_FROM_PAGE = new Set(["consent", "username", "password", "name", "birth"]);
const LAST_SIGNUP_FORM_STEP_KEY = "name";
const PRE_REVIEW_STEP_KEY = "verification";
const DEFAULT_PROFILE = {
  rawInput: "",
  emailPrefix: "",
  emailType: "outlook.com",
  memberName: "",
  password: "",
  randomPassword: false,
  fullName: "",
  englishFullName: "",
  firstName: "",
  lastName: "",
  birthDate: "",
  birthYear: "",
  birthMonth: "",
  birthDay: "",
  gender: "",
  autoFill: true,
  autoContinue: true
};
const DEFAULT_RUNTIME = {
  running: false,
  skippedSteps: [],
  updatedAt: ""
};
const DEFAULT_PANEL_STATE = {
  logs: [],
  visitedStepKeys: [],
  lastPageSignature: "",
  page: {
    supported: false,
    status: {}
  }
};
const COMPOUND_SURNAMES = [
  "欧阳", "太史", "端木", "上官", "司马", "东方", "独孤", "南宫", "万俟", "闻人",
  "夏侯", "诸葛", "尉迟", "公羊", "赫连", "澹台", "皇甫", "宗政", "濮阳", "公冶",
  "太叔", "申屠", "公孙", "慕容", "仲孙", "钟离", "长孙", "宇文", "司徒", "鲜于",
  "司空", "闾丘", "子车", "亓官", "司寇", "巫马", "公西", "颛孙", "壤驷", "公良",
  "漆雕", "乐正", "宰父", "谷梁", "拓跋", "夹谷", "轩辕", "令狐", "段干", "百里",
  "呼延", "东郭", "南门", "羊舌", "微生", "公户", "公玉", "公仪", "梁丘", "公仲",
  "公上", "公门", "公山", "公坚", "左丘", "公伯", "西门", "公祖", "第五", "公乘",
  "贯丘", "公皙", "南荣", "东里", "东宫", "仲长", "子书", "子桑", "即墨", "达奚",
  "褚师"
];
const KEY_ALIASES = {
  fullName: ["姓名", "名字", "name", "full_name", "fullName"],
  englishFullName: ["英文姓名", "english_name", "englishFullName", "englishName"],
  firstName: ["名", "英文名", "英文名字", "first_name", "firstName", "givenName", "given_name", "englishFirstName"],
  lastName: ["姓", "英文姓", "last_name", "lastName", "surname", "familyName", "family_name", "englishLastName"],
  birthDate: ["出生日期", "生日", "birthDate", "birth_date", "dob", "dateOfBirth"],
  gender: ["性别", "gender", "sex"],
  memberName: ["邮箱", "邮箱账号", "电子邮箱", "账号", "用户名", "email", "memberName", "username", "account"],
  password: ["邮箱密码", "密码", "password", "pass"]
};
const profileUtils = globalThis.SidepanelProfileUtils || {};
const mergeGeneratedProfileForReset = typeof profileUtils.mergeGeneratedProfileForReset === "function"
  ? profileUtils.mergeGeneratedProfileForReset
  : (currentProfile = {}, generatedProfile = {}) => ({
    ...generatedProfile,
    autoFill: currentProfile.autoFill !== false,
    autoContinue: currentProfile.autoContinue !== false,
    randomPassword: currentProfile.randomPassword === true
  });

const elements = {
  helpPanel: document.getElementById("help-panel"),
  emailPrefix: document.getElementById("email-prefix"),
  emailType: document.getElementById("email-type"),
  globalPassword: document.getElementById("global-password"),
  randomPassword: document.getElementById("random-password"),
  profileSectionBody: document.getElementById("profile-section-body"),
  rawInput: document.getElementById("raw-input"),
  pageStatus: document.getElementById("page-status"),
  runtimeBadge: document.getElementById("runtime-badge"),
  profileForm: document.getElementById("profile-form"),
  namePreview: document.getElementById("name-preview"),
  statusText: document.getElementById("status-text"),
  stepsList: document.getElementById("steps-list"),
  stepsProgress: document.getElementById("steps-progress"),
  logArea: document.getElementById("log-area"),
  btnToggleHelp: document.getElementById("btn-toggle-help"),
  btnTogglePassword: document.getElementById("btn-toggle-password"),
  btnToggleProfile: document.getElementById("btn-toggle-profile"),
  btnToggleRecords: document.getElementById("btn-toggle-records"),
  btnGenerateData: document.getElementById("btn-generate-data"),
  btnParseRaw: document.getElementById("btn-parse-raw"),
  btnStart: document.getElementById("btn-start"),
  btnStop: document.getElementById("btn-stop"),
  btnReset: document.getElementById("btn-reset"),
  btnClearLog: document.getElementById("btn-clear-log"),
  recordsOverlay: document.getElementById("records-overlay"),
  recordsList: document.getElementById("records-list"),
  recordsCount: document.getElementById("records-count"),
  recordsStatTotal: document.getElementById("records-stat-total"),
  recordsStatRunning: document.getElementById("records-stat-running"),
  recordsStatSuccess: document.getElementById("records-stat-success"),
  recordsStatFailed: document.getElementById("records-stat-failed"),
  recordsStatPending: document.getElementById("records-stat-pending"),
  btnCloseRecords: document.getElementById("btn-close-records"),
  btnClearRecords: document.getElementById("btn-clear-records"),
  btnExportRecords: document.getElementById("btn-export-records"),
  resetConfirmModal: document.getElementById("reset-confirm-modal"),
  resetConfirmMessage: document.getElementById("reset-confirm-message"),
  btnResetConfirmClose: document.getElementById("btn-reset-confirm-close"),
  btnResetConfirmCancel: document.getElementById("btn-reset-confirm-cancel"),
  btnResetConfirmSubmit: document.getElementById("btn-reset-confirm-submit")
};

const panelState = {
  profile: { ...DEFAULT_PROFILE },
  runtime: { ...DEFAULT_RUNTIME },
  page: {
    supported: false,
    status: {}
  },
  logs: [],
  accountRecords: [],
  lastPageSignature: "",
  visitedStepKeys: new Set()
};

let syncingPassword = false;
let isPasswordVisible = false;
let isProfileExpanded = false;
let isRecordsExpanded = false;
let isStartActionInFlight = false;
let resetConfirmResolver = null;

const TEST_SURNAMES = ["张", "李", "王", "刘", "陈", "杨", "黄", "赵", "周", "吴", "徐", "孙"];
const TEST_GIVEN_NAMES = [
  "晨曦", "子涵", "宇轩", "梓萌", "佳宁", "嘉豪", "思远", "可欣", "浩然", "雨桐", "泽宇", "欣怡"
];
const TEST_GENDERS = ["male", "female"];
const TEST_ENGLISH_LAST_NAMES = ["Smith", "Johnson", "Brown", "Taylor", "Wilson", "Davis", "Miller", "Moore", "Clark", "Walker"];
const TEST_ENGLISH_FIRST_NAMES = {
  male: ["James", "Liam", "Noah", "Ethan", "Lucas", "Mason", "Henry", "Logan", "Leo", "Owen"],
  female: ["Emma", "Olivia", "Sophia", "Ava", "Mia", "Chloe", "Lily", "Grace", "Ella", "Zoe"],
  other: ["Alex", "Jordan", "Taylor", "Casey", "Morgan"]
};

function normalizeWhitespace(value = "") {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalizeEmailType(value = "") {
  const raw = normalizeWhitespace(value).toLowerCase();
  return raw === "hotmail.com" ? "hotmail.com" : "outlook.com";
}

function normalizeEmailPrefix(value = "") {
  return normalizeWhitespace(value).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = String(text || "");
  return div.innerHTML;
}

function normalizeRecordStatus(value = "") {
  const status = String(value || "").trim().toLowerCase();
  if (status === "success" || status === "failed" || status === "running") {
    return status;
  }
  return "pending";
}

function getAccountRecordId(memberName = "") {
  return normalizeWhitespace(memberName).toLowerCase();
}

function normalizeAccountRecord(record = {}) {
  const memberName = normalizeWhitespace(record.memberName);
  if (!memberName) return null;

  return {
    id: record.id || getAccountRecordId(memberName),
    memberName,
    password: String(record.password || "").trim(),
    status: normalizeRecordStatus(record.status),
    lastMessage: normalizeWhitespace(record.lastMessage),
    createdAt: record.createdAt || record.updatedAt || new Date().toISOString(),
    updatedAt: record.updatedAt || new Date().toISOString()
  };
}

function normalizeAccountRecords(records = []) {
  if (!Array.isArray(records)) return [];
  return records
    .map(normalizeAccountRecord)
    .filter(Boolean)
    .sort((left, right) => String(right.updatedAt || "").localeCompare(String(left.updatedAt || "")));
}

function isLikelySuccessUrl(url = "") {
  return SUCCESS_URL_PATTERNS.some((pattern) => pattern.test(String(url || "").trim()));
}

function normalizeRuntime(runtime = {}) {
  const skippedSteps = Array.isArray(runtime.skippedSteps)
    ? runtime.skippedSteps.filter((key) => STEP_DEFINITIONS.some((step) => step.key === key))
    : [];

  return {
    running: Boolean(runtime.running),
    skippedSteps,
    updatedAt: runtime.updatedAt || ""
  };
}

function normalizeLogEntry(entry = {}) {
  const level = String(entry.level || "info").trim().toLowerCase();
  return {
    level: LOG_LEVEL_LABELS[level] ? level : "info",
    step: Math.floor(Number(entry.step) || 0),
    message: String(entry.message || "").trim(),
    timestamp: entry.timestamp || new Date().toISOString()
  };
}

function normalizeLogs(logs = []) {
  if (!Array.isArray(logs)) return [];
  return logs
    .map(normalizeLogEntry)
    .filter((entry) => entry.message)
    .slice(-200);
}

function normalizePanelState(state = {}) {
  const visitedStepKeys = Array.isArray(state.visitedStepKeys)
    ? state.visitedStepKeys.filter((key) => STEP_DEFINITIONS.some((step) => step.key === key))
    : [];

  return {
    logs: normalizeLogs(state.logs),
    visitedStepKeys,
    lastPageSignature: String(state.lastPageSignature || ""),
    page: {
      supported: Boolean(state.page?.supported),
      status: state.page?.status && typeof state.page.status === "object" ? state.page.status : {}
    }
  };
}

function splitFullName(fullName = "") {
  const clean = normalizeWhitespace(fullName);
  if (!clean) {
    return { firstName: "", lastName: "" };
  }

  if (/\s/.test(clean)) {
    const parts = clean.split(/\s+/);
    return {
      firstName: parts[0] || "",
      lastName: parts.slice(1).join(" ")
    };
  }

  if (/^[\u3400-\u9fff·]{2,8}$/.test(clean)) {
    const compound = COMPOUND_SURNAMES.find((item) => clean.startsWith(item));
    const familyName = compound || clean.slice(0, 1);
    return {
      firstName: clean.slice(familyName.length) || clean,
      lastName: familyName
    };
  }

  return { firstName: clean, lastName: "" };
}

function normalizeGender(value = "") {
  const raw = normalizeWhitespace(value).toLowerCase();
  if (!raw) return "";
  if (["男", "male", "m", "man", "boy"].includes(raw)) return "male";
  if (["女", "female", "f", "woman", "girl"].includes(raw)) return "female";
  if (["其他", "other", "x", "non-binary", "nonbinary"].includes(raw)) return "other";
  return raw;
}

function parseBirthDate(value = "") {
  const raw = normalizeWhitespace(value);
  if (!raw) {
    return { birthDate: "", birthYear: "", birthMonth: "", birthDay: "" };
  }

  const chinese = raw.match(/^(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?$/);
  if (chinese) {
    return formatBirthParts(chinese[1], chinese[2], chinese[3]);
  }

  const parts = raw.split(/[-/.]/).map((item) => item.trim()).filter(Boolean);
  if (parts.length === 3) {
    if (parts[0].length === 4) {
      return formatBirthParts(parts[0], parts[1], parts[2]);
    }
    if (parts[2].length === 4) {
      return formatBirthParts(parts[2], parts[0], parts[1]);
    }
  }

  return { birthDate: raw, birthYear: "", birthMonth: "", birthDay: "" };
}

function formatBirthParts(year, month, day) {
  const birthYear = String(Number(year) || "").trim();
  const birthMonth = String(Number(month) || "").trim();
  const birthDay = String(Number(day) || "").trim();
  const birthDate = birthYear && birthMonth && birthDay
    ? `${birthYear}-${birthMonth.padStart(2, "0")}-${birthDay.padStart(2, "0")}`
    : "";

  return { birthDate, birthYear, birthMonth, birthDay };
}

function extractRecordFromRaw(rawText = "") {
  const text = String(rawText || "").trim();
  if (!text) return {};

  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) {
      return parsed[0] && typeof parsed[0] === "object" ? parsed[0] : {};
    }
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    const result = {};
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^\s*([^:=：]+?)\s*[:=：]\s*(.+?)\s*$/);
      if (!match) continue;
      result[match[1].trim()] = match[2].trim();
    }
    return result;
  }
}

function mapRecordToProfile(rawRecord = {}) {
  const profile = {};
  for (const [targetKey, aliases] of Object.entries(KEY_ALIASES)) {
    for (const alias of aliases) {
      if (rawRecord[alias] !== undefined && rawRecord[alias] !== null) {
        profile[targetKey] = String(rawRecord[alias]);
        break;
      }
    }
  }
  return profile;
}

function collectFormProfile() {
  const formData = new FormData(elements.profileForm);
  const fullName = normalizeWhitespace(formData.get("fullName"));
  const directFirstName = normalizeWhitespace(formData.get("firstName"));
  const directLastName = normalizeWhitespace(formData.get("lastName"));
  const derived = splitFullName(fullName);
  const birth = parseBirthDate(formData.get("birthDate"));
  const password = String(elements.globalPassword.value || formData.get("password") || "").trim();

  return {
    rawInput: elements.rawInput.value || "",
    emailPrefix: normalizeEmailPrefix(elements.emailPrefix.value),
    emailType: normalizeEmailType(elements.emailType.value),
    memberName: normalizeWhitespace(formData.get("memberName")),
    password,
    fullName,
    firstName: directFirstName || derived.firstName,
    lastName: directLastName || derived.lastName,
    birthDate: birth.birthDate,
    birthYear: birth.birthYear,
    birthMonth: birth.birthMonth,
    birthDay: birth.birthDay,
    gender: normalizeGender(formData.get("gender")),
    autoFill: document.getElementById("auto-fill").checked,
    autoContinue: document.getElementById("auto-continue").checked,
    randomPassword: elements.randomPassword.checked,
    updatedAt: new Date().toISOString()
  };
}

function buildResolvedProfile() {
  const formProfile = collectFormProfile();
  const rawRecord = extractRecordFromRaw(formProfile.rawInput);
  const mappedProfile = mapRecordToProfile(rawRecord);
  const next = {
    ...formProfile,
    ...mappedProfile
  };

  if (mappedProfile.fullName && (!mappedProfile.firstName || !mappedProfile.lastName)) {
    const derived = splitFullName(mappedProfile.fullName);
    if (!mappedProfile.firstName) next.firstName = derived.firstName;
    if (!mappedProfile.lastName) next.lastName = derived.lastName;
  }

  if (mappedProfile.englishFullName && (!mappedProfile.firstName || !mappedProfile.lastName)) {
    const derived = splitFullName(mappedProfile.englishFullName);
    if (!mappedProfile.firstName) next.firstName = derived.firstName;
    if (!mappedProfile.lastName) next.lastName = derived.lastName;
  }

  if (mappedProfile.birthDate) {
    Object.assign(next, parseBirthDate(mappedProfile.birthDate));
  }

  if (mappedProfile.gender !== undefined) {
    next.gender = normalizeGender(mappedProfile.gender);
  }

  next.memberName = normalizeWhitespace(next.memberName);
  next.password = String(next.password || "").trim();
  next.fullName = normalizeWhitespace(next.fullName);
  next.englishFullName = normalizeWhitespace(next.englishFullName);
  next.firstName = normalizeWhitespace(next.firstName);
  next.lastName = normalizeWhitespace(next.lastName);
  next.birthDate = next.birthDate || "";
  next.birthYear = String(next.birthYear || "").trim();
  next.birthMonth = String(next.birthMonth || "").trim();
  next.birthDay = String(next.birthDay || "").trim();

  return next;
}

function applyProfileToForm(profile = {}) {
  const next = { ...DEFAULT_PROFILE, ...profile };
  elements.rawInput.value = next.rawInput || "";
  elements.emailPrefix.value = next.emailPrefix || "";
  elements.emailType.value = normalizeEmailType(next.emailType);
  elements.globalPassword.value = next.password || "";
  elements.randomPassword.checked = next.randomPassword === true;
  document.getElementById("member-name").value = next.memberName || "";
  document.getElementById("password").value = next.password || "";
  document.getElementById("full-name").value = next.fullName || "";
  document.getElementById("first-name").value = next.firstName || "";
  document.getElementById("last-name").value = next.lastName || "";
  document.getElementById("birth-date").value = next.birthDate || "";
  document.getElementById("gender").value = next.gender || "";
  document.getElementById("auto-fill").checked = next.autoFill !== false;
  document.getElementById("auto-continue").checked = next.autoContinue !== false;
  panelState.profile = next;
  updateNamePreview();
}

function syncPasswordFields(source) {
  if (syncingPassword) return;
  syncingPassword = true;

  if (source === "global") {
    document.getElementById("password").value = elements.globalPassword.value;
  } else {
    elements.globalPassword.value = document.getElementById("password").value;
  }

  syncingPassword = false;
}

function updatePasswordVisibility() {
  const type = isPasswordVisible ? "text" : "password";
  elements.globalPassword.type = type;
  document.getElementById("password").type = type;
  elements.btnTogglePassword.classList.toggle("is-visible", isPasswordVisible);
  elements.btnTogglePassword.setAttribute("aria-label", isPasswordVisible ? "隐藏密码" : "显示密码");
  elements.btnTogglePassword.title = isPasswordVisible ? "隐藏密码" : "显示密码";
}

function togglePasswordVisibility() {
  isPasswordVisible = !isPasswordVisible;
  updatePasswordVisibility();
}

function updateNamePreview() {
  const fullName = document.getElementById("full-name").value;
  const firstName = document.getElementById("first-name").value;
  const lastName = document.getElementById("last-name").value;
  const derived = splitFullName(fullName);
  const previewFirst = normalizeWhitespace(firstName) || derived.firstName;
  const previewLast = normalizeWhitespace(lastName) || derived.lastName;
  elements.namePreview.textContent = previewFirst || previewLast
    ? `预计填写英文名：${previewFirst || "未识别"} / ${previewLast || "未识别"}`
    : "";
}

function updateProfileSectionUi() {
  elements.profileSectionBody.hidden = !isProfileExpanded;
  elements.btnToggleProfile.textContent = isProfileExpanded ? "收起" : "展开";
}

function toggleProfileSection() {
  isProfileExpanded = !isProfileExpanded;
  updateProfileSectionUi();
}

function formatRecordTime(timestamp = "") {
  if (!timestamp) return "--";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "--";
  return date.toLocaleString("zh-CN", { hour12: false });
}

function formatRecordMetaTime(timestamp = "") {
  if (!timestamp) return "--";
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "--";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");
  return `${month}-${day} ${hour}:${minute}`;
}

function getAccountRecordStats(records = []) {
  return records.reduce((stats, record) => {
    stats.total += 1;
    if (record.status === "running") stats.running += 1;
    else if (record.status === "success") stats.success += 1;
    else if (record.status === "failed") stats.failed += 1;
    else stats.pending += 1;
    return stats;
  }, {
    total: 0,
    running: 0,
    success: 0,
    failed: 0,
    pending: 0
  });
}

function renderAccountRecords() {
  const records = panelState.accountRecords;
  const stats = getAccountRecordStats(records);
  const latestUpdatedAt = records[0]?.updatedAt || "";
  elements.recordsCount.textContent = records.length
    ? `共 ${records.length} 条，最近更新于 ${formatRecordMetaTime(latestUpdatedAt)}`
    : "暂无账号记录";
  elements.recordsStatTotal.textContent = `${stats.total} 总`;
  elements.recordsStatRunning.textContent = `${stats.running} 运行`;
  elements.recordsStatSuccess.textContent = `${stats.success} 成`;
  elements.recordsStatFailed.textContent = `${stats.failed} 失`;
  elements.recordsStatPending.textContent = `${stats.pending} 待`;

  if (!records.length) {
    elements.recordsList.innerHTML = '<div class="records-empty">暂无账号记录</div>';
    return;
  }

  elements.recordsList.innerHTML = records.map((record) => `
    <article class="record-row">
      <div class="record-row-top">
        <div class="record-email-wrap">
          <span class="record-email" title="${escapeHtml(record.memberName)}">${escapeHtml(record.memberName)}</span>
          <button class="record-email-copy" type="button" data-copy-email="${escapeHtml(record.memberName)}" title="复制邮箱" aria-label="复制邮箱">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
          </button>
        </div>
        <div class="record-row-side">
          <span class="record-status record-status-${escapeHtml(record.status)}">${escapeHtml(RECORD_STATUS_LABELS[record.status] || "待确认")}</span>
          <span class="record-time">${escapeHtml(formatRecordMetaTime(record.updatedAt))}</span>
        </div>
      </div>
      ${record.lastMessage ? `<div class="record-message">${escapeHtml(record.lastMessage)}</div>` : ""}
      <div class="record-row-meta">
        <span class="record-password" title="${escapeHtml(record.password || "--")}">密码：${escapeHtml(record.password || "--")}</span>
      </div>
    </article>
  `).join("");

  elements.recordsList.querySelectorAll("[data-copy-email]").forEach((button) => {
    button.addEventListener("click", () => {
      const email = String(button.getAttribute("data-copy-email") || "");
      if (!email) return;
      navigator.clipboard.writeText(email).then(() => {
        button.classList.add("copied");
        button.title = "已复制";
        setStatus("已复制邮箱到剪贴板");
        setTimeout(() => {
          button.classList.remove("copied");
          button.title = "复制邮箱";
        }, 1500);
      }).catch(() => {});
    });
  });
}

function updateRecordsPanelUi() {
  elements.recordsOverlay.hidden = !isRecordsExpanded;
  elements.btnToggleRecords.textContent = isRecordsExpanded ? "收起记录" : "记录";
}

function toggleRecordsPanel() {
  isRecordsExpanded = !isRecordsExpanded;
  updateRecordsPanelUi();
}

async function saveAccountRecords() {
  panelState.accountRecords = normalizeAccountRecords(panelState.accountRecords);
  renderAccountRecords();
  await chrome.storage.local.set({ [ACCOUNT_RECORDS_KEY]: panelState.accountRecords });
}

async function savePanelState() {
  await chrome.storage.local.set({
    [PANEL_STATE_KEY]: {
      logs: panelState.logs,
      visitedStepKeys: Array.from(panelState.visitedStepKeys),
      lastPageSignature: panelState.lastPageSignature,
      page: panelState.page
    }
  });
}

async function clearAccountRecords() {
  panelState.accountRecords = [];
  renderAccountRecords();
  await chrome.storage.local.set({ [ACCOUNT_RECORDS_KEY]: [] });
  appendLog({ level: "info", message: "账号记录已清理。" });
}

function exportAccountRecords() {
  const records = panelState.accountRecords;
  if (!records.length) {
    setStatus("暂无账号记录可导出。", "warn");
    appendLog({ level: "warn", message: "导出失败：暂无账号记录。" });
    return;
  }

  const lines = records.map((record) => `${record.memberName}----${record.password || ""}`);
  const text = lines.join("\n");

  navigator.clipboard.writeText(text).then(() => {
    setStatus(`已导出 ${records.length} 条账号记录到剪贴板。`);
    appendLog({ level: "ok", message: `已导出 ${records.length} 条账号记录到剪贴板，格式：邮箱----密码` });
  }).catch(() => {
    setStatus("复制到剪贴板失败，请重试。", "error");
    appendLog({ level: "error", message: "导出失败：无法复制到剪贴板。" });
  });
}

async function upsertAccountRecord(record = {}) {
  const normalized = normalizeAccountRecord(record);
  if (!normalized) return null;

  const index = panelState.accountRecords.findIndex((item) => item.id === normalized.id);
  if (index >= 0) {
    const current = panelState.accountRecords[index];
    panelState.accountRecords[index] = normalizeAccountRecord({
      ...current,
      ...normalized,
      createdAt: current.createdAt || normalized.createdAt,
      updatedAt: normalized.updatedAt || new Date().toISOString()
    });
  } else {
    panelState.accountRecords.unshift(normalized);
  }

  if (panelState.accountRecords.length > 200) {
    panelState.accountRecords = panelState.accountRecords.slice(0, 200);
  }

  await saveAccountRecords();
  return normalized;
}

function getCurrentAccountRecordPayload() {
  const profile = panelState.profile?.memberName ? panelState.profile : collectFormProfile();
  const memberName = normalizeWhitespace(profile.memberName);
  if (!memberName) return null;

  return {
    memberName,
    password: String(profile.password || "").trim()
  };
}

async function updateCurrentAccountRecord(status, lastMessage = "") {
  const payload = getCurrentAccountRecordPayload();
  if (!payload) return null;
  return upsertAccountRecord({
    ...payload,
    status,
    lastMessage,
    updatedAt: new Date().toISOString()
  });
}

async function saveProfile(showMessage = true) {
  const profile = buildResolvedProfile();
  applyProfileToForm(profile);
  panelState.profile = profile;
  await chrome.storage.local.set({ [STORAGE_KEY]: profile });
  if (showMessage) {
    setStatus("资料已保存。");
    appendLog({ level: "ok", message: "资料已保存到本地面板配置。" });
  }
  return profile;
}

async function saveRuntime(partialRuntime = {}) {
  panelState.runtime = normalizeRuntime({
    ...panelState.runtime,
    ...partialRuntime,
    updatedAt: new Date().toISOString()
  });
  await chrome.storage.local.set({ [RUNTIME_KEY]: panelState.runtime });
  updateRuntimeUi();
  renderSteps();
  return panelState.runtime;
}

function renderLogs() {
  elements.logArea.innerHTML = "";
  for (const entry of panelState.logs) {
    const time = new Date(entry.timestamp).toLocaleTimeString("zh-CN", { hour12: false });
    const level = String(entry.level || "info").trim().toLowerCase();
    const levelLabel = LOG_LEVEL_LABELS[level] || level.toUpperCase();
    const step = Math.floor(Number(entry.step) || 0);
    const line = document.createElement("div");
    line.className = `log-line log-${level}`;

    let html = `<span class="log-time">${time}</span>`;
    html += ` <span class="log-level log-level-${level}">${escapeHtml(levelLabel)}</span>`;
    if (step > 0) {
      html += ` <span class="log-step-tag">步${step}</span>`;
    }
    html += ` <span class="log-msg">${escapeHtml(entry.message || "")}</span>`;

    line.innerHTML = html;
    elements.logArea.appendChild(line);
  }
  elements.logArea.scrollTop = elements.logArea.scrollHeight;
}

function setStatus(message, tone = "idle") {
  elements.statusText.textContent = message;
  elements.statusText.dataset.tone = tone;
}

function setPageStatus(message, tone = "idle") {
  elements.pageStatus.textContent = message;
  elements.pageStatus.className = `status-pill status-${tone}`;
}

function updateRuntimeUi() {
  elements.runtimeBadge.textContent = panelState.runtime.running ? "运行中" : "已停止";
  elements.runtimeBadge.className = `runtime-badge ${panelState.runtime.running ? "runtime-running" : "runtime-stopped"}`;
  elements.btnStart.disabled = isStartActionInFlight;
  elements.btnStop.disabled = !panelState.runtime.running;
}

function getStepNumber(stepKey = "") {
  return STEP_INDEX_BY_KEY[stepKey] || 0;
}

function formatPageDiagnostics(status = {}) {
  const parts = [];
  if (status.stepLabel) {
    parts.push(`步骤：${status.stepLabel}`);
  }
  if (Array.isArray(status.missingFields) && status.missingFields.length) {
    parts.push(`缺少：${status.missingFields.join("、")}`);
  }
  if (Array.isArray(status.errors) && status.errors.length) {
    parts.push(`错误：${status.errors[0]}`);
  }
  return parts.join("｜");
}

function getCurrentStepIndex() {
  const stepKey = getEffectiveCurrentStepKey();
  if (stepKey && STEP_INDEX_BY_KEY[stepKey]) {
    return STEP_INDEX_BY_KEY[stepKey];
  }

  if (panelState.page.supported) {
    const visitedIndexes = Array.from(panelState.visitedStepKeys)
      .map((key) => STEP_INDEX_BY_KEY[key] || 0)
      .filter((value) => value > 0);
    return visitedIndexes.length ? Math.max(...visitedIndexes) : 1;
  }

  return 0;
}

function findNextStepKey(stepKey = "") {
  const currentIndex = STEP_DEFINITIONS.findIndex((step) => step.key === stepKey);
  if (currentIndex < 0) return "";
  for (let index = currentIndex + 1; index < STEP_DEFINITIONS.length; index += 1) {
    const candidate = STEP_DEFINITIONS[index];
    if (!panelState.runtime.skippedSteps.includes(candidate.key)) {
      return candidate.key;
    }
  }
  return "";
}

function getFallbackCurrentStepKey() {
  for (const step of STEP_DEFINITIONS) {
    if (step.key === "review") {
      continue;
    }
    if (panelState.runtime.skippedSteps.includes(step.key)) {
      continue;
    }
    if (step.key === "open" && panelState.visitedStepKeys.has("open")) {
      continue;
    }
    if (STEP_KEYS_FROM_PAGE.has(step.key) && panelState.visitedStepKeys.has(step.key)) {
      continue;
    }
    return step.key;
  }
  return "";
}

function getEffectiveCurrentStepKey() {
  const rawStepKey = String(panelState.page.status?.stepKey || "").trim();
  if (!rawStepKey) {
    return getFallbackCurrentStepKey();
  }

  return rawStepKey;
}

function getCurrentAccountRecord() {
  const memberName = normalizeWhitespace(panelState.profile?.memberName);
  if (!memberName) return null;
  return panelState.accountRecords.find((record) => record.id === getAccountRecordId(memberName)) || null;
}

function closeResetConfirmModal(confirmed = false) {
  elements.resetConfirmModal.hidden = true;
  if (resetConfirmResolver) {
    resetConfirmResolver(Boolean(confirmed));
    resetConfirmResolver = null;
  }
}

function openResetConfirmModal() {
  if (resetConfirmResolver) {
    closeResetConfirmModal(false);
  }
  elements.resetConfirmMessage.textContent = "确认重置流程吗？当前流程进度会被清空，并重新生成一组测试资料。";
  elements.resetConfirmModal.hidden = false;
  return new Promise((resolve) => {
    resetConfirmResolver = resolve;
  });
}

function deriveStepStatus(step) {
  const rawCurrentStepKey = String(panelState.page.status?.stepKey || "").trim();
  const currentStepKey = getEffectiveCurrentStepKey();
  const currentIndex = getCurrentStepIndex();
  const stepIndex = getStepNumber(step.key);
  const skipped = panelState.runtime.skippedSteps.includes(step.key);
  const hasErrors = Array.isArray(panelState.page.status?.errors) && panelState.page.status.errors.length > 0;
  const currentRecord = getCurrentAccountRecord();

  if (skipped) {
    return "skipped";
  }

  if (step.key === "open") {
    if (panelState.visitedStepKeys.has("open")) return "completed";
    return panelState.runtime.running ? "running" : "pending";
  }

  if (step.key === "review") {
    if (currentRecord?.status === "success") return "completed";
    if (currentRecord?.status === "failed") return "failed";
    if (panelState.runtime.running && currentIndex >= STEP_INDEX_BY_KEY[PRE_REVIEW_STEP_KEY]) return "running";
    if (!panelState.runtime.running && currentIndex >= STEP_INDEX_BY_KEY[PRE_REVIEW_STEP_KEY]) return "stopped";
    return "pending";
  }

  if (currentStepKey === step.key) {
    if (hasErrors) return "failed";
    if (rawCurrentStepKey === step.key) {
      return panelState.runtime.running ? "running" : "stopped";
    }
    return panelState.runtime.running ? "running" : "pending";
  }

  if (rawCurrentStepKey === step.key && currentStepKey && currentStepKey !== rawCurrentStepKey) {
    return "skipped";
  }

  if (panelState.visitedStepKeys.has(step.key) && step.key !== currentStepKey) {
    return "completed";
  }

  if (currentIndex > stepIndex && panelState.page.supported) {
    if (step.skippable && !panelState.visitedStepKeys.has(step.key) && step.key !== "review") {
      return "skipped";
    }
    return "completed";
  }

  return "pending";
}

function getStepStatusMeta(status = "") {
  if (status === "completed") {
    return { label: "✓", className: "is-completed", title: "执行成功" };
  }
  if (status === "skipped") {
    return { label: "跳", className: "is-skipped", title: "已跳过" };
  }
  if (status === "failed") {
    return { label: "x", className: "is-failed", title: "执行失败" };
  }
  return null;
}

function shouldShowStepAdvance(step, status, effectiveCurrentStepKey) {
  if (step.key === "review") {
    return false;
  }

  if (!findNextStepKey(step.key)) {
    return false;
  }

  if (step.key === "open" && status === "pending") {
    return true;
  }

  return effectiveCurrentStepKey === step.key
    || status === "running"
    || status === "stopped"
    || status === "failed";
}

function renderSteps() {
  const effectiveCurrentStepKey = getEffectiveCurrentStepKey();
  elements.stepsList.innerHTML = STEP_DEFINITIONS.map((step) => {
    const status = deriveStepStatus(step);
    const stepNumber = getStepNumber(step.key);
    const nextStepKey = findNextStepKey(step.key);
    const canAdvance = shouldShowStepAdvance(step, status, effectiveCurrentStepKey);
    const advanceTitle = nextStepKey
      ? `跳过到下一步：${findStepTitle(nextStepKey)}`
      : "跳过到下一步";
    const statusMeta = getStepStatusMeta(status);
    const isReviewStep = step.key === "review";
    const currentRecord = getCurrentAccountRecord();
    const canMarkSuccess = isReviewStep && currentRecord && currentRecord.status === "pending";
    return `
      <div class="step-row ${status}" data-step-key="${escapeHtml(step.key)}">
        <div class="step-indicator"><span class="step-num">${stepNumber}</span></div>
        <button class="step-btn" type="button" disabled>${escapeHtml(step.title)}</button>
        <div class="step-actions">
          ${canMarkSuccess ? `
            <button class="step-confirm-btn" type="button" data-step-confirm="success" title="确认注册成功" aria-label="确认注册成功">✓</button>
          ` : ""}
          ${canAdvance ? `
            <button class="step-next-btn" type="button" data-step-advance="${escapeHtml(step.key)}" title="${escapeHtml(advanceTitle)}" aria-label="${escapeHtml(advanceTitle)}">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <polyline points="7 7 12 12 7 17"></polyline>
                <polyline points="12 7 17 12 12 17"></polyline>
              </svg>
            </button>
          ` : ""}
          ${statusMeta ? `<span class="step-status-mark ${statusMeta.className}" title="${escapeHtml(statusMeta.title)}">${escapeHtml(statusMeta.label)}</span>` : ""}
        </div>
      </div>
    `;
  }).join("");

  const doneCount = STEP_DEFINITIONS.filter((step) => {
    const status = deriveStepStatus(step);
    return status === "completed" || status === "skipped";
  }).length;
  elements.stepsProgress.textContent = `${doneCount} / ${STEP_DEFINITIONS.length}`;

  elements.stepsList.querySelectorAll("[data-step-advance]").forEach((button) => {
    button.addEventListener("click", async () => {
      const stepKey = String(button.getAttribute("data-step-advance") || "").trim();
      const nextStepKey = findNextStepKey(stepKey);
      if (!stepKey || !nextStepKey) {
        return;
      }
      const skippedSteps = new Set(panelState.runtime.skippedSteps);
      skippedSteps.add(stepKey);
      appendLog({
        level: "warn",
        step: getStepNumber(stepKey),
        message: `已跳过当前步骤：${findStepTitle(stepKey)}，切换到下一步：${findStepTitle(nextStepKey)}`
      });
      await saveRuntime({ skippedSteps: Array.from(skippedSteps) });
    });
  });

  // 确认成功按钮
  elements.stepsList.querySelectorAll("[data-step-confirm='success']").forEach((button) => {
    button.addEventListener("click", async () => {
      await updateCurrentAccountRecord("success", "用户手动确认注册成功。");
      appendLog({ level: "ok", step: STEP_DEFINITIONS.length, message: "用户手动确认账号注册成功。" });
      renderSteps();
    });
  });
}

function findStepTitle(stepKey = "") {
  return STEP_DEFINITIONS.find((step) => step.key === stepKey)?.title || stepKey;
}

function appendLog(entry = {}) {
  const normalized = normalizeLogEntry(entry);
  const time = new Date(normalized.timestamp).toLocaleTimeString("zh-CN", { hour12: false });
  const level = normalized.level;
  const levelLabel = LOG_LEVEL_LABELS[level] || level.toUpperCase();
  const step = normalized.step;
  const line = document.createElement("div");
  line.className = `log-line log-${level}`;

  let html = `<span class="log-time">${time}</span>`;
  html += ` <span class="log-level log-level-${level}">${escapeHtml(levelLabel)}</span>`;
  if (step > 0) {
    html += ` <span class="log-step-tag">步${step}</span>`;
  }
  html += ` <span class="log-msg">${escapeHtml(normalized.message || "")}</span>`;

  line.innerHTML = html;
  elements.logArea.appendChild(line);
  elements.logArea.scrollTop = elements.logArea.scrollHeight;
  panelState.logs.push(normalized);

  if (panelState.logs.length > 200) {
    panelState.logs.shift();
    if (elements.logArea.firstChild) {
      elements.logArea.removeChild(elements.logArea.firstChild);
    }
  }
  void savePanelState().catch(() => {});
}

function clearLogs() {
  panelState.logs = [];
  elements.logArea.innerHTML = "";
  void savePanelState().catch(() => {});
}

function updateVisitedSteps(status = {}) {
  const stepKey = String(status.stepKey || "").trim();
  if (STEP_KEYS_FROM_PAGE.has(stepKey)) {
    panelState.visitedStepKeys.add(stepKey);
    void savePanelState().catch(() => {});
  }
}

function buildPageSignature(response = {}) {
  const status = response.status || {};
  return JSON.stringify({
    supported: Boolean(response.supported),
    stepKey: status.stepKey || "",
    stepLabel: status.stepLabel || "",
    missingFields: status.missingFields || [],
    errors: status.errors || [],
    running: panelState.runtime.running
  });
}

function logPageTransition(response = {}) {
  const status = response.status || {};
  const signature = buildPageSignature(response);
  if (signature === panelState.lastPageSignature) return;
  panelState.lastPageSignature = signature;
  void savePanelState().catch(() => {});

  if (!response.supported) {
    // 检测页面跳转：无论是运行中还是已停止，只要之前访问过表单步骤且当前有待确认的账号，都应更新状态
    const currentRecord = getCurrentAccountRecord();
    const hasVisitedFormSteps = panelState.visitedStepKeys.has(LAST_SIGNUP_FORM_STEP_KEY);
    const isPendingVerification = currentRecord && currentRecord.status === "pending";

    if ((panelState.runtime.running || isPendingVerification) && hasVisitedFormSteps) {
      const status = isLikelySuccessUrl(response.url) ? "success" : "pending";
      const message = status === "success"
        ? "页面已跳转到微软账号后续页面，判定为注册成功。"
        : "已离开可识别注册页，请人工确认最终结果。";
      void updateCurrentAccountRecord(status, message).catch(() => {});
    }
    if (panelState.runtime.running) {
      appendLog({ level: "warn", step: 1, message: "当前不在可识别注册页，请等待新开的 signup.live.com 页签继续执行。" });
    }
    return;
  }

  const stepNumber = getStepNumber(status.stepKey || "review") || STEP_DEFINITIONS.length;
  if (Array.isArray(status.errors) && status.errors.length) {
    const errorMsg = status.errors[0];
    const isUsernameTaken = /已被占用|已存在|已使用|already (taken|in use|exists)/i.test(errorMsg);

    void updateCurrentAccountRecord("failed", errorMsg).catch(() => {});
    appendLog({ level: "error", step: stepNumber, message: errorMsg });

    if (isUsernameTaken) {
      void saveRuntime({ running: false }).catch(() => {});
      setStatus(`用户名已被占用，流程已停止：${errorMsg}`, "error");
      appendLog({ level: "error", step: stepNumber, message: `检测到用户名被占用，自动流程已停止。` });
    }
    return;
  }

  if (status.stepKey === "verification") {
    const message = "已进入人工验证，请切回注册页手工长按完成验证，当前脚本已静默。";
    void updateCurrentAccountRecord("pending", message).catch(() => {});
    appendLog({ level: "warn", step: stepNumber, message });
    return;
  }

  if (status.stepLabel) {
    const message = Array.isArray(status.missingFields) && status.missingFields.length
      ? `当前步骤：${status.stepLabel}，待补字段：${status.missingFields.join("、")}`
      : `当前步骤：${status.stepLabel}`;
    appendLog({ level: "info", step: stepNumber, message });
    return;
  }

  if (panelState.runtime.running) {
    void updateCurrentAccountRecord("running", "当前页面正在切换，等待下一个步骤出现。").catch(() => {});
    appendLog({ level: "info", step: Math.max(getCurrentStepIndex(), 1), message: "当前页面正在切换，等待下一个步骤出现。" });
    return;
  }

  appendLog({ level: "info", step: Math.max(getCurrentStepIndex(), 1), message: "当前页面未检测到待处理字段。" });
}

async function refreshPageStatus() {
  const response = await chrome.runtime.sendMessage({ type: "PING_ACTIVE_SIGNUP_TAB" }).catch(() => null);
  if (!response) {
    panelState.page = { supported: false, status: {} };
    setPageStatus("无法检测当前页，点击开始会新开注册页。", "idle");
    renderSteps();
    return;
  }

  panelState.page = {
    supported: Boolean(response.supported),
    status: response.status || {}
  };
  updateVisitedSteps(panelState.page.status);
  void savePanelState().catch(() => {});
  logPageTransition(response);

  if (response.supported) {
    if (response.status?.stepKey === "verification") {
      setPageStatus("Manual verification required. Return to the signup page and press/hold manually. Automation is paused.", "supported");
    } else {
      const diagnostic = formatPageDiagnostics(response.status || {});
      setPageStatus(diagnostic ? `当前标签页可填写｜${diagnostic}` : "当前标签页可填写", "supported");
    }
  } else {
    setPageStatus("当前不在注册页，点击开始会新开 signup.live.com 注册页。", "idle");
  }

  renderSteps();
}

function mergeProfileIntoForm(partialProfile = {}) {
  const current = collectFormProfile();
  const next = {
    ...current,
    ...partialProfile
  };

  if (partialProfile.fullName && (!partialProfile.firstName || !partialProfile.lastName)) {
    const derived = splitFullName(partialProfile.fullName);
    if (!partialProfile.firstName) next.firstName = derived.firstName;
    if (!partialProfile.lastName) next.lastName = derived.lastName;
  }

  if (partialProfile.birthDate) {
    Object.assign(next, parseBirthDate(partialProfile.birthDate));
  }

  if (partialProfile.gender !== undefined) {
    next.gender = normalizeGender(partialProfile.gender);
  }

  applyProfileToForm(next);
}

async function requestFill(force, source) {
  return chrome.runtime.sendMessage({
    type: "FILL_ACTIVE_SIGNUP_TAB",
    payload: {
      force: Boolean(force),
      source: source || "sidepanel"
    }
  });
}

async function requestOpenSignupPageAndFill(source) {
  return chrome.runtime.sendMessage({
    type: "OPEN_SIGNUP_PAGE_AND_FILL",
    payload: {
      source: source || "sidepanel"
    }
  });
}

async function requestClearSignupSiteData() {
  return chrome.runtime.sendMessage({ type: "CLEAR_SIGNUP_SITE_DATA" });
}

function formatResultDiagnostics(result = {}) {
  return formatPageDiagnostics({
    stepLabel: result.stepLabel,
    missingFields: result.missingFields,
    errors: result.errors
  });
}

function applyResultToPageState(result = {}) {
  panelState.page.status = {
    stepKey: result.step || "",
    stepLabel: result.stepLabel || "",
    missingFields: result.missingFields || [],
    errors: result.errors || [],
    canContinue: Boolean(result.canContinue),
    completed: Boolean((result.missingFields || []).length === 0)
  };
  updateVisitedSteps(panelState.page.status);
  renderSteps();
}

async function handleFillResponse(response, sourceLabel) {
  if (!response?.ok) {
    setStatus(response?.reason || "发送填充命令失败。", "error");
    appendLog({ level: "error", message: `${sourceLabel}失败：${response?.reason || "Unknown error"}` });
    await updateCurrentAccountRecord("failed", response?.reason || `${sourceLabel}失败`);
    return;
  }

  const result = response.result || {};
  applyResultToPageState(result);

  const diagnostics = formatResultDiagnostics(result);
  const stepNumber = getStepNumber(result.step || result.continueStep || "review") || STEP_DEFINITIONS.length;

  if (Array.isArray(result.errors) && result.errors.length) {
    const errorMsg = result.errors[0];
    const isUsernameTaken = /已被占用|已存在|已使用|already (taken|in use|exists)/i.test(errorMsg);

    setStatus(`${sourceLabel}已执行，但页面返回错误：${errorMsg}`, "warn");
    appendLog({ level: "error", step: stepNumber, message: errorMsg });
    await updateCurrentAccountRecord("failed", errorMsg);

    if (isUsernameTaken) {
      await saveRuntime({ running: false });
      setStatus(`用户名已被占用，流程已停止：${errorMsg}`, "error");
      appendLog({ level: "error", step: stepNumber, message: `检测到用户名被占用，自动流程已停止。` });
    }

    await refreshPageStatus();
    return;
  }

  if (result.continued) {
    setStatus(`${sourceLabel}成功，已自动点击 Next。${diagnostics ? ` ${diagnostics}` : ""}`);
    appendLog({ level: "ok", step: stepNumber, message: `${sourceLabel}成功，并已自动继续下一步。` });
    await updateCurrentAccountRecord("running", `${sourceLabel}成功，并已自动继续下一步。`);
    await refreshPageStatus();
    return;
  }

  if (Number(result.filledCount || 0) > 0) {
    const fieldNames = Array.isArray(result.filledFields) ? result.filledFields.join("、") : "";
    setStatus(`已填写 ${result.filledCount} 个字段${fieldNames ? `：${fieldNames}` : ""}。${diagnostics ? ` ${diagnostics}` : ""}`);
    appendLog({ level: "ok", step: stepNumber, message: `已填写字段：${fieldNames || `${result.filledCount} 项`}` });
    await updateCurrentAccountRecord("running", `已填写字段：${fieldNames || `${result.filledCount} 项`}`);
    if (result.continueReason) {
      appendLog({ level: "warn", step: stepNumber, message: `未自动继续：${result.continueReason}` });
    }
    await refreshPageStatus();
    return;
  }

  const detail = [
    result.message || "当前页没有可填写的目标字段。",
    result.continueReason ? `未继续原因：${result.continueReason}` : "",
    diagnostics
  ].filter(Boolean).join(" ");
  setStatus(detail, "warn");
  appendLog({ level: "warn", step: stepNumber, message: detail });
  await updateCurrentAccountRecord("pending", detail);
  await refreshPageStatus();
}

async function handleParseRaw() {
  const rawRecord = extractRecordFromRaw(elements.rawInput.value);
  const mapped = mapRecordToProfile(rawRecord);
  if (!Object.keys(mapped).length) {
    setStatus("没有从原始数据中解析到有效字段。", "warn");
    appendLog({ level: "warn", message: "原始数据解析失败，没有识别到字段。" });
    return;
  }

  mergeProfileIntoForm(mapped);
  await saveProfile(false);
  setStatus("原始数据已解析并写入面板。");
  appendLog({ level: "ok", message: "原始数据已解析并同步到结构化表单。" });
}

function randomItem(items = []) {
  return items[Math.floor(Math.random() * items.length)] || "";
}

function pad2(value) {
  return String(value).padStart(2, "0");
}

function generateRandomPassword() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let password = "";
  for (let i = 0; i < 12; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

function buildGeneratedPassword() {
  if (elements.randomPassword.checked) {
    return generateRandomPassword();
  }
  const configured = String(elements.globalPassword.value || "").trim();
  if (configured) return configured;
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `LiveDemo!${randomSuffix}`;
}

function buildGeneratedProfile() {
  const gender = randomItem(TEST_GENDERS);
  const lastNameZh = randomItem(TEST_SURNAMES);
  const firstNameZh = randomItem(TEST_GIVEN_NAMES);
  const fullName = `${lastNameZh}${firstNameZh}`;
  const englishFirstName = randomItem(TEST_ENGLISH_FIRST_NAMES[gender] || TEST_ENGLISH_FIRST_NAMES.other);
  const englishLastName = randomItem(TEST_ENGLISH_LAST_NAMES);
  const englishFullName = `${englishFirstName} ${englishLastName}`;
  const year = 1992 + Math.floor(Math.random() * 10);
  const month = 1 + Math.floor(Math.random() * 12);
  const day = 1 + Math.floor(Math.random() * 28);
  const birthDate = `${year}-${pad2(month)}-${pad2(day)}`;
  const emailType = normalizeEmailType(elements.emailType.value);
  const emailPrefix = normalizeEmailPrefix(elements.emailPrefix.value);
  const randomSuffix = `${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`;
  const localPart = emailPrefix ? `${emailPrefix}${randomSuffix}` : `live${randomSuffix}`;
  const memberName = `${localPart}@${emailType}`;
  const password = buildGeneratedPassword();

  return {
    rawInput: [
      `姓名: ${fullName}`,
      `英文姓名: ${englishFullName}`,
      `出生日期: ${birthDate}`,
      `性别: ${gender === "male" ? "男" : "女"}`,
      `邮箱: ${memberName}`,
      `邮箱密码: ${password}`
    ].join("\n"),
    emailPrefix,
    emailType,
    memberName,
    password,
    fullName,
    englishFullName,
    firstName: englishFirstName,
    lastName: englishLastName,
    birthDate,
    birthYear: String(year),
    birthMonth: String(month),
    birthDay: String(day),
    gender
  };
}

async function handleGenerateData() {
  const generated = buildGeneratedProfile();
  applyProfileToForm(generated);
  await saveProfile(false);
  setStatus("已生成一组测试数据。");
  appendLog({ level: "ok", message: `已生成测试资料，邮箱类型：${generated.emailType}` });
}

async function regenerateProfileForReset() {
  const currentProfile = panelState.profile || collectFormProfile();
  const generated = buildGeneratedProfile();
  const nextProfile = mergeGeneratedProfileForReset(currentProfile, generated);
  applyProfileToForm(nextProfile);
  await saveProfile(false);
  appendLog({ level: "ok", step: 1, message: `重置后已重新生成测试资料：${nextProfile.memberName}` });
  return nextProfile;
}

async function beginFlowFromSignupPage(options = {}) {
  const skippedSteps = Array.isArray(options.skippedSteps)
    ? options.skippedSteps
    : panelState.runtime.skippedSteps;
  const source = options.source || "header-reset";
  const startMessage = options.startMessage || "已开始自动注册流程。";
  panelState.visitedStepKeys = new Set();
  panelState.lastPageSignature = "";
  panelState.page = { supported: false, status: {} };
  await savePanelState();
  await saveRuntime({ running: true, skippedSteps });
  await updateCurrentAccountRecord("running", startMessage);
  setStatus("正在打开 signup.live.com 注册页并启动自动流程。");
  appendLog({ level: "info", step: 1, message: "正在打开 signup.live.com 注册页。" });

  const response = await requestOpenSignupPageAndFill(source).catch((error) => ({
    ok: false,
    reason: error instanceof Error ? error.message : String(error || "Unknown error")
  }));

  if (!response?.ok) {
    setStatus(response?.reason || "打开注册页失败。", "error");
    appendLog({ level: "error", step: 1, message: `打开注册页失败：${response?.reason || "Unknown error"}` });
    await updateCurrentAccountRecord("failed", response?.reason || "打开注册页失败");
    return;
  }

  appendLog({ level: "ok", step: 1, message: "已跳转到 signup.live.com 注册页。" });
  panelState.visitedStepKeys.add("open");
  await savePanelState();

  if (response.result) {
    await handleFillResponse({ ok: true, result: response.result }, source === "header-reset" ? "重置" : "自动运行");
    return;
  }

  setStatus("注册页已打开，等待页面加载并自动填写。");
  appendLog({ level: "info", step: 1, message: "注册页已打开，等待页面加载并自动填写。" });
}

async function continueCurrentFlow(stepIndex) {
  await saveRuntime({ running: true, skippedSteps: panelState.runtime.skippedSteps });
  await updateCurrentAccountRecord("running", `自动运行已启动，从第 ${stepIndex} 步继续执行。`);
  setStatus(`自动运行已启动，从第 ${stepIndex} 步继续执行。`);
  appendLog({ level: "info", step: stepIndex, message: `自动运行已启动，从第 ${stepIndex} 步继续执行。` });
  const response = await requestFill(true, "header-auto-run").catch((error) => ({
    ok: false,
    reason: error instanceof Error ? error.message : String(error || "Unknown error")
  }));
  await handleFillResponse(response, "自动运行");
}

async function handleStart() {
  if (isStartActionInFlight) {
    return;
  }

  isStartActionInFlight = true;
  updateRuntimeUi();

  try {
    await saveProfile(false);
    const currentStepIndex = getCurrentStepIndex();
    const currentRecord = getCurrentAccountRecord();
    const isLastStep = currentStepIndex >= STEP_INDEX_BY_KEY["review"];
    const isSuccess = currentRecord?.status === "success";

    if (isLastStep && isSuccess) {
      panelState.visitedStepKeys = new Set();
      panelState.lastPageSignature = "";
      panelState.page = { supported: false, status: {} };
      panelState.logs = [];
      elements.logArea.innerHTML = "";
      await regenerateProfileForReset();
      await savePanelState();
      await saveRuntime({ running: false, skippedSteps: [] });
      await beginFlowFromSignupPage({
        skippedSteps: [],
        source: "header-auto-run",
        startMessage: "流程已完成，已自动重置并从第 1 步重新开始。"
      });
      return;
    }

    if (!currentStepIndex || currentStepIndex <= 1) {
      await beginFlowFromSignupPage({
        source: "header-auto-run",
        startMessage: "自动运行已启动，从第 1 步开始执行。"
      });
      return;
    }

    await continueCurrentFlow(currentStepIndex);
  } finally {
    isStartActionInFlight = false;
    updateRuntimeUi();
  }
}

async function handleReset() {
  const confirmed = await openResetConfirmModal();
  if (!confirmed) {
    return;
  }

  if (isStartActionInFlight) {
    return;
  }

  isStartActionInFlight = true;
  updateRuntimeUi();

  try {
    await saveProfile(false);
    setStatus("正在清空 signup.live.com 的 Cookie 与页面存储。");
    const clearResponse = await requestClearSignupSiteData().catch((error) => ({
      ok: false,
      reason: error instanceof Error ? error.message : String(error || "Unknown error")
    }));
    if (!clearResponse?.ok) {
      setStatus(clearResponse?.reason || "清理站点数据失败。", "error");
      appendLog({ level: "error", step: 1, message: `清理站点数据失败：${clearResponse?.reason || "Unknown error"}` });
      return;
    }

    panelState.visitedStepKeys = new Set();
    panelState.lastPageSignature = "";
    panelState.page = { supported: false, status: {} };
    await regenerateProfileForReset();
    await savePanelState();
    await saveRuntime({ running: false, skippedSteps: [] });
    appendLog({ level: "warn", step: 1, message: "已清空 signup.live.com 的 Cookie、localStorage、sessionStorage，并从第 1 个节点重新开始。" });
    await beginFlowFromSignupPage({
      skippedSteps: [],
      source: "header-reset",
      startMessage: "流程已重置，并从第 1 步重新开始。"
    });
  } finally {
    isStartActionInFlight = false;
    updateRuntimeUi();
  }
}

async function handleStop() {
  await saveRuntime({ running: false });
  await updateCurrentAccountRecord("pending", "已手动停止自动流程，请人工确认当前账号结果。");
  setStatus("自动流程已停止。");
  appendLog({ level: "warn", message: "已手动停止自动流程。" });
  await refreshPageStatus();
}

function toggleHelpPanel() {
  elements.helpPanel.hidden = !elements.helpPanel.hidden;
}

async function loadState() {
  const stored = await chrome.storage.local.get([STORAGE_KEY, RUNTIME_KEY, ACCOUNT_RECORDS_KEY, PANEL_STATE_KEY]);
  applyProfileToForm(stored?.[STORAGE_KEY] || DEFAULT_PROFILE);
  panelState.runtime = normalizeRuntime(stored?.[RUNTIME_KEY] || DEFAULT_RUNTIME);
  panelState.accountRecords = normalizeAccountRecords(stored?.[ACCOUNT_RECORDS_KEY] || []);
  const savedPanelState = normalizePanelState(stored?.[PANEL_STATE_KEY] || DEFAULT_PANEL_STATE);
  panelState.logs = savedPanelState.logs;
  panelState.visitedStepKeys = new Set(savedPanelState.visitedStepKeys);
  panelState.lastPageSignature = savedPanelState.lastPageSignature;
  panelState.page = savedPanelState.page;
  updateRuntimeUi();
  updatePasswordVisibility();
  updateProfileSectionUi();
  updateRecordsPanelUi();
  renderAccountRecords();
  renderLogs();
  renderSteps();
}

elements.btnToggleHelp.addEventListener("click", toggleHelpPanel);
elements.btnTogglePassword.addEventListener("click", togglePasswordVisibility);
elements.btnToggleProfile.addEventListener("click", toggleProfileSection);
elements.btnToggleRecords.addEventListener("click", toggleRecordsPanel);
elements.btnGenerateData.addEventListener("click", handleGenerateData);
elements.btnParseRaw.addEventListener("click", handleParseRaw);
elements.btnStart.addEventListener("click", handleStart);
elements.btnStop.addEventListener("click", handleStop);
elements.btnReset.addEventListener("click", () => {
  handleReset().catch(() => {});
});
elements.btnClearLog.addEventListener("click", clearLogs);
elements.btnClearRecords.addEventListener("click", () => {
  clearAccountRecords().catch(() => {});
});
elements.btnExportRecords.addEventListener("click", exportAccountRecords);
elements.btnCloseRecords.addEventListener("click", () => {
  isRecordsExpanded = false;
  updateRecordsPanelUi();
});
elements.btnResetConfirmClose.addEventListener("click", () => closeResetConfirmModal(false));
elements.btnResetConfirmCancel.addEventListener("click", () => closeResetConfirmModal(false));
elements.btnResetConfirmSubmit.addEventListener("click", () => closeResetConfirmModal(true));
document.getElementById("full-name").addEventListener("input", updateNamePreview);
document.getElementById("first-name").addEventListener("input", updateNamePreview);
document.getElementById("last-name").addEventListener("input", updateNamePreview);
elements.globalPassword.addEventListener("input", () => syncPasswordFields("global"));
elements.randomPassword.addEventListener("change", () => {
  if (elements.randomPassword.checked) {
    syncPasswordFields("global");
  }
});
document.getElementById("password").addEventListener("input", () => syncPasswordFields("form"));
elements.resetConfirmModal.addEventListener("click", (event) => {
  if (event.target === elements.resetConfirmModal) {
    closeResetConfirmModal(false);
  }
});
elements.recordsOverlay.addEventListener("click", (event) => {
  if (event.target === elements.recordsOverlay) {
    isRecordsExpanded = false;
    updateRecordsPanelUi();
  }
});

chrome.tabs?.onActivated?.addListener(() => {
  refreshPageStatus().catch(() => {});
});

// 定期轮询页面状态，检测验证完成后的页面跳转
let pollingTimer = null;
function startPagePolling() {
  if (pollingTimer) return;
  pollingTimer = setInterval(() => {
    if (panelState.runtime.running) {
      refreshPageStatus().catch(() => {});
    }
  }, 3000);
}
function stopPagePolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
}

// 在运行时启动轮询，停止时清除
const originalSaveRuntime = saveRuntime;
saveRuntime = async function patchedSaveRuntime(partial = {}) {
  const result = await originalSaveRuntime(partial);
  if (partial.running === true) {
    startPagePolling();
  } else if (partial.running === false) {
    stopPagePolling();
  }
  return result;
};

// 初始化时如果已在运行则启动轮询
if (panelState.runtime.running) {
  startPagePolling();
}

chrome.tabs?.onUpdated?.addListener(() => {
  refreshPageStatus().catch(() => {});
});

loadState()
  .then(() => {
    return refreshPageStatus();
  })
  .catch((error) => {
    setStatus(error instanceof Error ? error.message : "初始化失败。", "error");
    appendLog({ level: "error", message: error instanceof Error ? error.message : "初始化失败。" });
  });
