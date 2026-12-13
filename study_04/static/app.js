// 1단계: 냉장고 사진 업로드 → 서버(/api/ingredients)에서 재료 인식 → 목록 편집·확정
// API 키는 서버에만 있다. 이 파일은 서버 API만 호출한다.

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const CLIENT_TIMEOUT_MS = 4 * 60 * 1000; // 429 재시도(최대 150초 대기)를 포함해 3분 이상
const STORAGE_KEY = "fridge.confirmedIngredients";
const CONFIDENCE_LABEL = { high: "확실", medium: "대체로 확실", low: "확인 필요" };

const $ = (id) => document.getElementById(id);
const fileInput = $("file-input");
const dropzone = $("dropzone");
const preview = $("preview");
const dropHint = $("drop-hint");
const recognizeBtn = $("recognize-btn");
const statusEl = $("status");
const resultSection = $("result-section");
const listEl = $("ingredient-list");
const notesEl = $("notes");
const emptyEl = $("empty");
const confirmMsg = $("confirm-msg");

let selectedFile = null;
let ingredients = []; // [{name, quantity, confidence}]
let busy = false;

function setStatus(message, kind = "") {
  statusEl.textContent = message;
  statusEl.className = "status" + (kind ? " " + kind : "");
}

// ---------- 사진 선택 ----------

function selectFile(file) {
  if (!file) return;
  if (!ALLOWED_TYPES.includes(file.type)) {
    setStatus("JPG, PNG, WEBP 이미지만 올릴 수 있어요.", "error");
    return;
  }
  if (file.size > MAX_BYTES) {
    setStatus("이미지는 10MB 이하만 올릴 수 있어요.", "error");
    return;
  }
  selectedFile = file;
  if (preview.src) URL.revokeObjectURL(preview.src);
  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
  dropHint.hidden = true;
  recognizeBtn.disabled = busy;
  setStatus("");
  hideAnalysisAlert();
  if (resultSource === "photo") setResultSource("stale-photo");
}

fileInput.addEventListener("change", () => selectFile(fileInput.files[0]));

["dragenter", "dragover"].forEach((type) =>
  dropzone.addEventListener(type, (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  })
);
["dragleave", "drop"].forEach((type) =>
  dropzone.addEventListener(type, (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
  })
);
dropzone.addEventListener("drop", (e) => selectFile(e.dataTransfer.files[0]));

// ---------- 재료 인식 ----------

async function readNdjson(response, onEvent) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    let newline;
    while ((newline = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) onEvent(JSON.parse(line));
    }
    if (done) break;
  }
}

async function recognize() {
  if (!selectedFile || busy) return;
  busy = true;
  recognizeBtn.disabled = true;
  hideAnalysisAlert();
  setStatus("사진을 보내고 있어요...", "busy");

  const form = new FormData();
  form.append("image", selectedFile);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  let finished = false;

  try {
    const res = await fetch("/api/ingredients", { method: "POST", body: form, signal: controller.signal });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `요청에 실패했어요 (HTTP ${res.status}).`);
    }
    await readNdjson(res, (event) => {
      if (event.type === "status") {
        setStatus(event.message, "busy");
      } else if (event.type === "retry") {
        setStatus(
          `무료 모델 사용자가 많아 ${event.wait}초 뒤 다시 시도해요 (${event.attempt}/${event.max}).`,
          "busy"
        );
      } else if (event.type === "result") {
        finished = true;
        renderDiagnostics($("diag-ingredients"), event.diagnostics);
        if (event.ingredients.length === 0) {
          // 분석은 끝났지만 재료를 하나도 찾지 못함: 성공처럼 보이지 않게 따로 알린다.
          setStatus("");
          showAnalysisAlert("empty", event.notes);
          showResult(event, "photo-empty");
        } else {
          showResult(event, "photo");
          setStatus(`AI가 사진에서 재료 ${event.ingredients.length}개를 찾았어요. 틀린 것은 고쳐 주세요.`);
        }
      } else if (event.type === "error") {
        finished = true;
        renderDiagnostics($("diag-ingredients"), event.diagnostics);
        failAnalysis(event.error, event.diagnostics);
      }
    });
    if (!finished) throw new Error("서버 응답이 중간에 끊겨 분석 결과를 받지 못했어요.");
  } catch (err) {
    const message = err.name === "AbortError"
      ? "4분 동안 응답이 없어 분석을 중단했어요."
      : err.message || "알 수 없는 오류가 발생했어요.";
    failAnalysis(message, null);
  } finally {
    clearTimeout(timer);
    busy = false;
    recognizeBtn.disabled = !selectedFile;
  }
}

