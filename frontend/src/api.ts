const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const AUTH_TOKEN_KEY = 'buildquote_access_token'
let accessToken = typeof window === 'undefined' ? null : window.sessionStorage.getItem(AUTH_TOKEN_KEY)

export function getAccessToken(): string | null {
  return accessToken
}

export function setAccessToken(token: string | null): void {
  accessToken = token
  if (typeof window === 'undefined') return
  if (token) window.sessionStorage.setItem(AUTH_TOKEN_KEY, token)
  else window.sessionStorage.removeItem(AUTH_TOKEN_KEY)
}

async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)
  const response = await globalThis.fetch(input, { ...init, headers })
  if (response.status === 401 && accessToken && typeof window !== 'undefined') {
    window.dispatchEvent(new Event('buildquote:unauthorized'))
  }
  return response
}

function describeError(item: unknown): string | undefined {
  if (typeof item === 'string') return item
  if (item && typeof item === 'object' && 'msg' in item && typeof (item as { msg: unknown }).msg === 'string') {
    return (item as { msg: string }).msg.replace(/^Value error, /, '')
  }
  return undefined
}

async function apiError(response: Response, fallback: string): Promise<Error> {
  const detail = await response.json().catch(() => null)
  const rawDetail = detail?.detail
  const message = Array.isArray(rawDetail)
    ? rawDetail.map(describeError).filter(Boolean).join('; ')
    : typeof rawDetail === 'string' ? rawDetail : undefined
  return new Error(message || fallback)
}

export type DashboardStatusCount = {
  status: string
  count: number
}

export type DashboardOverview = {
  total_projects: number
  active_projects: number
  quotation_stage_projects: number
  total_clients: number
  pending_reviews: number
  pending_import_reviews: number
  open_quotations: number
  finalized_quotations: number
  approved_contract_value: number | null
  total_revision_cost: number
  open_quotation_value: number | null
  project_statuses: DashboardStatusCount[]
  quotation_statuses: DashboardStatusCount[]
  recent_projects: {
    id: string
    project_code: string
    name: string
    client_name: string
    status: string
    approved_contract_value: number | null
    updated_at: string
  }[]
  recent_quotations: {
    id: string
    quotation_number: string
    project_code: string
    project_name: string
    client_name: string
    status: string
    revision_label: string | null
    revision_status: string | null
    grand_total: number | null
    updated_at: string
  }[]
}

export type AuthenticatedUser = {
  username: string
  role: string
}

