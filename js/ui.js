import { calculate } from "./calculator.js";
import { formatNumber, parseAmount, reformatInputPreservingCursor } from "./formatter.js";
import { MAX_SAFE_AMOUNT } from "./constants.js";
import {
  getHistory,
  addHistoryEntry,
  clearHistory,
  getTheme,
  setTheme,
} from "./storage.js";

const el = {
  tabSupply: document.getElementById("tabSupply"),
  tabTotal: document.getElementById("tabTotal"),
  amountLabel: document.getElementById("amountLabel"),
  amountInput: document.getElementById("amountInput"),
  amountError: document.getElementById("amountError"),
  fieldControl: document.querySelector(".calc-field__control"),
  clearInput: document.getElementById("clearInput"),
  outSupply: document.getElementById("outSupply"),
  outVat: document.getElementById("outVat"),
  outTotal: document.getElementById("outTotal"),
  totalRow: document.getElementById("totalRow"),
  copyBtn: document.getElementById("copyBtn"),
  copyStatus: document.getElementById("copyStatus"),
  detailBtn: document.getElementById("detailBtn"),
  detailBody: document.getElementById("detailBody"),
  detailText: document.getElementById("detailText"),
  historySection: document.getElementById("history"),
  historyList: document.getElementById("historyList"),
  clearHistoryBtn: document.getElementById("clearHistory"),
  themeToggle: document.getElementById("themeToggle"),
};

let direction = "supply"; // "supply" | "total"
let lastResult = null;
let historyTimer = null;

const LABELS = {
  supply: "공급가액(원)",
  total: "합계금액(원)",
};

/* ===================== 계산 & 결과 렌더 ===================== */

function renderResult(amount) {
  if (amount === null || Number.isNaN(amount)) {
    setEmptyResult();
    return;
  }

  const result = calculate(direction, amount);
  lastResult = result;

  el.outSupply.firstChild.textContent = formatNumber(result.supply);
  el.outVat.firstChild.textContent = formatNumber(result.vat);
  el.outTotal.firstChild.textContent = formatNumber(result.total);

  el.detailText.textContent =
    `공급가액 ${formatNumber(result.supply)}원 × 10% = 부가세 ${formatNumber(result.vat)}원 · ` +
    `공급가액 ${formatNumber(result.supply)}원 + 부가세 ${formatNumber(result.vat)}원 = 합계금액 ${formatNumber(result.total)}원`;

  flashTotal();
  scheduleHistorySave(amount, result);
}

function setEmptyResult() {
  lastResult = null;
  el.outSupply.firstChild.textContent = "0";
  el.outVat.firstChild.textContent = "0";
  el.outTotal.firstChild.textContent = "0";
  el.detailText.textContent =
    "공급가액 100,000원 × 10% = 부가세 10,000원 · 공급가액 100,000원 + 부가세 10,000원 = 합계금액 110,000원";
}

function flashTotal() {
  el.totalRow.classList.remove("is-updated");
  // 리플로우를 강제해 같은 클래스를 다시 붙여도 애니메이션이 재실행되도록 한다.
  void el.totalRow.offsetWidth;
  el.totalRow.classList.add("is-updated");
}

/* ===================== 입력 처리 ===================== */

function handleInput() {
  const value = reformatInputPreservingCursor(el.amountInput);
  el.fieldControl.classList.toggle("has-value", el.amountInput.value.length > 0);

  if (value !== null && value > MAX_SAFE_AMOUNT) {
    showError("입력 가능한 금액 범위를 초과했습니다.");
    return;
  }
  hideError();
  renderResult(value);
}

function showError(message) {
  el.amountError.textContent = message;
  el.amountError.hidden = false;
}

function hideError() {
  el.amountError.hidden = true;
  el.amountError.textContent = "";
}

function clearInputField() {
  el.amountInput.value = "";
  el.fieldControl.classList.remove("has-value");
  hideError();
  setEmptyResult();
  el.amountInput.focus();
}

/* ===================== 탭 전환 ===================== */

function switchDirection(nextDirection) {
  if (direction === nextDirection) return;
  direction = nextDirection;

  const isSupply = direction === "supply";
  el.tabSupply.classList.toggle("is-active", isSupply);
  el.tabSupply.setAttribute("aria-selected", String(isSupply));
  el.tabTotal.classList.toggle("is-active", !isSupply);
  el.tabTotal.setAttribute("aria-selected", String(!isSupply));

  el.amountLabel.textContent = LABELS[direction];
  el.amountLabel.setAttribute("for", "amountInput");

  // 방향 전환 시 입력값은 유지한 채 재계산(사용자가 같은 숫자로 반대 계산을 보고 싶어할 수 있음)
  const value = parseAmount(el.amountInput.value);
  renderResult(value);
}

