import { archiveClient, archiveProject, cancelQuotationImport, confirmQuotationImport, createClient, createClientContact, createProject, createProjectQuotation, createQuotationRevision, finalizeQuotationRevision, getClientContacts, getClientProjects, getClients, getDashboardSummary, getProjectQuotation, getProjects, updateClient, updateProject, uploadQuotationImport, type Project, type QuotationImport } from './api'
import { dateOrderError, emailError, gstinError, mobileError, panError, pinCodeError, stateError } from './validation'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, Grid2, InputLabel, MenuItem, Paper, Select, Stack, TextField, Typography } from '@mui/material'

const metrics = [
  { key: 'total_projects', label: 'Total projects', accent: '#1b5e55' },
  { key: 'quotation_stage_projects', label: 'Quotation in progress', accent: '#d97732' },
  { key: 'pending_reviews', label: 'Pending review', accent: '#9b4d64' },
  { key: 'active_projects', label: 'Active projects', accent: '#315f85' },
] as const

export default function App() {
  const [activeView, setActiveView] = useState('Dashboard')
  const [projectDialogOpen, setProjectDialogOpen] = useState(false)
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null)
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [projectName, setProjectName] = useState('')
  const [clientId, setClientId] = useState('')
  const [projectType, setProjectType] = useState('OTHER')
  const [projectStatus, setProjectStatus] = useState('DRAFT')
  const [startDate, setStartDate] = useState('')
  const [expectedCompletionDate, setExpectedCompletionDate] = useState('')
  const [description, setDescription] = useState('')
  const [siteAddress, setSiteAddress] = useState('')
  const [projectCity, setProjectCity] = useState('')
  const [projectState, setProjectState] = useState('')
  const [projectPinCode, setProjectPinCode] = useState('')
  const [siteContactName, setSiteContactName] = useState('')
  const [siteContactPhone, setSiteContactPhone] = useState('')
  const [scopeOfWork, setScopeOfWork] = useState<string[]>([])
  const [estimatedCost, setEstimatedCost] = useState('')
  const [quotedAmount, setQuotedAmount] = useState('')
  const [approvedContractValue, setApprovedContractValue] = useState('')
  const [advanceReceived, setAdvanceReceived] = useState('')
  const [taxRate, setTaxRate] = useState('')
  const [paymentTerms, setPaymentTerms] = useState('')
  const [clientDialogOpen, setClientDialogOpen] = useState(false)
  const [editingClientId, setEditingClientId] = useState<string | null>(null)
  const [clientName, setClientName] = useState('')
  const [clientType, setClientType] = useState('INDIVIDUAL')
  const [contactName, setContactName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [alternatePhone, setAlternatePhone] = useState('')
  const [alternateEmail, setAlternateEmail] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [website, setWebsite] = useState('')
  const [address, setAddress] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [pinCode, setPinCode] = useState('')
  const [gstNumber, setGstNumber] = useState('')
  const [gstRegistered, setGstRegistered] = useState(false)
  const [gstType, setGstType] = useState('REGULAR')
  const [panNumber, setPanNumber] = useState('')
  const [billingAddress, setBillingAddress] = useState('')
  const [billingCity, setBillingCity] = useState('')
  const [billingState, setBillingState] = useState('')
  const [billingPinCode, setBillingPinCode] = useState('')
  const [notes, setNotes] = useState('')
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null)
  const [contactDialogOpen, setContactDialogOpen] = useState(false)
  const [newContactName, setNewContactName] = useState('')
  const [newContactRole, setNewContactRole] = useState('')
  const [newContactPhone, setNewContactPhone] = useState('')
  const [newContactType, setNewContactType] = useState('OTHER')
  const [newContactPrimary, setNewContactPrimary] = useState(false)
  const queryClient = useQueryClient()
  const summary = useQuery({ queryKey: ['dashboard-summary'], queryFn: getDashboardSummary })
  const clients = useQuery({ queryKey: ['clients'], queryFn: () => getClients(), enabled: projectDialogOpen || activeView === 'Clients' })
  const projects = useQuery({ queryKey: ['projects'], queryFn: () => getProjects(), enabled: activeView === 'Projects' })
  const selectedClient = clients.data?.find((client) => client.id === selectedClientId)
  const clientContacts = useQuery({ queryKey: ['client-contacts', selectedClientId], queryFn: () => getClientContacts(selectedClientId!), enabled: Boolean(selectedClientId) })
  const clientProjects = useQuery({ queryKey: ['client-projects', selectedClientId], queryFn: () => getClientProjects(selectedClientId!), enabled: Boolean(selectedClientId) })
  const projectMutation = useMutation({
    mutationFn: (payload: Parameters<typeof createProject>[0]) => editingProjectId ? updateProject(editingProjectId, payload) : createProject(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      setProjectDialogOpen(false)
      setEditingProjectId(null)
      setProjectName('')
      setClientId('')
      setProjectType('OTHER')
      setProjectStatus('DRAFT')
      setStartDate('')
      setExpectedCompletionDate('')
      setDescription('')
      setSiteAddress('')
      setProjectCity('')
      setProjectState('')
      setProjectPinCode('')
      setSiteContactName('')
      setSiteContactPhone('')
      setScopeOfWork([])
      setEstimatedCost('')
      setQuotedAmount('')
      setApprovedContractValue('')
      setAdvanceReceived('')
      setTaxRate('')
      setPaymentTerms('')
    },
  })
  const clientMutation = useMutation({
    mutationFn: (payload: Parameters<typeof createClient>[0]) => editingClientId ? updateClient(editingClientId, payload) : createClient(payload),
    onSuccess: (client) => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      setClientId(client.id)
      setClientDialogOpen(false)
      setClientName('')
      setContactName('')
      setPhone('')
      setEmail('')
      setAlternatePhone('')
      setAlternateEmail('')
      setCompanyName('')
      setWebsite('')
      setAddress('')
      setCity('')
      setState('')
      setPinCode('')
      setGstNumber('')
      setGstRegistered(false)
      setPanNumber('')
      setBillingAddress('')
      setBillingCity('')
      setBillingState('')
      setBillingPinCode('')
      setNotes('')
      setEditingClientId(null)
    },
  })
  const contactMutation = useMutation({
    mutationFn: (payload: Parameters<typeof createClientContact>[1]) => createClientContact(selectedClientId!, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-contacts', selectedClientId] })
      setContactDialogOpen(false)
      setNewContactName('')
      setNewContactRole('')
      setNewContactPhone('')
      setNewContactType('OTHER')
      setNewContactPrimary(false)
    },
  })
  const archiveMutation = useMutation({
    mutationFn: () => archiveClient(selectedClientId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      setSelectedClientId(null)
    },
  })
  const projectArchiveMutation = useMutation({
    mutationFn: () => archiveProject(selectedProject!.id),
    onSuccess: () => {
      queryClient.setQueryData<Project[]>(['projects'], (currentProjects) => currentProjects?.filter((project) => project.id !== selectedProject?.id))
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setSelectedProject(null)
    },
  })
  const quotation = useQuery({ queryKey: ['quotation', selectedProject?.id], queryFn: () => getProjectQuotation(selectedProject!.id), enabled: Boolean(selectedProject) })
  const createQuotationMutation = useMutation({
    mutationFn: () => createProjectQuotation(selectedProject!.id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['quotation', selectedProject?.id] }),
  })
  const [revisionDialogOpen, setRevisionDialogOpen] = useState(false)
  const [revisionReason, setRevisionReason] = useState('')
  const [revisionNotes, setRevisionNotes] = useState('')
  const [revisionSubtotal, setRevisionSubtotal] = useState('')
  const [revisionDiscount, setRevisionDiscount] = useState('')
  const [revisionTax, setRevisionTax] = useState('')
  const [revisionGrandTotal, setRevisionGrandTotal] = useState('')
  const createRevisionMutation = useMutation({
    mutationFn: () => createQuotationRevision(quotation.data!.id, {
      reason: revisionReason.trim() || undefined,
      notes: revisionNotes.trim() || undefined,
      subtotal: Number(revisionSubtotal) || 0,
      discount: Number(revisionDiscount) || 0,
      tax: Number(revisionTax) || 0,
      grand_total: Number(revisionGrandTotal) || 0,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotation', selectedProject?.id] })
      setRevisionDialogOpen(false)
      setRevisionReason(''); setRevisionNotes(''); setRevisionSubtotal(''); setRevisionDiscount(''); setRevisionTax(''); setRevisionGrandTotal('')
    },
  })
  const finalizeRevisionMutation = useMutation({
    mutationFn: (revisionId: string) => finalizeQuotationRevision(revisionId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['quotation', selectedProject?.id] }),
  })
  const [importPreview, setImportPreview] = useState<QuotationImport | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadImportMutation = useMutation({
    mutationFn: (file: File) => uploadQuotationImport(quotation.data!.id, file),
    onSuccess: (data) => setImportPreview(data),
  })
  const confirmImportMutation = useMutation({
    mutationFn: () => confirmQuotationImport(importPreview!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quotation', selectedProject?.id] })
      setImportPreview(null)
    },
  })
  const cancelImportMutation = useMutation({
    mutationFn: () => cancelQuotationImport(importPreview!.id),
    onSuccess: () => setImportPreview(null),
  })
  const handleQuotationFileSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) uploadImportMutation.mutate(file)
  }

  const openProjectDialog = (projectOrEvent?: Project | unknown) => {
    const project = projectOrEvent && typeof projectOrEvent === 'object' && 'id' in projectOrEvent ? projectOrEvent as Project : undefined
    setEditingProjectId(project?.id ?? null)
    if (project) {
      setProjectName(project.name)
      setClientId(project.client_id)
      setProjectType(project.project_type)
      setProjectStatus(project.status)
      setStartDate(project.start_date || '')
      setExpectedCompletionDate(project.expected_completion_date || '')
      setDescription(project.description || '')
      setSiteAddress(project.site_address || '')
      setProjectCity(project.city || '')
      setProjectState(project.state || '')
      setProjectPinCode(project.pin_code || '')
      setSiteContactName(project.site_contact_name || '')
      setSiteContactPhone(project.site_contact_phone || '')
      setScopeOfWork(project.scope_of_work || [])
      setEstimatedCost(project.estimated_cost?.toString() || '')
      setQuotedAmount(project.quoted_amount?.toString() || '')
      setApprovedContractValue(project.approved_contract_value?.toString() || '')
      setAdvanceReceived(project.advance_received?.toString() || '')
      setTaxRate(project.tax_rate?.toString() || '')
      setPaymentTerms(project.payment_terms || '')
    }
    setProjectDialogOpen(true)
    clients.refetch()
  }

  const editSelectedProject = () => {
    if (!selectedProject) return
    const project = selectedProject
    setSelectedProject(null)
    openProjectDialog(project)
  }

  const submitProject = () => {
    if (!projectName.trim() || !clientId) return
    const optionalNumber = (value: string) => value.trim() ? Number(value) : undefined
    projectMutation.mutate({ name: projectName.trim(), client_id: clientId, project_type: projectType, status: projectStatus, start_date: startDate || undefined, expected_completion_date: expectedCompletionDate || undefined, description: description.trim() || undefined, site_address: siteAddress.trim() || undefined, city: projectCity.trim() || undefined, state: projectState.trim() || undefined, pin_code: projectPinCode.trim() || undefined, site_contact_name: siteContactName.trim() || undefined, site_contact_phone: siteContactPhone.trim() || undefined, scope_of_work: scopeOfWork.length ? scopeOfWork : undefined, estimated_cost: optionalNumber(estimatedCost), quoted_amount: optionalNumber(quotedAmount), approved_contract_value: optionalNumber(approvedContractValue), advance_received: optionalNumber(advanceReceived), tax_rate: optionalNumber(taxRate), payment_terms: paymentTerms.trim() || undefined })
  }

  const submitClient = () => {
    if (!clientName.trim()) return
    clientMutation.mutate({ name: clientName.trim(), client_type: clientType, company_name: companyName.trim() || undefined, primary_contact_name: contactName.trim() || undefined, phone: phone.trim() || undefined, alternate_phone: alternatePhone.trim() || undefined, email: email.trim() || undefined, alternate_email: alternateEmail.trim() || undefined, website: website.trim() || undefined, address: address.trim() || undefined, city: city.trim() || undefined, state: state.trim() || undefined, pin_code: pinCode.trim() || undefined, billing_address: billingAddress.trim() || undefined, billing_city: billingCity.trim() || undefined, billing_state: billingState.trim() || undefined, billing_pin_code: billingPinCode.trim() || undefined, gst_number: gstNumber.trim() || undefined, gst_registered: gstRegistered, gst_type: gstRegistered ? gstType : undefined, pan_number: panNumber.trim() || undefined, notes: notes.trim() || undefined })
  }

  const editClient = () => {
    if (!selectedClient) return
    setEditingClientId(selectedClient.id)
    setClientName(selectedClient.name); setClientType(selectedClient.client_type); setCompanyName(selectedClient.company_name || '')
    setContactName(selectedClient.primary_contact_name || ''); setPhone(selectedClient.phone || ''); setAlternatePhone(selectedClient.alternate_phone || '')
    setEmail(selectedClient.email || ''); setAlternateEmail(selectedClient.alternate_email || ''); setWebsite(selectedClient.website || '')
    setAddress(selectedClient.address || ''); setCity(selectedClient.city || ''); setState(selectedClient.state || ''); setPinCode(selectedClient.pin_code || '')
    setBillingAddress(selectedClient.billing_address || ''); setBillingCity(selectedClient.billing_city || ''); setBillingState(selectedClient.billing_state || ''); setBillingPinCode(selectedClient.billing_pin_code || '')
    setGstNumber(selectedClient.gst_number || ''); setGstRegistered(selectedClient.gst_registered); setGstType(selectedClient.gst_type || 'REGULAR'); setPanNumber(selectedClient.pan_number || ''); setNotes(selectedClient.notes || '')
    setSelectedClientId(null)
    setClientDialogOpen(true)
  }

  useEffect(() => {
    const handleClientAction = (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest('button')
      const label = button?.textContent?.trim()
      if (label === 'Edit' && selectedClient) editClient()
      if (label === 'Archive' && selectedClient) archiveMutation.mutate()
    }
    document.addEventListener('click', handleClientAction)
    return () => document.removeEventListener('click', handleClientAction)
  }, [selectedClientId, selectedClient?.id, selectedClient?.is_archived])

  const submitContact = () => {
    if (!newContactName.trim() || !selectedClientId) return
    contactMutation.mutate({ name: newContactName.trim(), role: newContactRole.trim() || undefined, phone: newContactPhone.trim() || undefined, contact_type: newContactType, is_primary: newContactPrimary })
  }

  return <Box className="app-shell">
    {(clientMutation.isError || projectMutation.isError) && <Alert className="validation-banner" severity="error">{clientMutation.isError ? clientMutation.error.message : projectMutation.error?.message}</Alert>}
    {selectedProject && <Paper className="project-client-detail-banner"><Typography variant="overline">Linked client</Typography><Typography variant="h6">{selectedProject.client.name}</Typography><Typography variant="body2">Client ID: {selectedProject.client.client_code}</Typography>{selectedProject.client.is_archived && <Chip label="Archived client" size="small" color="warning" />}</Paper>}
    {projectDialogOpen && <Button className="project-new-client-action" variant="contained" color="secondary" onClick={() => setClientDialogOpen(true)}>Create new client</Button>}
    <Dialog open={Boolean(selectedProject)} onClose={() => setSelectedProject(null)} fullWidth maxWidth="md"><DialogTitle>Project details</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><Stack direction="row" justifyContent="space-between" alignItems="flex-start"><Box><Typography variant="h4">{selectedProject?.name}</Typography><Typography className="muted">{selectedProject?.project_code} | {selectedProject?.project_type} | {selectedProject?.status}</Typography></Box><Stack direction="row" spacing={1}><Button size="small" variant="outlined" onClick={editSelectedProject}>Edit</Button><Button size="small" variant="outlined" color="error" onClick={() => projectArchiveMutation.mutate()} disabled={projectArchiveMutation.isPending || selectedProject?.status === 'ARCHIVED'}>{selectedProject?.status === 'ARCHIVED' ? 'Archived' : 'Archive'}</Button></Stack></Stack><Paper variant="outlined" sx={{ p: 2 }}><Typography variant="h6">Client and schedule</Typography><Typography>Client ID: {selectedProject?.client_id}</Typography><Typography>Start date: {selectedProject?.start_date || 'Not provided'}</Typography><Typography>Expected completion: {selectedProject?.expected_completion_date || 'Not provided'}</Typography></Paper><Paper variant="outlined" sx={{ p: 2 }}><Typography variant="h6">Location and scope</Typography><Typography>{selectedProject?.site_address || 'Address not provided'}</Typography><Typography>{[selectedProject?.city, selectedProject?.state, selectedProject?.pin_code].filter(Boolean).join(', ') || 'Location not provided'}</Typography><Typography>Site contact: {selectedProject?.site_contact_name || 'Not provided'} {selectedProject?.site_contact_phone ? `| ${selectedProject.site_contact_phone}` : ''}</Typography><Typography>Scope: {selectedProject?.scope_of_work?.join(', ') || 'Not provided'}</Typography></Paper><Paper variant="outlined" sx={{ p: 2 }}><Typography variant="h6">Description and financials</Typography><Typography>{selectedProject?.description || 'Description not provided'}</Typography><Typography>Estimated cost: {selectedProject?.estimated_cost ?? 'Not provided'}</Typography><Typography>Quoted amount: {selectedProject?.quoted_amount ?? 'Not provided'}</Typography><Typography>Approved value: {selectedProject?.approved_contract_value ?? 'Not provided'}</Typography><Typography>Advance received: {selectedProject?.advance_received ?? 'Not provided'}</Typography><Typography>Tax / GST: {selectedProject?.tax_rate ? `${selectedProject.tax_rate}%` : 'Not provided'}</Typography><Typography>Payment terms: {selectedProject?.payment_terms || 'Not provided'}</Typography></Paper><Paper variant="outlined" sx={{ p: 2 }}><Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="h6">Quotation</Typography>{!quotation.data && <Button size="small" variant="outlined" onClick={() => createQuotationMutation.mutate()} disabled={createQuotationMutation.isPending}>Create quotation</Button>}{quotation.data && <Button size="small" variant="outlined" onClick={() => setRevisionDialogOpen(true)}>New revision</Button>}{quotation.data && <Button size="small" variant="outlined" onClick={() => fileInputRef.current?.click()} disabled={uploadImportMutation.isPending}>{uploadImportMutation.isPending ? 'Uploading...' : 'Upload quotation'}</Button>}<input ref={fileInputRef} type="file" accept=".xlsx" hidden onChange={handleQuotationFileSelected} /></Stack>{uploadImportMutation.isError && <Alert severity="error">{uploadImportMutation.error.message}</Alert>}{quotation.isLoading && <CircularProgress size={20} />}{quotation.data && <Typography variant="body2" className="muted">{quotation.data.quotation_number} | Status: {quotation.data.status} | Current revision: {quotation.data.current_revision_number || 'None'}</Typography>}{quotation.data?.revisions.length === 0 && <Typography className="muted">No revisions yet. Create the first revision.</Typography>}{quotation.data?.revisions.map((revision) => <Box className="activity-row" key={revision.id}><Box><Typography>{revision.label}</Typography><Typography variant="caption" className="muted">Total: {revision.grand_total}</Typography></Box><Chip label={revision.status} size="small" />{revision.status !== 'FINALIZED' && <Button size="small" onClick={() => finalizeRevisionMutation.mutate(revision.id)} disabled={finalizeRevisionMutation.isPending}>Finalize</Button>}</Box>)}{createQuotationMutation.isError && <Alert severity="error">{createQuotationMutation.error.message}</Alert>}</Paper>{projectArchiveMutation.isError && <Alert severity="error">{projectArchiveMutation.error.message}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => setSelectedProject(null)}>Close</Button></DialogActions></Dialog>
    {selectedClient && <Stack className="selected-client-actions" direction="row" spacing={1}><Button variant="contained" size="small" onClick={editClient}>Edit client</Button><Button variant="outlined" color="error" size="small" onClick={() => archiveMutation.mutate()} disabled={archiveMutation.isPending || selectedClient.is_archived}>{selectedClient.is_archived ? 'Archived' : 'Archive client'}</Button></Stack>}
    <Box component="aside" className="sidebar"><Typography className="brand">Build<span>Quote</span></Typography><Typography className="eyebrow">Construction operations</Typography><Stack spacing={1} className="nav-list">{['Dashboard', 'Projects', 'Clients', 'Quotations', 'Rate master', 'Materials', 'Documents', 'Reports'].map((item) => <Button key={item} onClick={() => setActiveView(item)} className={activeView === item ? 'nav-item active' : 'nav-item'}>{item}</Button>)}</Stack><Box className="sidebar-footer"><Typography variant="caption">MVP foundation</Typography><Typography variant="body2">Structured estimates, preserved history.</Typography></Box></Box>
    <Box component="main" className="main-content"><Stack direction="row" justifyContent="space-between" alignItems="flex-start" className="page-header"><Box><Typography className="eyebrow">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</Typography><Typography variant="h1">{activeView === 'Dashboard' ? 'Good morning.' : activeView}</Typography><Typography className="muted">{activeView === 'Dashboard' ? 'Here is the pulse of your construction pipeline.' : `Manage your ${activeView.toLowerCase()} records.`}</Typography></Box><Stack direction="row" spacing={1}><Button variant="contained" color="secondary" onClick={activeView === 'Clients' ? () => setClientDialogOpen(true) : openProjectDialog}>{activeView === 'Clients' ? 'New client' : 'New project'}</Button>{activeView === 'Projects' && <Button variant="outlined" onClick={() => setClientDialogOpen(true)}>New client</Button>}</Stack></Stack>
      {activeView === 'Projects' && <Paper className="activity-panel"><Typography variant="h2">Projects</Typography>{projects.isLoading && <CircularProgress />}{projects.data?.length === 0 && <Typography className="muted">No projects yet. Create your first project.</Typography>}{projects.data?.map((project) => <Box className="activity-row project-row" key={project.id} onClick={() => setSelectedProject(project)} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') setSelectedProject(project) }}><Box><Typography>{project.name}</Typography><Typography variant="caption" className="muted">{project.project_code} | {project.client.name}{project.client.is_archived ? ' | Archived client' : ''}</Typography></Box><Typography variant="caption">{project.client.company_name || project.client.client_code}</Typography><Chip label="View details" size="small" /></Box>)}</Paper>}
      {activeView === 'Clients' && <Paper className="activity-panel"><Typography variant="h2">Clients</Typography>{clients.isLoading && <CircularProgress />}{clients.data?.length === 0 && <Typography className="muted">No clients yet. Create your first client.</Typography>}{clients.data?.map((client) => <Box className="activity-row" key={client.id} onClick={() => setSelectedClientId(client.id)} sx={{ cursor: 'pointer' }}><Box><Typography>{client.name}</Typography><Typography variant="caption" className="muted">{client.company_name || client.client_type} {client.primary_contact_name ? `| ${client.primary_contact_name}` : ''}</Typography></Box><Typography variant="caption">{client.gst_registered && client.gst_number ? `GSTIN ${client.gst_number}` : 'GST not registered'}</Typography><Chip label="View details" size="small" /></Box>)}</Paper>}
      {activeView === 'Quotations' && <Paper className="activity-panel"><Typography variant="h2">Quotations</Typography><Typography className="muted">Quotation management will appear here after a project is created.</Typography></Paper>}
      {activeView !== 'Dashboard' && activeView !== 'Projects' && activeView !== 'Clients' && activeView !== 'Quotations' && <Paper className="activity-panel"><Typography variant="h2">{activeView}</Typography><Typography className="muted">This workspace is reserved for the next module.</Typography></Paper>}
      {activeView !== 'Dashboard' && activeView !== 'Projects' && activeView !== 'Clients' && activeView !== 'Quotations' ? null : null}
      {activeView === 'Dashboard' && <>
      {summary.isLoading && <CircularProgress />}{summary.isError && <Alert severity="error">Dashboard API is unavailable. Start the backend to load live figures.</Alert>}
      <Grid2 container spacing={2} className="metrics">{metrics.map(metric => <Grid2 key={metric.key} size={{ xs: 12, sm: 6, lg: 3 }}><Paper className="metric-card"><Box className="metric-bar" sx={{ backgroundColor: metric.accent }} /><Typography className="metric-label">{metric.label}</Typography><Typography className="metric-value">{summary.data?.[metric.key] ?? '--'}</Typography><Typography variant="caption" className="muted">Live from workspace</Typography></Paper></Grid2>)}</Grid2>
      <Grid2 container spacing={2} className="lower-grid"><Grid2 size={{ xs: 12, lg: 7 }}><Paper className="activity-panel"><Stack direction="row" justifyContent="space-between" alignItems="center"><Box><Typography variant="h2">Recent activity</Typography><Typography className="muted">The latest movement across projects and revisions.</Typography></Box><Chip label="All activity" variant="outlined" /></Stack>{['Connect backend to see activity', 'Quotation history will appear here', 'Audit events are ready for the next phase'].map((text, index) => <Box className="activity-row" key={text}><Box className={`activity-dot dot-${index}`} /><Typography>{text}</Typography><Typography variant="caption" className="muted">Foundation</Typography></Box>)}</Paper></Grid2><Grid2 size={{ xs: 12, lg: 5 }}><Paper className="quick-panel"><Typography variant="h2">Move work forward</Typography><Typography className="muted">Start with the records that make every quotation traceable.</Typography><Stack spacing={1.5} mt={3}><Button variant="outlined" fullWidth onClick={openProjectDialog}>New project</Button><Button variant="outlined" fullWidth onClick={() => setActiveView('Projects')}>View projects</Button><Button variant="outlined" fullWidth onClick={() => setClientDialogOpen(true)}>Manage clients</Button></Stack></Paper></Grid2></Grid2></>}
      <Dialog open={projectDialogOpen} onClose={() => setProjectDialogOpen(false)} fullWidth maxWidth="md"><DialogTitle>Create project</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><Typography variant="h6">Project information</Typography><Grid2 container spacing={2}><Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Project name" value={projectName} onChange={(event) => setProjectName(event.target.value)} required autoFocus /></Grid2><Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Project code" value="Generated on save" disabled /></Grid2><Grid2 size={{ xs: 12, sm: 6 }}><FormControl fullWidth required><InputLabel>Project type</InputLabel><Select value={projectType} label="Project type" onChange={(event) => setProjectType(event.target.value)}>{['RESIDENTIAL', 'COMMERCIAL', 'INDUSTRIAL', 'RENOVATION', 'OTHER'].map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}</Select></FormControl></Grid2><Grid2 size={{ xs: 12, sm: 6 }}><FormControl fullWidth><InputLabel>Status</InputLabel><Select value={projectStatus} label="Status" onChange={(event) => setProjectStatus(event.target.value)}>{['DRAFT', 'ENQUIRY', 'QUOTATION', 'APPROVED', 'IN_PROGRESS'].map((status) => <MenuItem key={status} value={status}>{status.replace(/_/g, ' ')}</MenuItem>)}</Select></FormControl></Grid2><Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Start date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} InputLabelProps={{ shrink: true }} /></Grid2><Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Expected completion" type="date" value={expectedCompletionDate} onChange={(event) => setExpectedCompletionDate(event.target.value)} InputLabelProps={{ shrink: true }} error={Boolean(dateOrderError(startDate, expectedCompletionDate))} helperText={dateOrderError(startDate, expectedCompletionDate)} /></Grid2></Grid2><Typography variant="h6">Client</Typography><FormControl fullWidth required><InputLabel>Client</InputLabel><Select value={clientId} label="Client" onChange={(event) => setClientId(event.target.value)}>{clients.isLoading && <MenuItem disabled>Loading clients...</MenuItem>}{clients.data?.map((client) => <MenuItem key={client.id} value={client.id}>{client.name}{client.company_name ? ` | ${client.company_name}` : ''}</MenuItem>)}</Select></FormControl>{clients.data?.find((client) => client.id === clientId) && <Typography className="muted">Contact: {clients.data.find((client) => client.id === clientId)?.primary_contact_name || 'Not provided'} | Phone: {clients.data.find((client) => client.id === clientId)?.phone || 'Not provided'} | Email: {clients.data.find((client) => client.id === clientId)?.email || 'Not provided'}</Typography>}{clients.data?.length === 0 && <Alert severity="info">Create a client first before creating a project. <Button size="small" onClick={() => setClientDialogOpen(true)}>Create client</Button></Alert>}<Typography variant="h6">Project location</Typography><TextField label="Address" value={siteAddress} onChange={(event) => setSiteAddress(event.target.value)} multiline minRows={2} /><Grid2 container spacing={2}><Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="City" value={projectCity} onChange={(event) => setProjectCity(event.target.value)} /></Grid2><Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="State" value={projectState} onChange={(event) => setProjectState(event.target.value)} error={Boolean(stateError(projectState))} helperText={stateError(projectState)} /></Grid2><Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="PIN code" value={projectPinCode} onChange={(event) => setProjectPinCode(event.target.value)} error={Boolean(pinCodeError(projectPinCode))} helperText={pinCodeError(projectPinCode)} /></Grid2></Grid2><Grid2 container spacing={2}><Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Site contact person" value={siteContactName} onChange={(event) => setSiteContactName(event.target.value)} /></Grid2><Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Site contact phone" value={siteContactPhone} onChange={(event) => setSiteContactPhone(event.target.value)} error={Boolean(mobileError(siteContactPhone))} helperText={mobileError(siteContactPhone)} /></Grid2></Grid2><Typography variant="h6">Scope of work</Typography><Grid2 container spacing={1}>{['Civil', 'Structural', 'Electrical', 'Plumbing', 'Painting', 'Flooring', 'Other'].map((scope) => <Grid2 size={{ xs: 6, sm: 3 }} key={scope}><FormControlLabel control={<Checkbox checked={scopeOfWork.includes(scope)} onChange={() => setScopeOfWork((current) => current.includes(scope) ? current.filter((item) => item !== scope) : [...current, scope])} />} label={scope} /></Grid2>)}</Grid2><Typography variant="h6">Description</Typography><TextField label="Project description" value={description} onChange={(event) => setDescription(event.target.value)} multiline minRows={4} /><Typography variant="h6">Financial information</Typography><Grid2 container spacing={2}>{[['Estimated cost', estimatedCost, setEstimatedCost], ['Quoted amount', quotedAmount, setQuotedAmount], ['Approved contract value', approvedContractValue, setApprovedContractValue], ['Advance received', advanceReceived, setAdvanceReceived], ['Tax / GST %', taxRate, setTaxRate]].map(([label, value, setter]) => <Grid2 size={{ xs: 12, sm: 6 }} key={label as string}><TextField fullWidth label={label as string} type="number" value={value as string} onChange={(event) => (setter as (value: string) => void)(event.target.value)} inputProps={{ min: 0, step: '0.01' }} /></Grid2>)}<Grid2 size={{ xs: 12 }}><TextField fullWidth label="Payment terms" value={paymentTerms} onChange={(event) => setPaymentTerms(event.target.value)} /></Grid2></Grid2>{projectMutation.isError && <Alert severity="error">{projectMutation.error.message}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => setProjectDialogOpen(false)}>Cancel</Button><Button variant="contained" onClick={submitProject} disabled={!projectName.trim() || !clientId || projectMutation.isPending || Boolean(stateError(projectState) || pinCodeError(projectPinCode) || mobileError(siteContactPhone) || dateOrderError(startDate, expectedCompletionDate))}>{projectMutation.isPending ? 'Creating...' : 'Create project'}</Button></DialogActions></Dialog>
      <Dialog open={clientDialogOpen} onClose={() => setClientDialogOpen(false)} fullWidth maxWidth="md"><DialogTitle>Client master</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><Typography variant="h6">Identity and contact</Typography><TextField label="Client name" value={clientName} onChange={(event) => setClientName(event.target.value)} required autoFocus /><TextField label="Company / institution name" value={companyName} onChange={(event) => setCompanyName(event.target.value)} /><FormControl fullWidth><InputLabel>Client type</InputLabel><Select value={clientType} label="Client type" onChange={(event) => setClientType(event.target.value)}>{['INDIVIDUAL', 'COMPANY', 'INSTITUTION', 'COLLEGE', 'SCHOOL', 'OTHER'].map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}</Select></FormControl><TextField label="Primary contact name" value={contactName} onChange={(event) => setContactName(event.target.value)} /><TextField label="Phone number" value={phone} onChange={(event) => setPhone(event.target.value)} error={Boolean(mobileError(phone))} helperText={mobileError(phone)} /><TextField label="Alternate phone" value={alternatePhone} onChange={(event) => setAlternatePhone(event.target.value)} error={Boolean(mobileError(alternatePhone))} helperText={mobileError(alternatePhone)} /><TextField label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} error={Boolean(emailError(email))} helperText={emailError(email)} /><TextField label="Alternate email" type="email" value={alternateEmail} onChange={(event) => setAlternateEmail(event.target.value)} error={Boolean(emailError(alternateEmail))} helperText={emailError(alternateEmail)} /><TextField label="Website" value={website} onChange={(event) => setWebsite(event.target.value)} /><Typography variant="h6">Registered address</Typography><TextField label="Address" value={address} onChange={(event) => setAddress(event.target.value)} multiline minRows={2} /><Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}><TextField fullWidth label="City" value={city} onChange={(event) => setCity(event.target.value)} /><TextField fullWidth label="State" value={state} onChange={(event) => setState(event.target.value)} error={Boolean(stateError(state))} helperText={stateError(state)} /><TextField fullWidth label="PIN code" value={pinCode} onChange={(event) => setPinCode(event.target.value)} error={Boolean(pinCodeError(pinCode))} helperText={pinCodeError(pinCode)} /></Stack><Typography variant="h6">Billing address</Typography><TextField label="Billing address" value={billingAddress} onChange={(event) => setBillingAddress(event.target.value)} multiline minRows={2} /><Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}><TextField fullWidth label="Billing city" value={billingCity} onChange={(event) => setBillingCity(event.target.value)} /><TextField fullWidth label="Billing state" value={billingState} onChange={(event) => setBillingState(event.target.value)} error={Boolean(stateError(billingState))} helperText={stateError(billingState)} /><TextField fullWidth label="Billing PIN code" value={billingPinCode} onChange={(event) => setBillingPinCode(event.target.value)} error={Boolean(pinCodeError(billingPinCode))} helperText={pinCodeError(billingPinCode)} /></Stack><Typography variant="h6">Tax and business identity</Typography><FormControlLabel control={<Checkbox checked={gstRegistered} onChange={(event) => setGstRegistered(event.target.checked)} />} label="GST registered" /><TextField label="GSTIN" value={gstNumber} onChange={(event) => setGstNumber(event.target.value.toUpperCase())} inputProps={{ maxLength: 15 }} error={Boolean(gstinError(gstNumber))} helperText={gstinError(gstNumber) || "15-character GST identification number"} /><FormControl fullWidth><InputLabel>GST type</InputLabel><Select value={gstType} label="GST type" onChange={(event) => setGstType(event.target.value)} disabled={!gstRegistered}>{['REGULAR', 'COMPOSITION', 'CASUAL', 'SEZ', 'UNREGISTERED'].map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}</Select></FormControl><TextField label="PAN number" value={panNumber} onChange={(event) => setPanNumber(event.target.value.toUpperCase())} error={Boolean(panError(panNumber))} helperText={panError(panNumber)} inputProps={{ maxLength: 10 }} /><TextField label="Notes" value={notes} onChange={(event) => setNotes(event.target.value)} multiline minRows={3} />{clientMutation.isError && <Alert severity="error">{clientMutation.error.message}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => setClientDialogOpen(false)}>Cancel</Button><Button variant="contained" onClick={submitClient} disabled={!clientName.trim() || clientMutation.isPending || Boolean(mobileError(phone) || mobileError(alternatePhone) || emailError(email) || emailError(alternateEmail) || stateError(state) || pinCodeError(pinCode) || stateError(billingState) || pinCodeError(billingPinCode) || gstinError(gstNumber) || panError(panNumber))}>{clientMutation.isPending ? 'Saving...' : 'Save client'}</Button></DialogActions></Dialog>
      <Dialog open={Boolean(selectedClient)} onClose={() => setSelectedClientId(null)} fullWidth maxWidth="md"><DialogTitle>Client details</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><Stack direction="row" justifyContent="space-between" alignItems="flex-start"><Box><Typography variant="h4">{selectedClient?.name}</Typography><Typography className="muted">Client ID: {selectedClient?.client_code} | Type: {selectedClient?.client_type}</Typography></Box><Stack direction="row" spacing={1}><Button size="small" variant="outlined">Edit</Button><Button size="small" variant="outlined">Archive</Button></Stack></Stack><Paper variant="outlined" sx={{ p: 2 }}><Typography variant="h6">Contact information</Typography><Typography>Primary contact: {selectedClient?.primary_contact_name || 'Not provided'}</Typography><Typography>Mobile: {selectedClient?.phone || 'Not provided'}</Typography><Typography>Email: {selectedClient?.email || 'Not provided'}</Typography><Typography>Alternate: {selectedClient?.alternate_phone || selectedClient?.alternate_email || 'Not provided'}</Typography></Paper><Paper variant="outlined" sx={{ p: 2 }}><Typography variant="h6">Address</Typography><Typography>{selectedClient?.address || 'Not provided'}</Typography><Typography>{[selectedClient?.city, selectedClient?.state, selectedClient?.pin_code].filter(Boolean).join(', ') || 'Location not provided'}</Typography></Paper><Paper variant="outlined" sx={{ p: 2 }}><Typography variant="h6">Tax / billing</Typography><Typography>GST: {selectedClient?.gst_registered && selectedClient?.gst_number ? `${selectedClient.gst_number} (${selectedClient.gst_type || 'registered'})` : 'Not registered'}</Typography><Typography>PAN: {selectedClient?.pan_number || 'Not provided'}</Typography><Typography>Billing: {selectedClient?.billing_address || 'Same as registered address / not provided'}</Typography></Paper><Paper variant="outlined" sx={{ p: 2 }}><Stack direction="row" justifyContent="space-between"><Typography variant="h6">Contacts</Typography><Button size="small" onClick={() => setContactDialogOpen(true)}>+ Add contact</Button></Stack>{clientContacts.data?.map((contact) => <Box className="activity-row" key={contact.id}><Typography>{contact.name}</Typography><Typography variant="caption">{contact.role || contact.contact_type}</Typography><Typography variant="caption">{contact.phone || '-'}</Typography><Chip label={contact.is_primary ? 'Primary' : contact.contact_type} size="small" /></Box>)}{clientContacts.data?.length === 0 && <Typography className="muted">No additional contacts.</Typography>}</Paper><Paper variant="outlined" sx={{ p: 2 }}><Typography variant="h6">Projects</Typography>{clientProjects.data?.map((project) => <Box className="activity-row" key={project.id}><Typography>{project.project_code}</Typography><Typography>{project.name}</Typography><Chip label={project.status} size="small" /></Box>)}{clientProjects.data?.length === 0 && <Typography className="muted">No projects associated with this client.</Typography>}</Paper><Paper variant="outlined" sx={{ p: 2 }}><Typography variant="h6">Client notes</Typography><Typography>{selectedClient?.notes || 'No notes recorded.'}</Typography></Paper></Stack></DialogContent><DialogActions><Button onClick={() => setSelectedClientId(null)}>Close</Button></DialogActions></Dialog>
      <Dialog open={contactDialogOpen} onClose={() => setContactDialogOpen(false)} fullWidth maxWidth="sm"><DialogTitle>Add contact</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><TextField label="Name" value={newContactName} onChange={(event) => setNewContactName(event.target.value)} required autoFocus /><TextField label="Role" value={newContactRole} onChange={(event) => setNewContactRole(event.target.value)} /><TextField label="Phone" value={newContactPhone} onChange={(event) => setNewContactPhone(event.target.value)} error={Boolean(mobileError(newContactPhone))} helperText={mobileError(newContactPhone)} /><FormControl fullWidth><InputLabel>Contact type</InputLabel><Select value={newContactType} label="Contact type" onChange={(event) => setNewContactType(event.target.value)}>{['ADMIN', 'ENGINEER', 'SITE', 'ACCOUNTS', 'OTHER'].map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}</Select></FormControl><FormControlLabel control={<Checkbox checked={newContactPrimary} onChange={(event) => setNewContactPrimary(event.target.checked)} />} label="Primary contact" /></Stack></DialogContent><DialogActions><Button onClick={() => setContactDialogOpen(false)}>Cancel</Button><Button variant="contained" onClick={submitContact} disabled={!newContactName.trim() || contactMutation.isPending}>Save contact</Button></DialogActions></Dialog>
      <Dialog open={revisionDialogOpen} onClose={() => setRevisionDialogOpen(false)} fullWidth maxWidth="sm"><DialogTitle>New quotation revision</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><TextField label="Reason" value={revisionReason} onChange={(event) => setRevisionReason(event.target.value)} /><TextField label="Notes" value={revisionNotes} onChange={(event) => setRevisionNotes(event.target.value)} multiline minRows={2} /><TextField label="Subtotal" type="number" value={revisionSubtotal} onChange={(event) => setRevisionSubtotal(event.target.value)} inputProps={{ min: 0, step: '0.01' }} /><TextField label="Discount" type="number" value={revisionDiscount} onChange={(event) => setRevisionDiscount(event.target.value)} inputProps={{ min: 0, step: '0.01' }} /><TextField label="Tax" type="number" value={revisionTax} onChange={(event) => setRevisionTax(event.target.value)} inputProps={{ min: 0, step: '0.01' }} /><TextField label="Grand total" type="number" value={revisionGrandTotal} onChange={(event) => setRevisionGrandTotal(event.target.value)} inputProps={{ min: 0, step: '0.01' }} />{createRevisionMutation.isError && <Alert severity="error">{createRevisionMutation.error.message}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => setRevisionDialogOpen(false)}>Cancel</Button><Button variant="contained" onClick={() => createRevisionMutation.mutate()} disabled={!revisionGrandTotal.trim() || createRevisionMutation.isPending}>{createRevisionMutation.isPending ? 'Creating...' : 'Create revision'}</Button></DialogActions></Dialog>
      <Dialog open={Boolean(importPreview)} onClose={() => setImportPreview(null)} fullWidth maxWidth="md"><DialogTitle>Review quotation import</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><Typography variant="body2" className="muted">{importPreview?.original_filename}</Typography><Typography variant="body2">Subtotal: {importPreview?.subtotal} | Items: {importPreview?.parsed_items.length} | Sections: {new Set(importPreview?.parsed_items.map((item) => item.section_name).filter(Boolean)).size}</Typography><Typography variant="h6">Detected sheets</Typography>{importPreview?.detected_sheets.map((sheet) => <Box className="activity-row" key={sheet.name}><Box><Typography>{sheet.name}</Typography><Typography variant="caption" className="muted">{sheet.classification}</Typography></Box><Typography variant="caption">{sheet.item_count} items</Typography><Chip label={sheet.parsed ? 'Imported' : 'Not imported'} size="small" color={sheet.parsed ? 'success' : 'default'} /></Box>)}{importPreview && importPreview.warnings.length > 0 && <Alert severity="warning">{importPreview.warnings.join(' ')}</Alert>}{confirmImportMutation.isError && <Alert severity="error">{confirmImportMutation.error.message}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => cancelImportMutation.mutate()} disabled={cancelImportMutation.isPending}>Cancel import</Button><Button variant="contained" onClick={() => confirmImportMutation.mutate()} disabled={!importPreview?.parsed_items.length || confirmImportMutation.isPending}>{confirmImportMutation.isPending ? 'Confirming...' : 'Confirm import'}</Button></DialogActions></Dialog>
    </Box>
  </Box>
}
