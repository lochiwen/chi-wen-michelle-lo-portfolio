const links = [...document.querySelectorAll(".nav-links a")];
const sections = links
  .map((link) => document.querySelector(link.getAttribute("href")))
  .filter(Boolean);
const canUseEditor = ["localhost", "127.0.0.1", ""].includes(window.location.hostname) || window.location.protocol === "file:";
if (canUseEditor) {
  document.body.classList.add("can-edit");
}

const editToggle = document.querySelector("[data-edit-toggle]");
const editReset = document.querySelector("[data-edit-reset]");
const editStatus = document.querySelector("[data-edit-status]");
let publishGithubButton = null;
const heroTitle = document.querySelector("#hero-title");
const editableSelectors = [
  ".brand strong",
  ".brand small",
  "main h1",
  "main h2",
  "main h3",
  "main p",
  "main time",
  ".project-meta span",
  ".tag-list li",
  ".timeline li",
  ".case-study li",
  ".case-study dt",
  ".case-study dd",
  ".site-footer span",
];
const editableItems = [...document.querySelectorAll(editableSelectors.join(","))].filter((item) => !item.closest(".certificate-card") && !item.closest(".fit-item"));
const timelineLists = [...document.querySelectorAll(".timeline ul")];
const certificateGrid = document.querySelector("[data-certificate-grid]");
const certificateControls = document.querySelector("[data-certificate-controls]");
const capabilityList = document.querySelector("[data-capability-list]");
const capabilityControls = document.querySelector("[data-capability-controls]");
const editablePillGroups = [...document.querySelectorAll(".project-meta, .tag-list")];
const fitItems = [...document.querySelectorAll(".fit-item[data-fit-id]")];
const linkedCards = [...document.querySelectorAll("[data-card-link]")];
const storagePrefix = `michelle-portfolio-clean:${window.location.pathname}:`;
const legacyStoragePrefixes = [
  `michelle-portfolio:${window.location.pathname}:`,
];
const profileCropPreview = document.querySelector("[data-profile-crop-preview]");
const profileCropInputs = [...document.querySelectorAll("[data-profile-crop-input]")];
const profileCropKey = `${storagePrefix}profile-crop-outpainted-v1`;
const defaultProfileCrop = { zoom: 1, x: 0, y: -88 };
let draggedCapabilitySkill = null;
let draggedEditablePill = null;
let draggedCertificateCard = null;
let editing = false;
let saveToFileTimer = null;
let saveToFileInFlight = false;
let saveToFileQueued = false;
const canSaveToUpload = canUseEditor && window.location.protocol.startsWith("http") && ["localhost", "127.0.0.1"].includes(window.location.hostname);

if (!canUseEditor) {
  document.querySelector(".edit-toolbar")?.remove();
}

document.querySelectorAll(".edit-button.publish").forEach((button) => button.remove());

if (canSaveToUpload && editReset) {
  publishGithubButton = document.createElement("button");
  publishGithubButton.className = "edit-button publish";
  publishGithubButton.type = "button";
  publishGithubButton.textContent = "Publish to GitHub";
  editReset.after(publishGithubButton);
}

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((link) => {
        link.classList.toggle("is-active", link.getAttribute("href") === `#${entry.target.id}`);
      });
    });
  },
  { rootMargin: "-42% 0px -50% 0px", threshold: 0 }
);

sections.forEach((section) => observer.observe(section));


function escapeHTML(value) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getEditablePillText(pill, labelSelector) {
  const label = pill.querySelector(labelSelector);
  if (label) return label.textContent.trim();
  const clone = pill.cloneNode(true);
  clone.querySelectorAll("button, .pill-action, .capability-action, .editable-pill-add, .capability-add").forEach((item) => item.remove());
  return clone.textContent.trim();
}

function restoreHeroTitleText() {
  if (!heroTitle || !heroTitle.querySelector(".hero-title-line")) return;
  heroTitle.textContent = heroTitle.textContent.trim();
}

function formatHeroTitle() {
  if (!heroTitle || editing) return;
  const text = heroTitle.textContent.trim().replace(/\s+/g, " ");
  const match = text.match(/^(Product Design)\b\s*(.*)$/i);
  if (!match || !match[2]) return;

  heroTitle.innerHTML = `<span class="hero-title-line">${escapeHTML(match[1])}</span><span class="hero-title-line">${escapeHTML(match[2])}</span>`;
}