recognizeBtn.addEventListener("click", recognize);

// 사진 인식이 안 될 때(무료 모델 한도 등)도 재료를 직접 넣어 레시피를 받을 수 있게 한다.
$("manual-btn").addEventListener("click", () => {
  if (resultSection.hidden || resultSource === "failed-empty") {
    showResult({ ingredients: [], notes: "" }, "manual");
  }
  $("add-name").focus();
});

// ---------- 재료 목록 편집 ----------

function showResult({ ingredients: items, notes }, source) {
  ingredients = items.map((i) => ({ ...i }));
  setResultSource(source);
  notesEl.textContent = notes || "";
  notesEl.hidden = !notes;
  confirmMsg.textContent = "";
  resultSection.hidden = false;
  renderList();
  resultSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderList() {
  listEl.replaceChildren();
  ingredients.forEach((item, index) => {
    const li = document.createElement("li");
    if (item.confidence === "low") li.classList.add("low");

    const name = document.createElement("input");
    name.value = item.name;
    name.maxLength = 40;
    name.setAttribute("aria-label", "재료 이름");
    name.addEventListener("input", () => (item.name = name.value));

    const qty = document.createElement("input");
    qty.value = item.quantity;
    qty.maxLength = 20;
    qty.setAttribute("aria-label", `${item.name} 수량`);
    qty.addEventListener("input", () => (item.quantity = qty.value));

    const badge = document.createElement("span");
    badge.className = `badge ${item.confidence}`;
    badge.textContent = CONFIDENCE_LABEL[item.confidence] || item.confidence;

    const del = document.createElement("button");
    del.type = "button";
    del.textContent = "삭제";
    del.setAttribute("aria-label", `${item.name} 삭제`);
    del.addEventListener("click", () => {
      ingredients.splice(index, 1);
      renderList();
    });

    li.append(name, qty, badge, del);
    listEl.append(li);
  });
  emptyEl.hidden = ingredients.length > 0;
}

$("add-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("add-name").value.trim();
  if (!name) return;
  // 사용자가 직접 넣은 재료는 확실한 것으로 본다.
  ingredients.push({ name, quantity: $("add-qty").value.trim() || "알 수 없음", confidence: "high" });
  $("add-name").value = "";
  $("add-qty").value = "";
  renderList();
  $("add-name").focus();
});

$("confirm-btn").addEventListener("click", () => {
  const confirmed = ingredients
    .map((i) => ({ name: i.name.trim(), quantity: i.quantity.trim() || "알 수 없음" }))
    .filter((i) => i.name);
  if (confirmed.length === 0) {
    confirmMsg.textContent = "재료가 하나 이상 있어야 해요.";
    confirmMsg.className = "status error";
    return;
  }
  // 2단계(레시피 추천)에서 이 목록을 입력으로 쓴다.
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(confirmed));
  confirmMsg.textContent = "";
  openRecipeSection(confirmed);
});

// ---------- 2단계: 레시피 추천 ----------

const recipeSection = $("recipe-section");
const recipeBtn = $("recipe-btn");
const moreBtn = $("more-btn");
const recipeStatus = $("recipe-status");
const cardsEl = $("recipe-cards");
const detailEl = $("recipe-detail");
const mustUseList = $("must-use-list");

let confirmedIngredients = [];
let shownTitles = []; // "다른 레시피 추천" 때 제외할 제목(F2-6)
let recipeBusy = false;

