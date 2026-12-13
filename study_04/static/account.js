// 3단계: 회원가입·로그인, 프로필, 레시피 저장·내 레시피
// app.js의 $, el, showRecipe, confirmedIngredients를 함께 쓴다(같은 페이지의 전역).

let currentUser = null; // {username, nickname, profile} | null

async function api(method, path, body) {
  const options = { method, headers: {} };
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }
  const res = await fetch(path, options);
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== "/api/auth/login") setUser(null); // 세션 만료 등
  return { ok: res.ok, status: res.status, data };
}

function setMsg(id, message, kind = "") {
  const node = $(id);
  node.textContent = message;
  node.className = "status" + (kind ? " " + kind : "");
}

function openSection(id) {
  const section = $(id);
  section.hidden = false;
  section.scrollIntoView({ behavior: "smooth", block: "start" });
}

document.querySelectorAll("[data-close]").forEach((btn) =>
  btn.addEventListener("click", () => ($(btn.dataset.close).hidden = true))
);

// ---------- 계정 막대 ----------

function setUser(user) {
  currentUser = user;
  renderAccountBar();
  if (!user) {
    $("profile-section").hidden = true;
    $("saved-section").hidden = true;
  }
  // 열려 있는 레시피 상세의 저장 영역을 로그인 상태에 맞게 다시 그린다.
  const area = document.querySelector("#recipe-detail .save-area");
  if (area && area.recipe) area.replaceWith(buildSaveArea(area.recipe));
}

function renderAccountBar() {
  const bar = $("account-bar");
  if (!currentUser) {
    const login = el("button", { type: "button" }, "로그인");
    login.addEventListener("click", () => openAuth("login"));
    const signup = el("button", { type: "button", className: "primary" }, "회원가입");
    signup.addEventListener("click", () => openAuth("signup"));
    bar.replaceChildren(login, signup);
    return;
  }
  const profile = el("button", { type: "button" }, "프로필");
  profile.addEventListener("click", openProfile);
  const saved = el("button", { type: "button" }, "내 레시피");
  saved.addEventListener("click", openSaved);
  const logout = el("button", { type: "button" }, "로그아웃");
  logout.addEventListener("click", async () => {
    await api("POST", "/api/auth/logout");
    setUser(null);
  });
  bar.replaceChildren(el("span", { className: "hello" }, `${currentUser.nickname}님`), profile, saved, logout);
}

// ---------- 로그인·회원가입 ----------

let authMode = "login";

function openAuth(mode) {
  authMode = mode;
  const signup = mode === "signup";
  $("auth-title").textContent = signup ? "회원가입" : "로그인";
  $("auth-submit").textContent = signup ? "가입하기" : "로그인";
  $("auth-switch").textContent = signup ? "이미 계정이 있나요? 로그인" : "계정이 없나요? 회원가입";
  $("auth-nickname-row").hidden = !signup;
  $("auth-password").autocomplete = signup ? "new-password" : "current-password";
  $("auth-password").value = "";
  setMsg("auth-msg", signup ? "아이디는 영문·숫자·밑줄 3~20자, 비밀번호는 8자 이상이에요." : "");
  openSection("auth-section");
  $("auth-username").focus();
}

$("auth-switch").addEventListener("click", () => openAuth(authMode === "login" ? "signup" : "login"));

$("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = { username: $("auth-username").value.trim(), password: $("auth-password").value };
  if (authMode === "signup") body.nickname = $("auth-nickname").value.trim();
  const { ok, data } = await api("POST", authMode === "signup" ? "/api/auth/signup" : "/api/auth/login", body);
  $("auth-password").value = "";
  if (!ok) {
    setMsg("auth-msg", data.error || "요청에 실패했어요.", "error");
    return;
  }
  $("auth-section").hidden = true;
  setUser(data.user);
  if (authMode === "signup") openProfile(); // 가입 직후 알레르기·식단을 바로 입력하게 한다
});

// ---------- 프로필 ----------

function fillProfileForm(profile) {
  $("pf-allergies").value = profile.allergies.join(", ");
  $("pf-diet").value = profile.diet;
  $("pf-servings").value = String(profile.default_servings);
  $("pf-cuisine").value = profile.preferred_cuisine || "";
}