function updateFooterYear() {
  const footerYearText = document.querySelector(".site-footer span");
  if (!footerYearText) return;
  footerYearText.textContent = footerYearText.textContent.replace(/©\s*\d{4}/, `© ${new Date().getFullYear()}`);
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function getContainerLabel(item) {
  const container = item.closest(".project-card, .case-panel, .fit-item, .timeline-item, .case-study-hero, .contact-section, .site-footer, section");
  if (!container) return "page";

  const heading = container.querySelector("h1, h2, h3");
  if (heading) return slugify(heading.textContent);
  if (container.id) return slugify(container.id);

  return slugify([...container.classList].join("-")) || "block";
}

function getEditableKey(item, index, items) {
  const section = item.closest("section[id]")?.id || "page";
  const container = getContainerLabel(item);
  const text = slugify(item.textContent) || item.tagName.toLowerCase();
  const base = `${section}:${container}:${item.tagName.toLowerCase()}:${text}`;
  const sameBaseIndex = items
    .slice(0, index)
    .filter((candidate) => {
      const candidateSection = candidate.closest("section[id]")?.id || "page";
      const candidateContainer = getContainerLabel(candidate);
      const candidateText = slugify(candidate.textContent) || candidate.tagName.toLowerCase();
      return `${candidateSection}:${candidateContainer}:${candidate.tagName.toLowerCase()}:${candidateText}` === base;
    }).length;

  return `${storagePrefix}v2:${base}:${sameBaseIndex}`;
}

function getStableEditableKey(item, items) {
  const sectionElement = item.closest("section[id]");
  const section = sectionElement?.id || "page";
  const scopeItems = sectionElement
    ? [...sectionElement.querySelectorAll(editableSelectors.join(","))]
    : items.filter((candidate) => !candidate.closest("section[id]"));
  const scopedIndex = Math.max(0, scopeItems.indexOf(item));

  return `${storagePrefix}v4:${section}:${scopedIndex}`;
}

function getLegacyStorageValue(key) {
  if (!key) return null;
  for (const legacyPrefix of legacyStoragePrefixes) {
    const legacyKey = key.replace(storagePrefix, legacyPrefix);
    const saved = localStorage.getItem(legacyKey);
    if (saved !== null) return saved;
  }
  return null;
}

function getStorageValueWithLegacy(key) {
  return localStorage.getItem(key) ?? getLegacyStorageValue(key);
}

function findCompatibleSavedEdit(key) {
  const marker = `${storagePrefix}v2:`;
  if (!key.startsWith(marker)) return null;

  const parts = key.slice(marker.length).split(":");
  if (parts.length < 5) return null;

  const [section, container, tag] = parts;
  const occurrence = parts[parts.length - 1];
  const compatiblePrefix = `${marker}${section}:${container}:${tag}:`;
  const compatibleSuffix = `:${occurrence}`;
  const compatibleKey = Object.keys(localStorage).find((candidate) => {
    return candidate.startsWith(compatiblePrefix) && candidate.endsWith(compatibleSuffix);
  });

  return compatibleKey ? localStorage.getItem(compatibleKey) : null;
}

function getSavedEditableValue(key, stableKey) {
  return getStorageValueWithLegacy(stableKey) ?? getStorageValueWithLegacy(key);
}

function saveEditableValue(key, stableKey, value) {
  localStorage.setItem(stableKey, value);
  localStorage.setItem(key, value);
}

function cleanCloneForUpload(clone) {
  const clonedBody = clone.querySelector("body");
  clonedBody?.classList.remove("can-edit", "is-editing");

  clone.querySelectorAll("[contenteditable], [spellcheck], [draggable], [data-editable-key], [data-content-editable-key]").forEach((item) => {
    item.removeAttribute("contenteditable");
    item.removeAttribute("spellcheck");
    item.removeAttribute("draggable");
    item.removeAttribute("data-editable-key");
    item.removeAttribute("data-content-editable-key");
  });

  clone.querySelectorAll(".timeline-list-controls, .edit-button.publish, .capability-action, .capability-add, .pill-list-controls, .pill-action, .editable-pill-add, .certificate-action, .certificate-add-card, .certificate-controls, .capability-controls").forEach((item) => item.remove());
  clone.querySelectorAll(".capability-list > span, .editable-pill").forEach((pill) => {
    if (pill.matches(".capability-add, .editable-pill-add")) return;
    const label = pill.querySelector(".capability-label, .pill-label");
    if (label) {
      pill.textContent = label.textContent.trim();
      return;
    }
    pill.textContent = getEditablePillText(pill, ".capability-label, .pill-label");
  });
  clone.querySelectorAll(".nav-links a.is-active").forEach((item) => item.classList.remove("is-active"));

  const clonedEditToggle = clone.querySelector("[data-edit-toggle]");
  if (clonedEditToggle) clonedEditToggle.textContent = "Edit";

  const clonedEditStatus = clone.querySelector("[data-edit-status]");
  if (clonedEditStatus) clonedEditStatus.textContent = "Click Edit to update text";

  const clonedHeroTitle = clone.querySelector("#hero-title");
  if (clonedHeroTitle?.querySelector(".hero-title-line")) {
    clonedHeroTitle.textContent = clonedHeroTitle.textContent.trim().replace(/\s+/g, " ");
  }

  return clone;
}

function getUploadReadyHTML() {
  const clone = cleanCloneForUpload(document.documentElement.cloneNode(true));
  return `<!doctype html>\n${clone.outerHTML}\n`;
}

async function persistPageToUploadFile(options = {}) {
  if (!canSaveToUpload) return;
  if (saveToFileInFlight) {
    saveToFileQueued = true;
    return;
  }

  saveToFileInFlight = true;
  if (!options.silent) setStatus("Saving to upload files...");

  try {
    const response = await fetch("/__save-page", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        path: window.location.pathname,
        html: getUploadReadyHTML(),
      }),
    });

    if (!response.ok) throw new Error(`Save failed: ${response.status}`);
    if (!options.silent) setStatus("Saved to upload files");
  } catch {
    if (!options.silent) setStatus("Saved in browser only - local save server is not running");
  } finally {
    saveToFileInFlight = false;
    if (saveToFileQueued) {
      saveToFileQueued = false;
      persistPageToUploadFile({ silent: true });
    }
  }
}

function scheduleUploadFileSave(options = {}) {
  if (!canSaveToUpload) return;
  window.clearTimeout(saveToFileTimer);
  saveToFileTimer = window.setTimeout(() => persistPageToUploadFile(options), options.delay ?? 700);
}

