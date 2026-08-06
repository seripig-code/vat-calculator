// 숫자 <-> 표시용 문자열(천 단위 콤마) 변환 유틸리티

const NUMBER_FORMATTER = new Intl.NumberFormat("ko-KR");

/** 순수 숫자를 "1,234,567" 형태로 변환 */
export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "0";
  return NUMBER_FORMATTER.format(Math.round(value));
}

/** 사용자가 입력한 원문자열(콤마/공백/붙여넣은 문자 포함)에서 숫자만 추출 */
export function parseAmount(raw) {
  if (!raw) return null;
  const cleaned = raw.replace(/[^0-9]/g, "");
  if (cleaned === "") return null;
  return Number(cleaned);
}

/**
 * <input> 값 변경 시, 콤마 삽입으로 인해 커서 위치가 튀지 않도록 보정한다.
 * 콤마를 제외한 "숫자 기준 커서 위치"를 유지한 뒤, 콤마 삽입 개수만큼 커서를 다시 밀어준다.
 */
export function reformatInputPreservingCursor(inputEl) {
  const prevValue = inputEl.value;
  const prevCursor = inputEl.selectionStart ?? prevValue.length;

  const digitsBeforeCursor = prevValue.slice(0, prevCursor).replace(/[^0-9]/g, "").length;

  const numericValue = parseAmount(prevValue);
  const formatted = numericValue === null ? "" : formatNumber(numericValue);

  inputEl.value = formatted;

  // 포맷된 문자열에서, 원래 커서 이전에 있던 숫자 개수만큼 지나간 지점을 다시 찾는다.
  let digitCount = 0;
  let newCursor = formatted.length;
  for (let i = 0; i < formatted.length; i++) {
    if (/[0-9]/.test(formatted[i])) {
      digitCount++;
      if (digitCount === digitsBeforeCursor) {
        newCursor = i + 1;
        break;
      }
    }
  }
  if (digitsBeforeCursor === 0) newCursor = 0;

  inputEl.setSelectionRange(newCursor, newCursor);

  return numericValue;
}
