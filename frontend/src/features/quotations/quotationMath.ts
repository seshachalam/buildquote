export function calculateQuotationLineAmount(
  quantity: number | null,
  rate: number | null,
  manualAmount: number | null,
): number | null {
  if (quantity !== null && rate !== null) {
    return Math.round((quantity * rate + Number.EPSILON) * 100) / 100
  }
  return manualAmount
}