/* ===================== 결과 복사 ===================== */

async function copyResult() {
  if (!lastResult) {
    el.copyStatus.textContent = "먼저 금액을 입력해주세요.";
    return;
  }

  const text =
    `공급가액 ${formatNumber(lastResult.supply)}원 / ` +
    `부가세 ${formatNumber(lastResult.vat)}원 / ` +
    `합계금액 ${formatNumber(lastResult.total)}원`;

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      legacyCopy(text);
    }
    el.copyStatus.textContent = "복사되었습니다.";
  } catch (e) {
    try {
      legacyCopy(text);
      el.copyStatus.textContent = "복사되었습니다.";
    } catch (e2) {
      el.copyStatus.textContent = "복사에 실패했습니다. 직접 선택해 복사해주세요.";
    }
  }

  window.clearTimeout(copyResult._t);
  copyResult._t = window.setTimeout(() => {
    el.copyStatus.textContent = "";
  }, 2500);
}

function legacyCopy(text) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

/* ===================== 계산 과정 토글 ===================== */

function toggleDetail() {
  const expanded = el.detailBtn.getAttribute("aria-expanded") === "true";
  el.detailBtn.setAttribute("aria-expanded", String(!expanded));
  el.detailBody.style.maxHeight = expanded ? "0px" : el.detailBody.scrollHeight + "px";
}

/* ===================== 최근 계산 기록 ===================== */

function scheduleHistorySave(amount, result) {
  window.clearTimeout(historyTimer);
  if (!amount) return;
  // 타이핑 중 매 입력마다 저장하지 않도록, 값 변화가 멈춘 뒤 저장한다.
  historyTimer = window.setTimeout(() => {
    addHistoryEntry({
      id: `${Date.now()}`,
      direction,
      inputAmount: amount,
      supply: result.supply,
      vat: result.vat,
      total: result.total,
      timestamp: Date.now(),
    });
    renderHistory();
  }, 800);
}

function renderHistory() {
  const list = getHistory();
  el.historySection.hidden = list.length === 0;
  el.historyList.innerHTML = "";

  list.forEach((item) => {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "history-list__item";
    btn.innerHTML =
      `<span>${item.direction === "total" ? "합계" : "공급"} ${formatNumber(item.inputAmount)}원 → ` +
      `합계금액 ${formatNumber(item.total)}원</span>` +
      `<span class="history-list__meta">${new Date(item.timestamp).toLocaleDateString("ko-KR")}</span>`;
    btn.addEventListener("click", () => {
      switchDirection(item.direction);
      el.amountInput.value = formatNumber(item.inputAmount);
      el.fieldControl.classList.add("has-value");
      renderResult(item.inputAmount);
      el.amountInput.focus();
    });
    li.appendChild(btn);
    el.historyList.appendChild(li);
  });
}

/* ===================== 다크모드 ===================== */

function initTheme() {
  const saved = getTheme();
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const theme = saved || (systemDark ? "dark" : "light");
  applyTheme(theme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  el.themeToggle.setAttribute("aria-pressed", String(theme === "dark"));
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  applyTheme(next);
  setTheme(next);
}

/* ===================== FAQ 아코디언 ===================== */

function initAccordion() {
  document.querySelectorAll(".accordion__btn").forEach((btn) => {
    const body = btn.nextElementSibling;
    btn.addEventListener("click", () => {
      const expanded = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!expanded));
      body.style.maxHeight = expanded ? "0px" : body.scrollHeight + "px";
    });
  });
}

/* ===================== 초기화 ===================== */

export function initUI() {
  initTheme();
  initAccordion();
  renderHistory();
  setEmptyResult();

  el.tabSupply.addEventListener("click", () => switchDirection("supply"));
  el.tabTotal.addEventListener("click", () => switchDirection("total"));

  el.amountInput.addEventListener("input", handleInput);
  el.clearInput.addEventListener("click", clearInputField);

  el.copyBtn.addEventListener("click", copyResult);
  el.detailBtn.addEventListener("click", toggleDetail);
  el.themeToggle.addEventListener("click", toggleTheme);

  el.clearHistoryBtn.addEventListener("click", () => {
    clearHistory();
    renderHistory();
  });
}