async function openProfile() {
  const { ok, data } = await api("GET", "/api/profile");
  if (!ok) return;
  fillProfileForm(data.profile);
  setMsg("profile-msg", "");
  openSection("profile-section");
}

$("profile-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const body = {
    allergies: $("pf-allergies").value.split(",").map((a) => a.trim()).filter(Boolean),
    diet: $("pf-diet").value,
    default_servings: Number($("pf-servings").value),
    preferred_cuisine: $("pf-cuisine").value || null,
  };
  const { ok, data } = await api("PUT", "/api/profile", body);
  if (!ok) {
    setMsg("profile-msg", data.error || "저장에 실패했어요.", "error");
    return;
  }
  currentUser.profile = data.profile;
  fillProfileForm(data.profile);
  setMsg("profile-msg", "프로필을 저장했어요. 다음 레시피 추천부터 반영돼요.");
  applyProfileDefaults();
});

// 레시피 조건의 기본값을 프로필로 채운다(app.js의 openRecipeSection에서 호출).
function applyProfileDefaults() {
  const note = $("profile-note");
  if (!currentUser) {
    note.hidden = true;
    return;
  }
  const p = currentUser.profile;
  $("opt-servings").value = String(p.default_servings);
  $("opt-cuisine").value = p.preferred_cuisine || "";
  const parts = [];
  if (p.allergies.length) parts.push(`알레르기 재료(${p.allergies.join(", ")})는 빼고`);
  if (p.diet !== "일반") parts.push(`${p.diet} 식단으로`);
  note.textContent = parts.length
    ? `${currentUser.nickname}님 프로필에 따라 ${parts.join(", ")} 추천해요.`
    : `${currentUser.nickname}님 프로필의 기본 인분·요리 종류로 조건을 채웠어요.`;
  note.hidden = false;
}

// 추천 결과에 실제로 반영된 프로필을 보여 준다(app.js에서 호출).
function showProfileApplied(applied) {
  const note = $("profile-note");
  if (!applied) {
    note.hidden = true;
    return;
  }
  const parts = [];
  if (applied.allergies.length) parts.push(`알레르기 재료 제외: ${applied.allergies.join(", ")}`);
  if (applied.removed.length) parts.push(`냉장고 재료에서 뺀 것: ${applied.removed.join(", ")}`);
  if (applied.diet !== "일반") parts.push(`식단: ${applied.diet}`);
  note.textContent = parts.length ? `프로필 반영됨 · ${parts.join(" · ")}` : "프로필 반영됨 (알레르기·식단 제한 없음)";
  note.hidden = false;
}

// ---------- 레시피 저장 ----------

function buildSaveArea(recipe) {
  const area = el("div", { className: "save-area" });
  area.recipe = recipe;
  if (!currentUser) {
    const login = el("button", { type: "button", className: "link" }, "로그인");
    login.addEventListener("click", () => openAuth("login"));
    area.append(el("p", {}, login, "하면 이 레시피를 저장할 수 있어요."));
    return area;
  }
  const memo = el("input", { placeholder: "메모 (선택)", maxLength: 500 });
  memo.setAttribute("aria-label", "레시피 메모");
  const btn = el("button", { type: "button", className: "primary" }, "내 레시피에 저장");
  const msg = el("p", { className: "status" });
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    const { ok, status, data } = await api("POST", "/api/recipes/saved", {
      recipe,
      source_ingredients: typeof confirmedIngredients !== "undefined" ? confirmedIngredients : [],
      memo: memo.value.trim(),
    });
    if (ok) {
      msg.textContent = "내 레시피에 저장했어요.";
      msg.className = "status";
      btn.textContent = "저장됨";
      return;
    }
    msg.textContent = status === 409 ? "이미 저장한 레시피예요." : data.error || "저장에 실패했어요.";
    msg.className = "status error";
    btn.disabled = status === 409;
  });
  area.append(el("div", { className: "save-row" }, memo, btn), msg);
  return area;
}

// ---------- 내 레시피 ----------

const savedList = $("saved-list");
const savedDetail = $("saved-detail");