function saveAllEdits(options = {}) {
  if (!canUseEditor) return;
  editableItems.forEach((item) => {
    const stableKey = item.dataset.editableKey;
    if (!stableKey) return;
    const key = item.dataset.contentEditableKey;
    saveEditableValue(key, stableKey, item.textContent.trim());
  });
  timelineLists.forEach((list, index) => saveTimelineList(list, index, { silent: true }));
  saveCertificateGrid({ silent: true });
  saveCapabilityList({ silent: true });
  saveFitItems({ silent: true });
  scheduleUploadFileSave({ silent: options.silent, delay: options.delay });
  if (!options.silent) setStatus(canSaveToUpload ? "Saved - updating upload files" : "Saved");
}

editableItems.forEach((item, index) => {
  const key = getEditableKey(item, index, editableItems);
  const stableKey = getStableEditableKey(item, editableItems);
  item.dataset.editableKey = stableKey;
  item.dataset.contentEditableKey = key;
  const saved = canUseEditor ? getSavedEditableValue(key, stableKey) : null;

  if (saved !== null) {
    item.textContent = saved;
    saveEditableValue(key, stableKey, saved);
  }

  if (item === heroTitle) {
    formatHeroTitle();
updateFooterYear();
  }

  item.addEventListener("input", () => {
    saveEditableValue(key, stableKey, item.textContent.trim());
    scheduleUploadFileSave();
    setStatus(canSaveToUpload ? "Saved - updating upload files" : "Saved");
  });

  item.addEventListener("paste", (event) => {
    event.preventDefault();
    const text = event.clipboardData.getData("text/plain");
    document.execCommand("insertText", false, text);
  });
});

function getTimelineListKey(index) {
  return `${storagePrefix}timeline-list:${index}`;
}

function saveTimelineList(list, index, options = {}) {
  localStorage.setItem(getTimelineListKey(index), list.innerHTML);
  scheduleUploadFileSave({ silent: options.silent });
  if (!options.silent) setStatus(canSaveToUpload ? "Saved - updating upload files" : "Saved");
}

function focusListItem(item) {
  const selection = window.getSelection();
  const range = document.createRange();
  range.selectNodeContents(item);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
  item.focus();
}

function addTimelineBullet(list, index, afterItem = null) {
  const item = document.createElement("li");
  item.textContent = "New bullet point";
  if (afterItem?.nextSibling) {
    list.insertBefore(item, afterItem.nextSibling);
  } else if (afterItem) {
    list.appendChild(item);
  } else {
    list.appendChild(item);
  }
  syncTimelineListEditing(list);
  saveTimelineList(list, index);
  focusListItem(item);
}

function removeTimelineBullet(list, index, item = null) {
  const items = [...list.querySelectorAll("li")];
  if (items.length <= 1) return;
  const target = item ?? items[items.length - 1];
  const fallback = target.previousElementSibling ?? target.nextElementSibling;
  target.remove();
  saveTimelineList(list, index);
  if (fallback) focusListItem(fallback);
}

function syncTimelineListEditing(list) {
  list.querySelectorAll("li").forEach((item) => {
    item.contentEditable = editing ? "true" : "false";
    item.spellcheck = editing;
  });
}

timelineLists.forEach((list, index) => {
  const savedList = canUseEditor ? getStorageValueWithLegacy(getTimelineListKey(index)) : null;
  if (savedList) {
    list.innerHTML = savedList;
  }

  const controls = document.createElement("div");
  controls.className = "timeline-list-controls";
  controls.innerHTML = `
    <button class="timeline-list-button" type="button">Add bullet</button>
    <button class="timeline-list-button ghost" type="button">Remove last</button>
  `;
  list.after(controls);

  const [addButton, removeButton] = controls.querySelectorAll("button");
  addButton.addEventListener("click", () => addTimelineBullet(list, index));
  removeButton.addEventListener("click", () => removeTimelineBullet(list, index));

  list.addEventListener("input", () => saveTimelineList(list, index));
  list.addEventListener("keydown", (event) => {
    const item = event.target.closest("li");
    if (!editing || !item) return;

    if (event.key === "Enter") {
      event.preventDefault();
      addTimelineBullet(list, index, item);
    }

    if (event.key === "Backspace" && !item.textContent.trim()) {
      event.preventDefault();
      removeTimelineBullet(list, index, item);
    }
  });

  syncTimelineListEditing(list);
});

function getFitItemsKey() {
  return `${storagePrefix}fit-items:v1`;
}

function readFitItem(item) {
  return {
    id: item.dataset.fitId,
    icon: item.querySelector('[data-fit-field="icon"]')?.textContent.trim() || "",
    title: item.querySelector('[data-fit-field="title"]')?.textContent.trim() || "",
    description: item.querySelector('[data-fit-field="description"]')?.textContent.trim() || "",
  };
}

function writeFitItem(item, data) {
  item.querySelector('[data-fit-field="icon"]').textContent = data.icon || "";
  item.querySelector('[data-fit-field="title"]').textContent = data.title || "";
  item.querySelector('[data-fit-field="description"]').textContent = data.description || "";
}

