export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra',
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim',
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi',
  'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
]

const MOBILE_PATTERN = /^(?:\+91[-\s]?)?[6-9]\d{9}$/
const LANDLINE_PATTERN = /^(?:0|\+91[-\s]?)[1-9]\d{1,3}[-\s]?[2-6]\d{5,7}$/
const PIN_CODE_PATTERN = /^[1-9][0-9]{5}$/
const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
const PAN_PATTERN = /^[A-Z]{5}\d{4}[A-Z]$/
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const WEBSITE_PATTERN = /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/[^\s]*)?$/i

export function mobileError(value?: string): string | undefined {
  if (!value?.trim()) return undefined

  const phone = value.trim()
  const digits = phone.replace(/^(\+91|0)/, '').replace(/[\s-]/g, '')

  if (MOBILE_PATTERN.test(phone)) return undefined

  if (LANDLINE_PATTERN.test(phone) && digits.length === 10) {
    return undefined
  }

  return 'Enter a valid mobile or landline number with STD code'
}

export function pinCodeError(value?: string): string | undefined {
  if (!value?.trim()) return undefined
  return PIN_CODE_PATTERN.test(value.trim()) ? undefined : 'Enter a valid 6-digit PIN code'
}

export function gstinError(value?: string): string | undefined {
  if (!value?.trim()) return undefined
  return GSTIN_PATTERN.test(value.trim().toUpperCase()) ? undefined : 'Enter a valid 15-character GSTIN'
}

export function panError(value?: string): string | undefined {
  if (!value?.trim()) return undefined
  return PAN_PATTERN.test(value.trim().toUpperCase()) ? undefined : 'Enter a valid 10-character PAN (e.g. ABCDE1234F)'
}

export function emailError(value?: string): string | undefined {
  if (!value?.trim()) return undefined
  return EMAIL_PATTERN.test(value.trim()) ? undefined : 'Enter a valid email address'
}

export function websiteError(value?: string): string | undefined {
  if (!value?.trim()) return undefined
  return WEBSITE_PATTERN.test(value.trim())
    ? undefined
    : 'Enter a valid website URL'
}

export function stateError(value?: string): string | undefined {
  if (!value?.trim()) return undefined
  return INDIAN_STATES.includes(value.trim()) ? undefined : 'Select a valid Indian state or union territory'
}

export function dateOrderError(startDate?: string, endDate?: string): string | undefined {
  if (!startDate || !endDate) return undefined
  return endDate < startDate ? 'Expected completion must be on or after the start date' : undefined
}

export function negativeAmountError(value?: string): string | undefined {
  if (!value?.trim()) return undefined
  return Number(value) < 0 ? 'Amount cannot be negative' : undefined
}

export function taxRateError(value?: string): string | undefined {
  if (!value?.trim()) return undefined

  const rate = Number(value)

  if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
    return 'Tax / GST must be between 0 and 100'
  }

  return undefined
}

export function advanceError(
  approvedValue?: string,
  advance?: string
): string | undefined {
  if (!approvedValue?.trim() || !advance?.trim())
    return undefined

  return Number(advance) > Number(approvedValue)
    ? 'Advance received cannot exceed approved contract value'
    : undefined
}

export function quotationWarning(
  estimatedCost?: string,
  quotedAmount?: string
): string | undefined {
  if (!estimatedCost?.trim() || !quotedAmount?.trim())
    return undefined

  return Number(quotedAmount) < Number(estimatedCost)
    ? 'Proposed quotation is below the estimated cost'
    : undefined
}