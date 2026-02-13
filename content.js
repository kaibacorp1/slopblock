const DEFAULT_KEYWORDS = [
  "AI",
  "Gen AI",
  "Google AI",
  "Kling AI",
  "Artificial Intelligence",
  "AI Generative",
  "ChatGPT",
  "OpenAI"
];

let CURRENT_MODE = "low";
let ENABLED = true;
let CUSTOM_KEYWORDS = [];
let WHITELIST = [];
let IGNORE_VERIFIED = false;

let observer = null;
let scheduled = false;

chrome.storage.sync.get(
  ["mode", "enabled", "customKeywords", "whitelistNames", "ignoreVerified"],
  (result) => {
    CURRENT_MODE = result.mode || "medium";
    ENABLED = result.enabled !== false;
    CUSTOM_KEYWORDS = parseList(result.customKeywords);
    WHITELIST = parseList(result.whitelistNames);
    IGNORE_VERIFIED = result.ignoreVerified !== false;

    if (ENABLED) startFiltering();
  }
);


chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace !== "sync") return;

  let needsReprocess = false;

  if (changes.enabled) {
    ENABLED = changes.enabled.newValue;
    if (ENABLED) startFiltering();
    else stopFiltering();
  }

  if (changes.mode) {
    CURRENT_MODE = changes.mode.newValue;
    needsReprocess = true;
  }

  if (changes.customKeywords) {
    CUSTOM_KEYWORDS = parseList(changes.customKeywords.newValue);
    needsReprocess = true;
  }

  if (changes.whitelistNames) {
    WHITELIST = parseList(changes.whitelistNames.newValue);
    needsReprocess = true;
  }

  if (changes.ignoreVerified) {
    IGNORE_VERIFIED = changes.ignoreVerified.newValue;
    needsReprocess = true;
  }

  if (ENABLED && needsReprocess) {
    clearProcessedFlags();
    processFeedItems();
  }
});

function startFiltering() {
  processFeedItems();

  if (!observer) {
    observer = new MutationObserver(() => {
      if (!ENABLED) return;
      scheduleProcess();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

function stopFiltering() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  scheduled = false;
}

function scheduleProcess() {
  if (scheduled) return;
  scheduled = true;

  requestAnimationFrame(() => {
    scheduled = false;
    if (!ENABLED) return;
    processFeedItems();
  });
}

function processFeedItems() {
  if (!ENABLED) return;

  const items = document.querySelectorAll('div[role="listitem"]');
  const REGEX = buildRegex();

  items.forEach((item) => {
    if (!ENABLED) return;
    if (item.dataset.slopProcessed === "1") return;

    const authorSlug = extractProfileSlug(item);
    const authorName = extractVisibleName(item);

    if (isWhitelisted(authorSlug, authorName)) {
      item.dataset.slopProcessed = "1";
      return;
    }

    if (IGNORE_VERIFIED && isVerifiedProfile(item)) {
      item.dataset.slopProcessed = "1";
      return;
    }

    const jobTitle = extractJobTitle(item);
    const postBody = extractPostBody(item);

    let shouldHide = false;

    if (CURRENT_MODE === "low") {
      shouldHide = REGEX.test(jobTitle);
    } else if (CURRENT_MODE === "medium") {
      shouldHide = REGEX.test(jobTitle) || REGEX.test(postBody);
    } else if (CURRENT_MODE === "high") {
      shouldHide =
        REGEX.test(jobTitle) ||
        REGEX.test(postBody) ||
        REGEX.test(item.innerText || "");
    }

    if (shouldHide && ENABLED) {
      const hideBtn =
        item.querySelector('button[data-view-name="feed-hide-post-action"]') ||
        item.querySelector('button[aria-label="Hide Post"]');

      if (hideBtn) hideBtn.click();
    }

    item.dataset.slopProcessed = "1";
  });
}

function isVerifiedProfile(item) {
  return !!item.querySelector('svg#verified-small');
}

function isWhitelisted(slug, name) {
  const normalizedSlug = normalize(slug);
  const normalizedName = normalize(name);

  return WHITELIST.some((entry) => {
    const normalizedEntry = normalize(entry);
    return (
      normalizedEntry === normalizedSlug ||
      normalizedEntry === normalizedName
    );
  });
}

function extractProfileSlug(item) {
  const link = item.querySelector('a[href*="/in/"]');
  if (!link) return "";

  try {
    const url = new URL(link.href);
    const parts = url.pathname.split("/");
    return parts[2] || "";
  } catch {
    return "";
  }
}

function extractVisibleName(item) {
  const nameElement = item.querySelector('a[href*="/in/"] p');
  if (!nameElement) return "";

  const text = nameElement.innerText || "";
  return text.split("•")[0].trim();
}

function extractJobTitle(item) {
  const paragraphs = item.querySelectorAll("p");
  if (paragraphs.length >= 2) {
    return paragraphs[1].innerText || "";
  }
  return "";
}

function extractPostBody(item) {
  const commentary = item.querySelector('[data-view-name="feed-commentary"]');
  if (!commentary) return "";
  return commentary.innerText || "";
}

function parseList(str) {
  if (!str) return [];
  return str
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function buildRegex() {
  const all = [...DEFAULT_KEYWORDS, ...CUSTOM_KEYWORDS];

  const escaped = all.map((word) =>
    word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  );

  const bounded = escaped.map((word) => `\\b${word}\\b`);

  return new RegExp(`(${bounded.join("|")})`, "i");
}

function normalize(str) {
  if (!str) return "";
  return str
    .toLowerCase()
    .replace(/https?:\/\/(www\.)?linkedin\.com\/in\//, "")
    .replace(/[^a-z0-9]/g, "");
}

function clearProcessedFlags() {
  document
    .querySelectorAll('div[role="listitem"]')
    .forEach((el) => delete el.dataset.slopProcessed);
}