async function openSaved() {
  openSection("saved-section");
  await loadSaved();
}

async function loadSaved() {
  const q = $("saved-q").value.trim();
  const { ok, data } = await api("GET", "/api/recipes/saved" + (q ? `?q=${encodeURIComponent(q)}` : ""));
  savedDetail.hidden = true;
  if (!ok) {
    setMsg("saved-msg", data.error || "목록을 불러오지 못했어요.", "error");
    return;
  }
  savedList.replaceChildren(
    ...data.recipes.map((r) => {
      const item = el(
        "button", { type: "button", className: "saved-item" },
        el("strong", {}, r.title),
        el("span", { className: "meta" },
          el("span", {}, `${r.minutes}분`),
          el("span", {}, r.difficulty),
          el("span", {}, r.created_at.slice(0, 10))),
        r.memo ? el("span", { className: "summary" }, `메모: ${r.memo}`) : ""
      );
      item.addEventListener("click", () => openSavedDetail(r.id));
      return el("li", {}, item);
    })
  );
  setMsg("saved-msg", data.recipes.length
    ? `${data.recipes.length}개${q ? ` (검색: ${q})` : ""}`
    : q ? `"${q}"에 맞는 레시피가 없어요.` : "아직 저장한 레시피가 없어요. 추천받은 레시피에서 저장해 보세요.");
}

$("saved-search").addEventListener("submit", (e) => {
  e.preventDefault();
  loadSaved();
});

async function openSavedDetail(id) {
  const { ok, data } = await api("GET", `/api/recipes/saved/${id}`);
  if (!ok) {
    setMsg("saved-msg", data.error || "레시피를 불러오지 못했어요.", "error");
    return;
  }
  const saved = data.saved;
  const memo = el("input", { value: saved.memo, maxLength: 500 });
  memo.setAttribute("aria-label", "메모 수정");
  const saveMemo = el("button", { type: "button" }, "메모 저장");
  const del = el("button", { type: "button", className: "danger" }, "삭제");
  const msg = el("p", { className: "status" });

  saveMemo.addEventListener("click", async () => {
    const res = await api("PATCH", `/api/recipes/saved/${id}`, { memo: memo.value.trim() });
    msg.textContent = res.ok ? "메모를 저장했어요." : res.data.error || "실패했어요.";
    msg.className = "status" + (res.ok ? "" : " error");
    if (res.ok) loadSavedListOnly();
  });

  // 브라우저 확인 창 대신 버튼을 한 번 더 누르게 해서 실수로 지우지 않게 한다.
  let armed = false;
  del.addEventListener("click", async () => {
    if (!armed) {
      armed = true;
      del.textContent = "정말 삭제하기";
      msg.textContent = "삭제하면 되돌릴 수 없어요. 한 번 더 누르면 삭제돼요.";
      msg.className = "status error";
      return;
    }
    const res = await api("DELETE", `/api/recipes/saved/${id}`);
    if (res.ok) {
      await loadSaved();
      setMsg("saved-msg", `"${saved.title}"을(를) 삭제했어요.`);
    } else {
      msg.textContent = res.data.error || "삭제에 실패했어요.";
    }
  });

  const source = saved.source_ingredients.length
    ? el("p", { className: "hint" }, `저장할 때 냉장고 재료: ${saved.source_ingredients.map((i) => i.name).join(", ")}`)
    : "";
  const extra = el("div", { className: "save-area" },
    source,
    el("div", { className: "save-row" }, memo, saveMemo, del),
    msg);
  showRecipe(saved.recipe, savedDetail, extra);
}

// 메모만 바뀌었을 때 상세는 그대로 두고 목록만 새로 고친다.
async function loadSavedListOnly() {
  const open = !savedDetail.hidden;
  const scroll = window.scrollY;
  const detail = [...savedDetail.childNodes];
  await loadSaved();
  if (open) {
    savedDetail.replaceChildren(...detail);
    savedDetail.hidden = false;
    window.scrollTo(0, scroll);
  }
}

// ---------- 시작 ----------

api("GET", "/api/auth/me").then(({ data }) => setUser(data.user || null));