function setRecipeStatus(message, kind = "") {
  recipeStatus.textContent = message;
  recipeStatus.className = "status" + (kind ? " " + kind : "");
}

function openRecipeSection(confirmed) {
  const changed = JSON.stringify(confirmed) !== JSON.stringify(confirmedIngredients);
  confirmedIngredients = confirmed;
  const checked = new Set(
    [...mustUseList.querySelectorAll("input:checked")].map((c) => c.value)
  );
  mustUseList.replaceChildren(
    ...confirmed.map((item) => {
      const label = document.createElement("label");
      const box = document.createElement("input");
      box.type = "checkbox";
      box.value = item.name;
      box.checked = checked.has(item.name);
      label.append(box, item.name);
      return label;
    })
  );
  if (changed) {
    // 재료가 바뀌면 이전 추천은 더 이상 맞지 않으므로 지운다.
    shownTitles = [];
    cardsEl.replaceChildren();
    detailEl.hidden = true;
    moreBtn.hidden = true;
    setRecipeStatus("");
  }
  recipeSection.hidden = false;
  if (typeof applyProfileDefaults === "function") applyProfileDefaults();
  recipeSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function readOptions() {
  return {
    max_minutes: $("opt-minutes").value ? Number($("opt-minutes").value) : null,
    servings: Number($("opt-servings").value),
    cuisine: $("opt-cuisine").value || null,
    must_use: [...mustUseList.querySelectorAll("input:checked")].map((c) => c.value),
  };
}

// 조건을 바꾸면 처음부터 다시 추천한다(이전 제목 제외 목록 초기화).
$("options-form").addEventListener("change", () => {
  shownTitles = [];
  moreBtn.hidden = true;
});

async function requestRecipes(more) {
  if (recipeBusy || confirmedIngredients.length === 0) return;
  recipeBusy = true;
  recipeBtn.disabled = moreBtn.disabled = true;
  if (!more) shownTitles = [];
  setRecipeStatus("레시피를 요청하고 있어요...", "busy");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  let finished = false;
  try {
    const res = await fetch("/api/recipes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ingredients: confirmedIngredients,
        options: readOptions(),
        exclude_titles: shownTitles,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error || `요청에 실패했어요 (HTTP ${res.status}).`);
    }
    await readNdjson(res, (event) => {
      if (event.type === "status") {
        setRecipeStatus(event.message, "busy");
      } else if (event.type === "retry") {
        setRecipeStatus(
          `무료 모델 사용자가 많아 ${event.wait}초 뒤 다시 시도해요 (${event.attempt}/${event.max}).`,
          "busy"
        );
      } else if (event.type === "result") {
        finished = true;
        renderDiagnostics($("diag-recipes"), event.diagnostics);
        if (typeof showProfileApplied === "function") showProfileApplied(event.profile_applied);
        shownTitles.push(...event.recipes.map((r) => r.title));
        renderRecipes(event.recipes);
        setRecipeStatus(
          event.recipes.length < 3
            ? `조건에 맞는 레시피를 ${event.recipes.length}개만 찾았어요.`
            : "레시피 3개를 추천했어요. 카드를 눌러 자세히 보세요."
        );
        moreBtn.hidden = false;
      } else if (event.type === "error") {
        finished = true;
        renderDiagnostics($("diag-recipes"), event.diagnostics);
        setRecipeStatus(event.error, "error");
      }
    });
    if (!finished) throw new Error("서버 응답이 중간에 끊겼어요. 다시 시도해 주세요.");
  } catch (err) {
    const message = err.name === "AbortError"
      ? "응답이 너무 오래 걸려요. 잠시 후 다시 시도해 주세요."
      : err.message || "알 수 없는 오류가 발생했어요.";
    setRecipeStatus(message, "error");
  } finally {
    clearTimeout(timer);
    recipeBusy = false;
    recipeBtn.disabled = moreBtn.disabled = false;
  }
}