function getSavedFitItems() {
  try {
    const saved = JSON.parse(getStorageValueWithLegacy(getFitItemsKey()));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveFitItems(options = {}) {
  const items = fitItems.map(readFitItem);
  localStorage.setItem(getFitItemsKey(), JSON.stringify(items));
  scheduleUploadFileSave({ silent: options.silent });
  if (!options.silent) setStatus(canSaveToUpload ? "Saved - updating upload files" : "Saved");
}

function syncFitEditing() {
  fitItems.forEach((item) => {
    item.querySelectorAll("[data-fit-field]").forEach((field) => {
      field.contentEditable = editing ? "true" : "false";
      field.spellcheck = editing;
    });
  });
}

if (fitItems.length) {
  const savedById = new Map(getSavedFitItems().map((item) => [item.id, item]));
  fitItems.forEach((item) => {
    const saved = savedById.get(item.dataset.fitId);
    if (saved) writeFitItem(item, saved);
    item.addEventListener("input", saveFitItems);
  });
  syncFitEditing();
}

function getCertificateCardsKey(version = "v2") {
  return `${storagePrefix}certificate-cards:${version}`;
}

const certificateDescriptionMigrations = {
  "Built practical AI-assisted app development skills, including planning, prototyping, and using AI tools to turn ideas into working applications.": "AI-assisted app development, prototyping workflows, and practical use of tools like ChatGPT, Cursor, and GitHub Copilot.",
  "AI-assisted prototyping and app-building skills for learning tools.": "AI-assisted app development, prototyping workflows, and practical use of tools like ChatGPT, Cursor, and GitHub Copilot.",
  "AI app-building for learning tool prototypes.": "AI-assisted app development, prototyping workflows, and practical use of tools like ChatGPT, Cursor, and GitHub Copilot.",
  "Completed training in user-centered design, UX research, wireframing, prototyping, usability testing, and portfolio-based design practice.": "User-centered design, UX research, wireframing, prototyping, usability testing, and portfolio-based design practice.",
  "User research, prototyping, and usability testing for learner-centered product design.": "User-centered design, UX research, wireframing, prototyping, usability testing, and portfolio-based design practice.",
  "UX research and prototyping for learning products.": "User-centered design, UX research, wireframing, prototyping, usability testing, and portfolio-based design practice.",
  "Completed training in project initiation, planning, stakeholder communication, risk management, Agile workflows, and delivery coordination.": "Project planning, stakeholder communication, risk management, Agile workflows, and delivery coordination.",
  "Planning, stakeholder communication, and delivery skills for cross-functional learning projects.": "Project planning, stakeholder communication, risk management, Agile workflows, and delivery coordination.",
  "Project planning for cross-functional learning work.": "Project planning, stakeholder communication, risk management, Agile workflows, and delivery coordination.",
  "Completed marketing management training that supports audience analysis, positioning, communication strategy, and learner-facing product storytelling.": "Audience analysis, positioning, communication strategy, and learner-facing product storytelling.",
  "Audience analysis and positioning for clearer learner-facing communication.": "Audience analysis, positioning, communication strategy, and learner-facing product storytelling.",
  "Audience analysis, positioning, and communication strategy for learner-facing products.": "Audience analysis, positioning, communication strategy, and learner-facing product storytelling.",
  "Audience positioning for learner-facing communication.": "Audience analysis, positioning, communication strategy, and learner-facing product storytelling.",
};

function readCertificateCard(card) {
  const link = card.querySelector(".credential-link");
  return {
    id: card.dataset.certificateId,
    year: card.querySelector('[data-certificate-field="year"]')?.textContent.trim() || "",
    title: card.querySelector('[data-certificate-field="title"]')?.textContent.trim() || "",
    issuer: card.querySelector('[data-certificate-field="issuer"]')?.textContent.trim() || "",
    description: card.querySelector('[data-certificate-field="description"]')?.textContent.trim() || "",
    linkText: link?.textContent.trim() || "View credential",
    url: link?.getAttribute("href") || "#",
  };
}

function getDefaultCertificateCards() {
  if (!certificateGrid) return [];
  return [...certificateGrid.querySelectorAll(".certificate-card")].map(readCertificateCard);
}

function migrateCertificateDescriptions(cards) {
  return cards.map((card) => ({
    ...card,
    description: certificateDescriptionMigrations[card.description] || card.description,
  }));
}

function getSavedCertificateCards() {
  try {
    const current = JSON.parse(getStorageValueWithLegacy(getCertificateCardsKey("v2")));
    if (Array.isArray(current)) return current;
  } catch {}

  try {
    const previous = JSON.parse(getStorageValueWithLegacy(getCertificateCardsKey("v1")));
    return Array.isArray(previous) ? migrateCertificateDescriptions(previous) : [];
  } catch {
    return [];
  }
}

function mergeCertificateCards(defaultCards, savedCards) {
  const savedById = new Map(savedCards.map((card) => [card.id, card]));
  const merged = defaultCards.map((card) => ({ ...card, ...savedById.get(card.id) }));
  const defaultIds = new Set(defaultCards.map((card) => card.id));
  const customCards = savedCards.filter((card) => card.id && !defaultIds.has(card.id));
  return [...merged, ...customCards];
}

function certificateCardTemplate(card) {
  return `
    <article class="certificate-card" data-certificate-id="${card.id}">
      <button class="certificate-action certificate-delete" type="button" data-certificate-delete aria-label="Delete certificate">×</button>
      <span class="certificate-year" data-certificate-field="year"></span>
      <h3 data-certificate-field="title"></h3>
      <p class="certificate-issuer" data-certificate-field="issuer"></p>
      <p data-certificate-field="description"></p>
      <a class="credential-link" data-certificate-field="linkText" href="#" target="_blank" rel="noreferrer"></a>
    </article>
  `;
}

function writeCertificateCard(cardElement, card) {
  cardElement.dataset.certificateId = card.id;
  cardElement.querySelector('[data-certificate-field="year"]').textContent = card.year || "Year";
  cardElement.querySelector('[data-certificate-field="title"]').textContent = card.title || "Certificate Title";
  cardElement.querySelector('[data-certificate-field="issuer"]').textContent = card.issuer || "Issuing organization";
  cardElement.querySelector('[data-certificate-field="description"]').textContent = card.description || "Briefly describe this credential and what it shows about your learning design practice.";
  const link = cardElement.querySelector(".credential-link");
  link.textContent = card.linkText || "View credential";
  link.setAttribute("href", card.url || "#");
}

function renderCertificateCards(cards) {
  if (!certificateGrid) return;
  certificateGrid.innerHTML = cards.map(certificateCardTemplate).join("");
  certificateGrid.querySelectorAll(".certificate-card").forEach((cardElement, index) => {
    writeCertificateCard(cardElement, cards[index]);
  });
  syncCertificateEditing();
}

function saveCertificateGrid(options = {}) {
  if (!certificateGrid) return;
  const cards = [...certificateGrid.querySelectorAll(".certificate-card")].map(readCertificateCard);
  localStorage.setItem(getCertificateCardsKey(), JSON.stringify(cards));
  scheduleUploadFileSave({ silent: options.silent });
  if (!options.silent) setStatus(canSaveToUpload ? "Saved - updating upload files" : "Saved");
}

function syncCertificateEditing() {
  if (!certificateGrid) return;
  certificateGrid.querySelectorAll(".certificate-card").forEach((card) => {
    card.draggable = editing;
  });
  certificateGrid.querySelectorAll("[data-certificate-field]").forEach((item) => {
    item.contentEditable = editing ? "true" : "false";
    item.spellcheck = editing;
  });
  certificateGrid.querySelectorAll(".certificate-action").forEach((button) => {
    button.tabIndex = editing ? 0 : -1;
    button.setAttribute("aria-hidden", editing ? "false" : "true");
  });
}

function createCertificateCard() {
  return {
    id: `custom-${Date.now()}`,
    year: "Year",
    title: "Certificate Title",
    issuer: "Issuing organization",
    description: "Briefly describe this credential and what it shows about your learning design practice.",
    linkText: "View credential",
    url: "#",
  };
}

function addCertificateCard() {
  if (!certificateGrid) return;
  const cards = [...certificateGrid.querySelectorAll(".certificate-card")].map(readCertificateCard);
  cards.push(createCertificateCard());
  renderCertificateCards(cards);
  saveCertificateGrid();
  certificateGrid.querySelector(".certificate-card:last-child h3")?.focus();
}

function deleteCertificateCard(card) {
  if (!certificateGrid || !card) return;
  const cards = [...certificateGrid.querySelectorAll(".certificate-card")].map(readCertificateCard);
  const index = [...certificateGrid.querySelectorAll(".certificate-card")].indexOf(card);
  if (cards.length <= 1 || index < 0) return;
  cards.splice(index, 1);
  renderCertificateCards(cards);
  saveCertificateGrid();
}

function getCertificateDropTarget(event) {
  const card = event.target.closest(".certificate-card");
  if (!card || card === draggedCertificateCard) return null;
  return card;
}

function reorderCertificateByDrag(target, event) {
  if (!draggedCertificateCard || !target || draggedCertificateCard === target) return;
  const targetBox = target.getBoundingClientRect();
  const shouldPlaceAfter = event.clientX > targetBox.left + targetBox.width / 2;
  certificateGrid.insertBefore(draggedCertificateCard, shouldPlaceAfter ? target.nextSibling : target);
  saveCertificateGrid({ silent: true });
  setStatus(canSaveToUpload ? "Order saved - updating upload files" : "Order saved");
}

function createCertificateAddButton() {
  if (!certificateGrid || certificateGrid.parentElement.querySelector(".certificate-add-card")) return;
  const button = document.createElement("button");
  button.className = "certificate-add-card";
  button.type = "button";
  button.setAttribute("aria-label", "Add certificate");
  button.textContent = "+";
  button.addEventListener("click", addCertificateCard);
  certificateGrid.after(button);
}

if (certificateGrid) {
  const defaultCards = getDefaultCertificateCards();
  const savedCards = canUseEditor ? getSavedCertificateCards() : [];
  renderCertificateCards(mergeCertificateCards(defaultCards, savedCards));

  certificateGrid.addEventListener("input", saveCertificateGrid);
  certificateGrid.addEventListener("click", (event) => {
    const link = event.target.closest(".credential-link");
    if (!editing || !link) return;
    event.preventDefault();
    const nextHref = window.prompt("Paste the credential URL, or leave # if there is no public link yet.", link.getAttribute("href") || "#");
    if (nextHref === null) return;
    link.setAttribute("href", nextHref.trim() || "#");
    saveCertificateGrid();
  });
  certificateControls?.remove();
  createCertificateAddButton();
  certificateGrid.addEventListener("click", (event) => {
    if (!editing) return;
    const deleteButton = event.target.closest("[data-certificate-delete]");
    if (!deleteButton) return;
    deleteCertificateCard(deleteButton.closest(".certificate-card"));
  });
  certificateGrid.addEventListener("dragstart", (event) => {
    if (!editing) return;
    const card = event.target.closest(".certificate-card");
    if (!card) return;
    draggedCertificateCard = card;
    card.classList.add("is-dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", card.textContent.trim());
  });
  certificateGrid.addEventListener("dragover", (event) => {
    if (!editing || !draggedCertificateCard) return;
    const target = getCertificateDropTarget(event);
    if (!target) return;
    event.preventDefault();
    reorderCertificateByDrag(target, event);
  });
  certificateGrid.addEventListener("dragend", () => {
    draggedCertificateCard?.classList.remove("is-dragging");
    draggedCertificateCard = null;
  });
  syncCertificateEditing();
}

function getEditablePillGroupKey(group, index) {
  return `${storagePrefix}pill-group:${group.dataset.pillGroupId || index}:v1`;
}

function getEditablePillItemTag(group) {
  return group.matches("ul") ? "li" : "span";
}

function getEditablePillValues(group) {
  return [...group.querySelectorAll(":scope > li, :scope > span")]
    .filter((pill) => !pill.matches(".editable-pill-add"))
    .map((pill) => getEditablePillText(pill, ".pill-label"))
    .filter(Boolean);
}

function renderEditablePillGroup(group, values) {
  const tag = getEditablePillItemTag(group);
  const addTag = tag === "li" ? "li" : "span";
  group.innerHTML = `${values.map((value) => `
    <${tag} class="editable-pill">
      <span class="pill-label">${escapeHTML(value)}</span>
      <button class="pill-action pill-delete" type="button" data-pill-delete aria-label="Delete tag">×</button>
    </${tag}>`).join("")}
    <${addTag} class="editable-pill-add"><button class="pill-add-button" type="button" data-pill-add aria-label="Add tag">+</button></${addTag}>`;
  syncEditablePillEditing(group);
}

function syncEditablePillEditing(group = null) {
  const groups = group ? [group] : editablePillGroups;
  groups.forEach((currentGroup) => {
    currentGroup.querySelectorAll(".editable-pill").forEach((pill) => {
      pill.draggable = editing;
    });
    currentGroup.querySelectorAll(".pill-label").forEach((label) => {
      label.contentEditable = editing ? "true" : "false";
      label.spellcheck = editing;
    });
    currentGroup.querySelectorAll(".pill-action").forEach((button) => {
      button.tabIndex = editing ? 0 : -1;
      button.setAttribute("aria-hidden", editing ? "false" : "true");
    });
  });
}

function saveEditablePillGroup(group, options = {}) {
  const key = group.dataset.pillStorageKey;
  if (!key) return;
  localStorage.setItem(key, JSON.stringify(getEditablePillValues(group)));
  scheduleUploadFileSave({ silent: options.silent });
  if (!options.silent) setStatus(canSaveToUpload ? "Saved - updating upload files" : "Saved");
}

function getSavedEditablePillGroup(group) {
  try {
    const saved = JSON.parse(getStorageValueWithLegacy(group.dataset.pillStorageKey));
    return Array.isArray(saved) && saved.length ? saved : null;
  } catch {
    return null;
  }
}

function addEditablePill(group) {
  const values = getEditablePillValues(group);
  values.push("New tag");
  renderEditablePillGroup(group, values);
  saveEditablePillGroup(group);
  group.querySelector(".editable-pill:last-child .pill-label")?.focus();
}

function deleteEditablePill(group, pill) {
  const values = getEditablePillValues(group);
  const index = [...group.querySelectorAll(".editable-pill")].indexOf(pill);
  if (values.length <= 1 || index < 0) return;
  values.splice(index, 1);
  renderEditablePillGroup(group, values);
  saveEditablePillGroup(group);
}

function getEditablePillDropTarget(event) {
  const pill = event.target.closest(".editable-pill");
  if (!pill || pill === draggedEditablePill) return null;
  return pill;
}

function reorderEditablePillByDrag(group, target, event) {
  if (!draggedEditablePill || !target || draggedEditablePill === target) return;
  const targetBox = target.getBoundingClientRect();
  const shouldPlaceAfter = event.clientX > targetBox.left + targetBox.width / 2;
  group.insertBefore(draggedEditablePill, shouldPlaceAfter ? target.nextSibling : target);
  saveEditablePillGroup(group, { silent: true });
  setStatus(canSaveToUpload ? "Order saved - updating upload files" : "Order saved");
}

function setupEditablePillGroups() {
  editablePillGroups.forEach((group, index) => {
    group.dataset.pillStorageKey = getEditablePillGroupKey(group, index);
    const defaultValues = getEditablePillValues(group);
    renderEditablePillGroup(group, getSavedEditablePillGroup(group) ?? defaultValues);

    group.addEventListener("input", () => saveEditablePillGroup(group));
    group.addEventListener("click", (event) => {
      if (!editing) return;
      if (event.target.closest("[data-pill-add]")) {
        addEditablePill(group);
        return;
      }
      const deleteButton = event.target.closest("[data-pill-delete]");
      if (!deleteButton) return;
      const pill = deleteButton.closest(".editable-pill");
      if (pill) deleteEditablePill(group, pill);
    });
    group.addEventListener("dragstart", (event) => {
      if (!editing) return;
      const pill = event.target.closest(".editable-pill");
      if (!pill) return;
      draggedEditablePill = pill;
      pill.classList.add("is-dragging");
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", pill.textContent.trim());
    });
    group.addEventListener("dragover", (event) => {
      if (!editing || !draggedEditablePill) return;
      const target = getEditablePillDropTarget(event);
      if (!target || target.parentElement !== group) return;
      event.preventDefault();
      reorderEditablePillByDrag(group, target, event);
    });
    group.addEventListener("dragend", () => {
      draggedEditablePill?.classList.remove("is-dragging");
      draggedEditablePill = null;
    });
  });
}

if (editablePillGroups.length) {
  setupEditablePillGroups();
}

function getCapabilityListKey() {
  return `${storagePrefix}capability-list:v1`;
}

function getCapabilitySkills() {
  if (!capabilityList) return [];
  return [...capabilityList.querySelectorAll(":scope > span")]
    .filter((pill) => !pill.matches(".capability-add"))
    .map((pill) => getEditablePillText(pill, ".capability-label"))
    .filter(Boolean);
}

function saveCapabilityList(options = {}) {
  if (!capabilityList) return;
  localStorage.setItem(getCapabilityListKey(), JSON.stringify(getCapabilitySkills()));
  scheduleUploadFileSave({ silent: options.silent });
  if (!options.silent) setStatus(canSaveToUpload ? "Saved - updating upload files" : "Saved");
}

function syncCapabilityEditing() {
  if (!capabilityList) return;
  capabilityList.querySelectorAll(".capability-pill").forEach((pill) => {
    pill.draggable = editing;
  });
  capabilityList.querySelectorAll(".capability-label").forEach((skill) => {
    skill.contentEditable = editing ? "true" : "false";
    skill.spellcheck = editing;
  });
  capabilityList.querySelectorAll(".capability-action").forEach((button) => {
    button.tabIndex = editing ? 0 : -1;
    button.setAttribute("aria-hidden", editing ? "false" : "true");
  });
}

function renderCapabilityList(skills) {
  if (!capabilityList) return;
  capabilityList.innerHTML = `${skills.map((skill) => `
    <span class="capability-pill">
      <span class="capability-label">${escapeHTML(skill)}</span>
      <button class="capability-action capability-delete" type="button" data-capability-delete aria-label="Delete skill">×</button>
    </span>`).join("")}
    <span class="capability-add"><button class="capability-add-button" type="button" data-capability-add aria-label="Add skill">+</button></span>`;
  syncCapabilityEditing();
}

function getSavedCapabilityList() {
  try {
    const saved = JSON.parse(getStorageValueWithLegacy(getCapabilityListKey()));
    return Array.isArray(saved) && saved.length ? saved : null;
  } catch {
    return null;
  }
}

function addCapabilitySkill() {
  if (!capabilityList) return;
  const skills = getCapabilitySkills();
  skills.push("New skill");
  renderCapabilityList(skills);
  saveCapabilityList();
  capabilityList.querySelector(".capability-pill:last-child .capability-label")?.focus();
}

function removeCapabilitySkill() {
  if (!capabilityList) return;
  const skills = getCapabilitySkills();
  if (skills.length <= 1) return;
  skills.pop();
  renderCapabilityList(skills);
  saveCapabilityList();
}

function moveCapabilitySkill(index, direction) {
  const skills = getCapabilitySkills();
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= skills.length) return;
  [skills[index], skills[nextIndex]] = [skills[nextIndex], skills[index]];
  renderCapabilityList(skills);
  saveCapabilityList();
  capabilityList.querySelectorAll(".capability-pill")[nextIndex]?.querySelector(".capability-label")?.focus();
}

function deleteCapabilitySkill(index) {
  const skills = getCapabilitySkills();
  if (skills.length <= 1) return;
  skills.splice(index, 1);
  renderCapabilityList(skills);
  saveCapabilityList();
}

function getCapabilityDropTarget(event) {
  const pill = event.target.closest(".capability-pill");
  if (!pill || pill === draggedCapabilitySkill) return null;
  return pill;
}

function reorderCapabilityByDrag(target, event) {
  if (!draggedCapabilitySkill || !target || draggedCapabilitySkill === target) return;
  const targetBox = target.getBoundingClientRect();
  const shouldPlaceAfter = event.clientX > targetBox.left + targetBox.width / 2;
  capabilityList.insertBefore(draggedCapabilitySkill, shouldPlaceAfter ? target.nextSibling : target);
  saveCapabilityList();
}

if (capabilityList) {
  const defaultSkills = getCapabilitySkills();
  renderCapabilityList(getSavedCapabilityList() ?? defaultSkills);
  capabilityList.addEventListener("input", saveCapabilityList);
  capabilityList.addEventListener("click", (event) => {
    if (!editing) return;
    if (event.target.closest("[data-capability-add]")) {
      addCapabilitySkill();
      return;
    }
    const pill = event.target.closest(".capability-pill");
    if (!pill) return;
    const index = [...capabilityList.querySelectorAll(".capability-pill")].indexOf(pill);
    if (event.target.closest("[data-capability-delete]")) {
      deleteCapabilitySkill(index);
    }
  });
  capabilityList.addEventListener("dragstart", (event) => {
    if (!editing) return;
    const pill = event.target.closest(".capability-pill");
    if (!pill) return;
    draggedCapabilitySkill = pill;
    pill.classList.add("is-dragging");
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", pill.textContent.trim());
  });
  capabilityList.addEventListener("dragover", (event) => {
    if (!editing || !draggedCapabilitySkill) return;
    const target = getCapabilityDropTarget(event);
    if (!target) return;
    event.preventDefault();
    reorderCapabilityByDrag(target, event);
  });
  capabilityList.addEventListener("dragend", () => {
    draggedCapabilitySkill?.classList.remove("is-dragging");
    draggedCapabilitySkill = null;
  });
  capabilityControls?.remove();
  syncCapabilityEditing();
}

function getSavedProfileCrop() {
  try {
    return { ...defaultProfileCrop, ...JSON.parse(getStorageValueWithLegacy(profileCropKey)) };
  } catch {
    return defaultProfileCrop;
  }
}

function applyProfileCrop(crop) {
  if (!profileCropPreview) return;
  profileCropPreview.style.setProperty("--profile-zoom", crop.zoom);
  profileCropPreview.style.setProperty("--profile-x", `${crop.x}px`);
  profileCropPreview.style.setProperty("--profile-y", `${crop.y}px`);
}

function syncProfileCropInputs(crop) {
  profileCropInputs.forEach((input) => {
    input.value = crop[input.dataset.profileCropInput];
  });
}

if (canUseEditor && profileCropPreview && profileCropInputs.length) {
  const savedCrop = getSavedProfileCrop();
  applyProfileCrop(savedCrop);
  syncProfileCropInputs(savedCrop);

  profileCropInputs.forEach((input) => {
    input.addEventListener("input", () => {
      const nextCrop = profileCropInputs.reduce((crop, currentInput) => {
        crop[currentInput.dataset.profileCropInput] = Number(currentInput.value);
        return crop;
      }, {});

      applyProfileCrop(nextCrop);
      localStorage.setItem(profileCropKey, JSON.stringify(nextCrop));
      scheduleUploadFileSave();
      setStatus(canSaveToUpload ? "Photo crop saved - updating upload files" : "Photo crop saved");
    });
  });
}

async function readGitHubPublishStatus(options = {}) {
  if (!canSaveToUpload || !publishGithubButton) return;
  try {
    const response = await fetch("/__github-status");
    const data = await response.json();
    publishGithubButton.disabled = !data.ready;
    publishGithubButton.title = data.ready ? `Connected to ${data.remote}` : data.message;
    if (!data.ready && !options.quiet) setStatus(data.message, "error");
  } catch {
    publishGithubButton.disabled = true;
    publishGithubButton.title = "Local GitHub publish service is not running.";
    if (!options.quiet) setStatus("Local publish service is not running", "error");
  }
}

async function publishToGitHub() {
  if (!canSaveToUpload || !publishGithubButton) return;
  publishGithubButton.disabled = true;
  publishGithubButton.classList.add("is-publishing");
  publishGithubButton.textContent = "Publishing...";
  setStatus("Publish clicked - saving latest edits", "working");

  try {
    saveAllEdits({ silent: true, delay: 0 });
    await persistPageToUploadFile({ silent: true });
    setStatus("Sending updates to GitHub...", "working");

    const response = await fetch("/__publish-github", { method: "POST" });
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.message || "Publish failed");

    const successMessage = data.message === "No new changes to publish"
      ? "Nothing new to publish - GitHub is already current"
      : "Published to GitHub - live site updates in 1-2 min";
    setStatus(successMessage, "success");
  } catch (error) {
    setStatus(`Publish failed: ${error.message || "please try again"}`, "error");
  } finally {
    publishGithubButton.textContent = "Publish to GitHub";
    publishGithubButton.classList.remove("is-publishing");
    readGitHubPublishStatus({ quiet: true });
  }
}

