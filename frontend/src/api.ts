const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export type DashboardSummary = {
  total_projects: number
  active_projects: number
  quotation_stage_projects: number
  total_clients: number
  pending_reviews: number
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
  const response = await fetch(`${API_URL}/api/clients/${clientId}/archive`, { method: 'POST' })
  if (!response.ok) throw new Error('Unable to archive client')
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
  description?: string
}

export type Project = ProjectCreate & {
  id: string
  project_code: string
  status: string
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  const response = await fetch(`${API_URL}/api/dashboard/summary`)
  if (!response.ok) throw new Error('Unable to load dashboard summary')
  return response.json()
}

export async function getClients(includeArchived = false): Promise<Client[]> {
  const response = await fetch(`${API_URL}/api/clients?include_archived=${includeArchived}`)
  if (!response.ok) throw new Error('Unable to load clients')
  return response.json()
}

export async function getClientContacts(clientId: string): Promise<ClientContact[]> {
  const response = await fetch(`${API_URL}/api/clients/${clientId}/contacts`)
  if (!response.ok) throw new Error('Unable to load client contacts')
  return response.json()
}

export async function createClientContact(clientId: string, payload: Omit<ClientContact, 'id' | 'client_id'>): Promise<ClientContact> {
  const response = await fetch(`${API_URL}/api/clients/${clientId}/contacts`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  if (!response.ok) throw new Error('Unable to create client contact')
  return response.json()
}

export async function getClientProjects(clientId: string): Promise<Project[]> {
  const response = await fetch(`${API_URL}/api/clients/${clientId}/projects`)
  if (!response.ok) throw new Error('Unable to load client projects')
  return response.json()
}

export async function createClient(payload: ClientCreate): Promise<Client> {
  const response = await fetch(`${API_URL}/api/clients`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => null)
    throw new Error(detail?.detail ?? 'Unable to create client')
  }
  return response.json()
}

export async function updateClient(clientId: string, payload: ClientCreate): Promise<Client> {
  const response = await fetch(`${API_URL}/api/clients/${clientId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  if (!response.ok) throw new Error('Unable to update client')
  return response.json()
}

export async function createProject(payload: ProjectCreate) {
  const response = await fetch(`${API_URL}/api/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    const detail = await response.json().catch(() => null)
    throw new Error(detail?.detail ?? 'Unable to create project')
  }
  return response.json()
}

export async function getProjects(): Promise<Project[]> {
  const response = await fetch(`${API_URL}/api/projects`)
  if (!response.ok) throw new Error('Unable to load projects')
  return response.json()
}
