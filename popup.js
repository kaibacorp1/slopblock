const radios = document.querySelectorAll('input[name="mode"]');
const statusButton = document.getElementById("statusButton");
const keywordBox = document.getElementById("customKeywords");
const whitelistBox = document.getElementById("whitelistNames");
const ignoreVerifiedCheckbox = document.getElementById("ignoreVerified");

let ENABLED = true;

chrome.storage.sync.get(
  ["mode", "enabled", "customKeywords", "whitelistNames", "ignoreVerified"],
  (result) => {
    const mode = result.mode || "medium"; // DEFAULT TO MEDIUM
    ENABLED = result.enabled !== false;

    document.querySelector(`input[value="${mode}"]`).checked = true;
    keywordBox.value = result.customKeywords || "";
    whitelistBox.value = result.whitelistNames || "";

    // DEFAULT IGNORE VERIFIED TO TRUE
    ignoreVerifiedCheckbox.checked =
      result.ignoreVerified !== false;

    updateButton();
  }
);

statusButton.addEventListener("click", () => {
  ENABLED = !ENABLED;
  chrome.storage.sync.set({ enabled: ENABLED });
  updateButton();
});

function updateButton() {
  if (ENABLED) {
    statusButton.textContent = "RUNNING";
    statusButton.classList.remove("paused");
    statusButton.classList.add("running");
  } else {
    statusButton.textContent = "PAUSED";
    statusButton.classList.remove("running");
    statusButton.classList.add("paused");
  }
}

radios.forEach((radio) => {
  radio.addEventListener("change", (event) => {
    chrome.storage.sync.set({ mode: event.target.value });
  });
});

keywordBox.addEventListener("input", () => {
  chrome.storage.sync.set({ customKeywords: keywordBox.value });
});

whitelistBox.addEventListener("input", () => {
  chrome.storage.sync.set({ whitelistNames: whitelistBox.value });
});

ignoreVerifiedCheckbox.addEventListener("change", () => {
  chrome.storage.sync.set({ ignoreVerified: ignoreVerifiedCheckbox.checked });
});