recipeBtn.addEventListener("click", () => requestRecipes(false));
moreBtn.addEventListener("click", () => requestRecipes(true));

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function renderRecipes(recipes) {
  detailEl.hidden = true;
  cardsEl.replaceChildren(
    ...recipes.map((recipe) => {
      const enough = recipe.missing.length === 0;
      const card = el(
        "button",
        { type: "button", className: "recipe-card" },
        el("strong", {}, recipe.title),
        el("span", { className: "summary" }, recipe.summary),
        el(
          "span",
          { className: "meta" },
          el("span", {}, `${recipe.minutes}분`),
          el("span", {}, recipe.difficulty),
          el("span", {}, `${recipe.servings}인분`),
          el("span", { className: enough ? "ok" : "short" },
            enough ? "재료 충분" : `부족 ${recipe.missing.length}개`)
        )
      );
      card.addEventListener("click", () => {
        cardsEl.querySelectorAll(".recipe-card").forEach((c) => c.classList.remove("selected"));
        card.classList.add("selected");
        showRecipe(recipe);
      });
      return card;
    })
  );
}

function showRecipe(recipe, target = detailEl, extra = null) {
  const owned = recipe.ingredients.filter((i) => i.have);
  const missing = recipe.ingredients.filter((i) => !i.have);
  const ingList = (items, cls) =>
    el("ul", { className: "ings" },
      ...items.map((i) => el("li", { className: cls }, i.amount ? `${i.name} ${i.amount}` : i.name)));

  const parts = [
    el("h3", {}, recipe.title),
    el("p", { className: "summary" }, recipe.summary),
    el("div", { className: "meta" },
      el("span", {}, `${recipe.minutes}분`),
      el("span", {}, recipe.difficulty),
      el("span", {}, `${recipe.servings}인분`)),
    el("h4", {}, `있는 재료 (${owned.length})`),
    ingList(owned, ""),
  ];
  if (missing.length) {
    parts.push(el("h4", {}, `더 필요한 재료 (${missing.length})`), ingList(missing, "missing"));
  }
  parts.push(el("h4", {}, "만드는 법"), el("ol", {}, ...recipe.steps.map((s) => el("li", {}, s))));
  if (recipe.tips) parts.push(el("p", { className: "tips" }, `팁: ${recipe.tips}`));
  // 3단계: 추천 결과에는 저장 영역, 저장 레시피 보기에는 메모·삭제 영역(account.js)을 붙인다.
  if (target === detailEl && typeof buildSaveArea === "function") parts.push(buildSaveArea(recipe));
  if (extra) parts.push(extra);

  target.replaceChildren(...parts);
  target.hidden = false;
  target.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- 실행 점검 결과 표시 ----------
// 서버가 result·error 이벤트에 붙여 보내는 diagnostics를 보여 준다.
// 정상이면 접힌 한 줄 요약, 주의·실패면 펼쳐서 문제 목록을 보여 준다.

const DIAG_LABEL = { ok: "정상", warn: "주의", error: "실패" };

function renderDiagnostics(target, diag) {
  if (!diag) {
    target.hidden = true;
    return;
  }
  const t = diag.tokens;
  const summary = el(
    "summary", {},
    el("span", { className: `diag-badge ${diag.status}` }, `실행 점검: ${DIAG_LABEL[diag.status]}`),
    ` ${diag.model} · ${diag.elapsed}초 · HTTP ${diag.http_calls}회(429 ${diag.rate_limited}회)`
  );
  const body = [];
  if (diag.result) body.push(el("p", {}, `결과: ${diag.result}`));
  body.push(el("p", {}, `토큰: 입력 ${t.prompt} · 출력 ${t.completion} (그중 추론 ${t.reasoning})`));
  if (diag.issues.length) {
    body.push(el("ul", { className: "diag-issues" },
      ...diag.issues.map((i) => el("li", { className: i.level }, i.message))));
  } else {
    body.push(el("p", {}, "API 호출과 모델 응답 모두 문제없었어요."));
  }
  target.replaceChildren(summary, ...body);
  target.open = diag.status !== "ok";
  target.hidden = false;
}

// ---------- 사진 분석 실패·결과 출처 표시 ----------
// 분석에 실패하면 실패했다고 분명히 보여 주고, 화면에 남아 있는 재료 목록이
// 이번 사진의 분석 결과인지 아닌지를 항상 표시한다.

const analysisAlert = $("analysis-alert");
const resultSourceEl = $("result-source");
let resultSource = null; // photo | photo-empty | manual | stale-photo | failed-keep | failed-empty

const SOURCE_TEXT = {
  photo: ["ok", "AI가 이 사진을 분석한 결과예요."],
  "photo-empty": ["warn", "AI가 사진을 분석했지만 재료를 찾지 못했어요. 재료를 직접 추가할 수 있어요."],
  manual: ["info", "직접 입력한 재료 목록이에요. 사진 분석 결과가 아니에요."],
  "stale-photo": ["warn", "이 목록은 이전에 분석한 사진의 결과예요. 새로 고른 사진은 아직 분석하지 않았어요."],
  "failed-keep": ["error", "방금 사진 분석은 실패했어요. 아래 목록은 이번 사진의 분석 결과가 아니에요(이전 결과 또는 직접 입력)."],
  "failed-empty": ["error", "사진 분석에 실패해 인식된 재료가 없어요. 재료를 직접 추가할 수 있어요."],
};

function setResultSource(source) {
  resultSource = source;
  const [kind, text] = SOURCE_TEXT[source] || ["info", ""];
  resultSourceEl.textContent = text;
  resultSourceEl.className = `result-source ${kind}`;
  emptyEl.textContent = source === "manual" || source === "failed-empty"
    ? "아직 재료가 없어요. 아래에서 재료를 추가해 주세요."
    : "인식된 재료가 없어요. 직접 추가하거나 다른 사진을 올려 주세요.";
}

function hideAnalysisAlert() {
  analysisAlert.hidden = true;
  analysisAlert.replaceChildren();
}

// diagnostics에서 사용자에게 보여 줄 실패 원인을 고른다.
function failureCause(diag) {
  if (!diag) return "";
  if (diag.rate_limited > 0 && diag.successful_calls === 0) {
    return `무료 AI 모델(${diag.model}) 사용자가 많아 ${diag.rate_limited}번 요청했지만 모두 거절(429)됐어요.`;
  }
  const err = diag.issues.find((i) => i.level === "error");
  return err ? err.message : "";
}

function showAnalysisAlert(kind, detail, cause) {
  const failed = kind === "failed";
  const children = [
    el("strong", {}, failed ? "사진 분석에 실패했어요" : "사진에서 재료를 찾지 못했어요"),
    el("p", {}, failed
      ? "AI가 이 사진을 분석하지 못해 인식된 재료가 없어요."
      : "AI가 사진을 분석했지만 식재료를 하나도 찾지 못했어요."),
  ];
  if (detail) children.push(el("p", {}, failed ? `이유: ${detail}` : `AI 설명: ${detail}`));
  if (cause && cause !== detail) children.push(el("p", { className: "cause" }, `원인: ${cause}`));

  const retry = el("button", { type: "button", className: "primary" }, "다시 분석하기");
  retry.addEventListener("click", recognize);
  const manual = el("button", { type: "button" }, "재료 직접 입력하기");
  manual.addEventListener("click", () => $("manual-btn").click());
  children.push(el("div", { className: "actions" }, retry, manual));

  analysisAlert.replaceChildren(...children);
  analysisAlert.className = `analysis-alert ${failed ? "failed" : "empty"}`;
  analysisAlert.hidden = false;
  analysisAlert.scrollIntoView({ behavior: "smooth", block: "center" });
}

function failAnalysis(message, diag) {
  setStatus("");
  showAnalysisAlert("failed", message, failureCause(diag));
  // 남아 있는 목록이 이번 사진의 결과로 오해되지 않게 표시한다.
  if (!resultSection.hidden) {
    setResultSource(ingredients.length ? "failed-keep" : "failed-empty");
  }
}