export async function login(username: string, password: string): Promise<string> {
  const response = await globalThis.fetch(`${API_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  if (!response.ok) throw await apiError(response, 'Unable to sign in')
  const body: { access_token: string } = await response.json()
  return body.access_token
}

export async function getCurrentUser(): Promise<AuthenticatedUser> {
  const response = await apiFetch(`${API_URL}/api/auth/me`)
  if (!response.ok) throw await apiError(response, 'Your session has expired')
  return response.json()
}

export type Client = {
  id: string
  client_code: string
  name: string
  client_type: string
  company_name?: string
  primary_contact_name?: string
  phone?: string
  alternate_phone?: string
  email?: string
  alternate_email?: string
  website?: string
  address?: string
  city?: string
  state?: string
  country?: string
  pin_code?: string
  billing_address?: string
  billing_city?: string
  billing_state?: string
  billing_country?: string
  billing_pin_code?: string
  gst_number?: string
  gst_registered: boolean
  gst_type?: string
  pan_number?: string
  notes?: string
  is_archived: boolean
}

export async function archiveClient(clientId: string): Promise<Client> {
  const response = await apiFetch(`${API_URL}/api/clients/${clientId}/archive`, { method: 'POST' })
  if (!response.ok) throw await apiError(response, 'Unable to archive client')
  return response.json()
}

export type ClientContact = {
  id: string
  client_id: string
  name: string
  role?: string
  phone?: string
  email?: string
  contact_type: string
  is_primary: boolean
}

export type ClientCreate = {
  name: string
  client_type: string
  company_name?: string
  primary_contact_name?: string
  phone?: string
  alternate_phone?: string
  email?: string
  alternate_email?: string
  website?: string
  address?: string
  city?: string
  state?: string
  country?: string
  pin_code?: string
  billing_address?: string
  billing_city?: string
  billing_state?: string
  billing_country?: string
  billing_pin_code?: string
  gst_number?: string
  gst_registered?: boolean
  gst_type?: string
  pan_number?: string
  notes?: string
}

export type ProjectCreate = {
  name: string
  client_id: string
  project_type: string
  status?: string
  start_date?: string
  expected_completion_date?: string
  description?: string
  site_address?: string
  city?: string
  state?: string
  pin_code?: string
  site_contact_name?: string
  site_contact_phone?: string
  scope_of_work?: string[]
  estimated_cost?: number
  quoted_amount?: number
  approved_contract_value?: number
  advance_received?: number
  tax_rate?: number
  payment_terms?: string
}

export type Project = ProjectCreate & {
  id: string
  project_code: string
  status: string
  total_revision_cost: number
  client: {
    id: string
    client_code: string
    name: string
    company_name?: string
    primary_contact_name?: string
    phone?: string
    email?: string
    address?: string
    is_archived: boolean
  }
}

export async function getDashboardSummary(): Promise<DashboardOverview> {
  const response = await apiFetch(`${API_URL}/api/dashboard/summary`)
  if (!response.ok) throw await apiError(response, 'Unable to load executive dashboard')
  return response.json()
}

export async function getClients(includeArchived = false): Promise<Client[]> {
  const response = await apiFetch(`${API_URL}/api/clients?include_archived=${includeArchived}`)
  if (!response.ok) throw new Error('Unable to load clients')
  return response.json()
}

export async function getClientContacts(clientId: string): Promise<ClientContact[]> {
  const response = await apiFetch(`${API_URL}/api/clients/${clientId}/contacts`)
  if (!response.ok) throw new Error('Unable to load client contacts')
  return response.json()
}

export async function createClientContact(clientId: string, payload: Omit<ClientContact, 'id' | 'client_id'>): Promise<ClientContact> {
  const response = await apiFetch(`${API_URL}/api/clients/${clientId}/contacts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  if (!response.ok) throw new Error('Unable to create client contact')
  return response.json()
}

export async function getClientProjects(clientId: string): Promise<Project[]> {
  const response = await apiFetch(`${API_URL}/api/clients/${clientId}/projects`)
  if (!response.ok) throw new Error('Unable to load client projects')
  return response.json()
}

export async function createClient(payload: ClientCreate): Promise<Client> {
  const response = await apiFetch(`${API_URL}/api/clients`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw await apiError(response, 'Unable to create client')
  }
  return response.json()
}

export async function updateClient(clientId: string, payload: ClientCreate): Promise<Client> {
  const response = await apiFetch(`${API_URL}/api/clients/${clientId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  if (!response.ok) throw await apiError(response, 'Unable to update client')
  return response.json()
}

export async function createProject(payload: ProjectCreate) {
  const response = await apiFetch(`${API_URL}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw await apiError(response, 'Unable to create project')
  }
  return response.json()
}

export async function updateProject(projectId: string, payload: ProjectCreate): Promise<Project> {
  const response = await apiFetch(`${API_URL}/api/projects/${projectId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw await apiError(response, 'Unable to update project')
  }
  return response.json()
}

export async function archiveProject(projectId: string): Promise<Project> {
  const response = await apiFetch(`${API_URL}/api/projects/${projectId}/archive`, { method: 'POST' })
  if (!response.ok) throw await apiError(response, 'Unable to archive project')
  return response.json()
}

export async function closeProject(projectId: string): Promise<Project> {
  const response = await apiFetch(`${API_URL}/api/projects/${projectId}/close`, { method: 'POST' })
  if (!response.ok) throw await apiError(response, 'Unable to close project')
  return response.json()
}

export async function getProjects(includeArchived = false): Promise<Project[]> {
  const response = await apiFetch(`${API_URL}/api/projects?include_archived=${includeArchived}`)
  if (!response.ok) throw new Error('Unable to load projects')
  return response.json()
}

export type QuotationRevisionItem = {
  id: string
  revision_id: string
  item_order: number
  section_name?: string | null
  sl_no?: string | null
  description: string
  quantity?: number | null
  unit?: string | null
  rate?: number | null
  amount?: number | null
  source_sheet: string
  source_row: number
}

export type QuotationRevision = {
  id: string
  quotation_id: string
  revision_number: number
  label: string
  source_filename?: string
  reason?: string
  notes?: string
  status: string
  subtotal: number
  discount: number
  tax: number
  grand_total: number
  created_at: string
  approved_at?: string
  items: QuotationRevisionItem[]
}

export type Quotation = {
  id: string
  project_id: string
  quotation_number: string
  status: string
  current_revision_number: number
  created_at: string
  updated_at: string
  revisions: QuotationRevision[]
}

export type QuotationListItem = Quotation & {
  project: {
    id: string
    project_code: string
    name: string
    client: {
      id: string
      client_code: string
      name: string
    }
  }
}

export type QuotationRevisionCreate = {
  reason?: string
  notes?: string
  subtotal: number
  discount: number
  tax: number
  grand_total: number
}

export type QuotationRevisionFromLatest = {
  reason?: string
  notes?: string
}

export type QuotationRevisionItemValueUpdate = {
  id: string | null
  section_name: string | null
  sl_no: string | null
  description: string
  quantity: number | null
  unit: string | null
  rate: number | null
  amount: number | null
}

export type QuotationRevisionSummary = {
  id: string
  revision_number: number
  label: string
  status: string
  subtotal: number
  grand_total: number
}

export type QuotationItemSnapshot = {
  id: string
  section_name?: string | null
  sl_no?: string | null
  description: string
  quantity?: number | null
  unit?: string | null
  rate?: number | null
  amount?: number | null
  source_sheet: string
  source_row: number
}

export type QuotationItemFieldChange = {
  field: string
  old_value: string | number | null
  new_value: string | number | null
}

export type QuotationRevisionChange = {
  id: string
  old_item_id: string | null
  new_item_id: string | null
  change_type: 'ADDED' | 'REMOVED' | 'MODIFIED' | 'UNCHANGED' | 'POSSIBLE_MATCH'
  match_method: string
  confidence: number | null
  resolution: string
  old_snapshot: QuotationItemSnapshot | null
  new_snapshot: QuotationItemSnapshot | null
  changed_fields: QuotationItemFieldChange[]
  financial_impact: number
}

export type QuotationRevisionComparison = {
  id: string
  quotation_id: string
  previous_revision: QuotationRevisionSummary | null
  revision: QuotationRevisionSummary
  created_at: string
  changes: QuotationRevisionChange[]
}

export async function getProjectQuotation(projectId: string): Promise<Quotation | null> {
  const response = await apiFetch(`${API_URL}/api/projects/${projectId}/quotation`)
  if (response.status === 404) return null
  if (!response.ok) throw new Error('Unable to load quotation')
  const body = await response.json()
  return body ?? null
}

export async function getQuotations(): Promise<QuotationListItem[]> {
  const response = await apiFetch(`${API_URL}/api/quotations`)
  if (!response.ok) throw new Error('Unable to load quotations')
  return response.json()
}

export async function createProjectQuotation(projectId: string): Promise<Quotation> {
  const response = await apiFetch(`${API_URL}/api/projects/${projectId}/quotation`, { method: 'POST' })
  if (!response.ok) throw await apiError(response, 'Unable to create quotation')
  return response.json()
}

export async function archiveQuotation(quotationId: string): Promise<Quotation> {
  const response = await apiFetch(`${API_URL}/api/quotations/${quotationId}/archive`, { method: 'POST' })
  if (!response.ok) throw await apiError(response, 'Unable to archive quotation')
  return response.json()
}

export async function createQuotationRevision(quotationId: string, payload: QuotationRevisionCreate): Promise<QuotationRevision> {
  const response = await apiFetch(`${API_URL}/api/quotations/${quotationId}/revisions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw await apiError(response, 'Unable to create revision')
  return response.json()
}

export async function createRevisionFromLatest(
  quotationId: string,
  payload: QuotationRevisionFromLatest,
): Promise<QuotationRevision> {
  const response = await apiFetch(`${API_URL}/api/quotations/${quotationId}/revisions/from-latest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw await apiError(response, 'Unable to create revision from the current quotation')
  return response.json()
}

export async function updateQuotationRevisionItems(
  revisionId: string,
  items: QuotationRevisionItemValueUpdate[],
): Promise<QuotationRevision> {
  const response = await apiFetch(`${API_URL}/api/quotations/revisions/${revisionId}/items`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  })
  if (!response.ok) throw await apiError(response, 'Unable to save quotation values')
  return response.json()
}

export async function finalizeQuotationRevision(revisionId: string): Promise<QuotationRevision> {
  const response = await apiFetch(`${API_URL}/api/quotations/revisions/${revisionId}/finalize`, { method: 'POST' })
  if (!response.ok) throw await apiError(response, 'Unable to finalize revision')
  return response.json()
}

export async function createRevisionComparison(revisionId: string): Promise<QuotationRevisionComparison> {
  const response = await apiFetch(`${API_URL}/api/quotations/revisions/${revisionId}/comparison`, { method: 'POST' })
  if (!response.ok) throw await apiError(response, 'Unable to compare revisions')
  return response.json()
}

export async function resolveRevisionComparisonChange(
  comparisonId: string,
  changeId: string,
  decision: 'ACCEPT' | 'REJECT',
): Promise<QuotationRevisionComparison> {
  const response = await apiFetch(`${API_URL}/api/quotations/comparisons/${comparisonId}/changes/${changeId}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ decision }),
  })
  if (!response.ok) throw await apiError(response, 'Unable to resolve suggested match')
  return response.json()
}