publishGithubButton?.addEventListener("click", publishToGitHub);
readGitHubPublishStatus();

function setStatus(message, state = "") {
  if (!editStatus) return;
  editStatus.textContent = message;
  editStatus.classList.remove("is-working", "is-success", "is-error");
  if (state) editStatus.classList.add(`is-${state}`);
}

function setEditing(nextEditing) {
  if (!canUseEditor) return;
  if (nextEditing) {
    restoreHeroTitleText();
  }
  if (editing && !nextEditing) {
    saveAllEdits({ silent: true });
  }
  editing = nextEditing;
  document.body.classList.toggle("is-editing", editing);
  syncEditablePillEditing();
  syncCertificateEditing();
  editableItems.forEach((item) => {
    item.contentEditable = editing ? "true" : "false";
    item.spellcheck = editing;
  });
  timelineLists.forEach(syncTimelineListEditing);
  syncCertificateEditing();
  syncCapabilityEditing();
  syncFitEditing();
  editToggle.textContent = editing ? "Done" : "Edit";
  if (!editing) {
    formatHeroTitle();
  }
  setStatus(editing ? "Click any highlighted text" : (canSaveToUpload ? "Edits saved to upload files" : "Edits saved in this browser"));
}

editToggle?.addEventListener("click", () => {
  setEditing(!editing);
});

