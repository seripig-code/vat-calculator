// 정책성 수치는 이 파일에서만 관리한다. 세율 변경 시 이 파일만 수정하면 된다.
export const VAT_RATE = 0.1;

export const HISTORY_KEY = "vat_calc_history";
export const THEME_KEY = "vat_calc_theme";
export const HISTORY_MAX = 10;

// JS Number 안전 정수 범위를 기준으로 입력 상한을 둔다(표기 오류 방지 목적, 계산 자체는 더 큰 값도 가능).
export const MAX_SAFE_AMOUNT = 999_999_999_999; // 약 1조 미만