export async function manuallyMatchRevisionItems(
  comparisonId: string,
  oldItemId: string,
  newItemId: string,
): Promise<QuotationRevisionComparison> {
  const response = await apiFetch(`${API_URL}/api/quotations/comparisons/${comparisonId}/manual-match`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ old_item_id: oldItemId, new_item_id: newItemId }),
  })
  if (!response.ok) throw await apiError(response, 'Unable to map revision items')
  return response.json()
}

export type QuotationSheetInfo = {
  name: string
  classification: string
  item_count: number
  parsed: boolean
}

export type QuotationItemPreview = {
  section_name?: string
  sl_no?: string
  description: string
  quantity?: number
  unit?: string
  rate?: number
  amount?: number
  source_sheet: string
  source_row: number
}

export type QuotationImportItemUpdate = {
  item_index: number | null
  section_name: string | null
  sl_no: string | null
  description: string
  quantity: number | null
  unit: string | null
  rate: number | null
  amount: number | null
}

export type QuotationImport = {
  id: string
  quotation_id: string
  original_filename: string
  status: string
  detected_sheets: QuotationSheetInfo[]
  warnings: string[]
  workbook_metadata: Record<string, string>
  parsed_items: QuotationItemPreview[]
  subtotal: number
  created_at: string
}

export async function uploadQuotationImport(quotationId: string, file: File): Promise<QuotationImport> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await apiFetch(`${API_URL}/api/quotations/${quotationId}/imports`, { method: 'POST', body: formData })
  if (!response.ok) throw await apiError(response, 'Unable to upload quotation file')
  return response.json()
}

export async function confirmQuotationImport(
  importId: string,
  items: QuotationImportItemUpdate[],
): Promise<QuotationRevision> {
  const response = await apiFetch(`${API_URL}/api/quotations/imports/${importId}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  })
  if (!response.ok) throw await apiError(response, 'Unable to confirm import')
  return response.json()
}

export async function cancelQuotationImport(importId: string): Promise<QuotationImport> {
  const response = await apiFetch(`${API_URL}/api/quotations/imports/${importId}/cancel`, { method: 'POST' })
  if (!response.ok) throw await apiError(response, 'Unable to cancel import')
  return response.json()
}
