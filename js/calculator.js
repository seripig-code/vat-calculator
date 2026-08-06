import { VAT_RATE } from "./constants.js";

/**
 * 공급가액을 기준으로 부가세/합계금액을 계산한다.
 * 원 단위 미만은 반올림(사사오입) 처리한다 — 과세당국이 세금계산서 거래 시 권장하는 방식.
 */
export function calcFromSupply(supply) {
  const vat = Math.round(supply * VAT_RATE);
  const total = supply + vat;
  return { supply, vat, total };
}

/**
 * 합계금액을 기준으로 공급가액/부가세를 역산한다.
 * 부가세 = 합계금액 ÷ 11 (반올림) 후, 공급가액 = 합계금액 - 부가세로 계산하여
 * 세 값의 합이 항상 정확히 일치하도록 한다(반올림으로 인한 1원 오차 방지).
 */
export function calcFromTotal(total) {
  const vat = Math.round(total / 11);
  const supply = total - vat;
  return { supply, vat, total };
}

export function calculate(direction, amount) {
  if (direction === "total") return calcFromTotal(amount);
  return calcFromSupply(amount);
}