document.addEventListener("pointerdown", (event) => {
  if (!editing) return;
  if (event.target.closest("[contenteditable='true'], .edit-toolbar, .timeline-list-controls, .certificate-card, .certificate-action, .certificate-add-card, .capability-pill, .capability-action, .capability-add, .editable-pill, .editable-pill-add, .pill-action")) return;
  saveAllEdits({ silent: true });
  setEditing(false);
});

window.addEventListener("beforeunload", () => {
  saveAllEdits({ silent: true, delay: 0 });
});
if (canSaveToUpload) {
  window.addEventListener("load", () => {
    saveAllEdits({ silent: true, delay: 1200 });
  });
}


editReset?.addEventListener("click", () => {
  if (!canUseEditor) return;
  const shouldReset = window.confirm("Reset all edited text back to the original version?");
  if (!shouldReset) return;

  Object.keys(localStorage)
    .filter((key) => key.startsWith(storagePrefix))
    .forEach((key) => localStorage.removeItem(key));
  window.location.reload();
});

linkedCards.forEach((card) => {
  const openCardLink = () => {
    if (editing) return;
    window.location.href = card.dataset.cardLink;
  };

  card.addEventListener("click", (event) => {
    if (event.target.closest("a, button")) return;
    openCardLink();
  });

  card.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    openCardLink();
  });
});
