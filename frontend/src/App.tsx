import { archiveClient, archiveProject, archiveQuotation, cancelQuotationImport, closeProject, confirmQuotationImport, createClient, createClientContact, createProject, createProjectQuotation, createQuotationRevision, finalizeQuotationRevision, getAccessToken, getClientContacts, getClientProjects, getClients, getCurrentUser, getDashboardSummary, getProjectQuotation, getProjects, getQuotations, login, setAccessToken, updateClient, updateProject, uploadQuotationImport, type Client, type Project, type QuotationImport, type QuotationListItem } from './api'
import { dateOrderError, emailError, gstinError, mobileError, panError, pinCodeError, stateError } from './validation'
import ClientsScreen from './features/clients/ClientsScreen'
import ExecutiveDashboard from './features/dashboard/ExecutiveDashboard'
import ProjectsScreen from './features/projects/ProjectsScreen'
import { canArchiveProject, isProjectClosed } from './features/projects/projectStatus'
import QuotationsScreen from './features/quotations/QuotationsScreen'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, Grid2, InputLabel, MenuItem, Paper, Select, Snackbar, Stack, TextField, Typography } from '@mui/material'

type ArchiveTarget = { kind: 'client'; id: string; label: string } | { kind: 'project'; id: string; label: string } | { kind: 'quotation'; id: string; label: string }

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authChecking, setAuthChecking] = useState(true)
  const queryClient = useQueryClient()
  const loginMutation = useMutation({
    mutationFn: ({ username, password }: { username: string; password: string }) => login(username, password),
    onSuccess: (token) => {
      setAccessToken(token)
      setIsAuthenticated(true)
    },
  })

  useEffect(() => {
    if (!getAccessToken()) {
      setAuthChecking(false)
      return
    }
    let active = true
    getCurrentUser()
      .then(() => { if (active) setIsAuthenticated(true) })
      .catch(() => { setAccessToken(null) })
      .finally(() => { if (active) setAuthChecking(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const handleUnauthorized = () => {
      setAccessToken(null)
      queryClient.clear()
      setIsAuthenticated(false)
    }
    window.addEventListener('buildquote:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('buildquote:unauthorized', handleUnauthorized)
  }, [queryClient])

  const handleSignOut = () => {
    setAccessToken(null)
    queryClient.clear()
    setIsAuthenticated(false)
  }

  const [activeView, setActiveView] = useState('Dashboard')
  const [notice, setNotice] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const showSuccess = (message: string) => setNotice({ message, severity: 'success' })
  const [archiveTarget, setArchiveTargetState] = useState<ArchiveTarget | null>(null)
  const [projectToClose, setProjectToClose] = useState<Project | null>(null)
  const [newQuotationDialogOpen, setNewQuotationDialogOpen] = useState(false)
  const [newQuotationProjectId, setNewQuotationProjectId] = useState('')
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
  const summary = useQuery({ queryKey: ['dashboard-summary'], queryFn: getDashboardSummary, enabled: isAuthenticated })
  const clients = useQuery({ queryKey: ['clients'], queryFn: () => getClients(), enabled: isAuthenticated && projectDialogOpen })
  const clientDirectory = useQuery({ queryKey: ['client-directory'], queryFn: () => getClients(true), enabled: isAuthenticated && activeView === 'Clients' })
  const projects = useQuery({ queryKey: ['projects'], queryFn: () => getProjects(true), enabled: isAuthenticated && (activeView === 'Projects' || activeView === 'Clients' || activeView === 'Quotations' || projectDialogOpen) })
  const quotations = useQuery({ queryKey: ['quotations'], queryFn: getQuotations, enabled: isAuthenticated && activeView === 'Quotations' })
  const selectedClient = clientDirectory.data?.find((client) => client.id === selectedClientId)
  const clientContacts = useQuery({ queryKey: ['client-contacts', selectedClientId], queryFn: () => getClientContacts(selectedClientId!), enabled: isAuthenticated && Boolean(selectedClientId) })
  const clientProjects = useQuery({ queryKey: ['client-projects', selectedClientId], queryFn: () => getClientProjects(selectedClientId!), enabled: isAuthenticated && Boolean(selectedClientId) })
  const selectedClientOpenProjectCount = selectedClient
    ? (projects.data ?? []).filter((project) => project.client_id === selectedClient.id && !isProjectClosed(project.status)).length
    : 0
  const projectMutation = useMutation({
    mutationFn: (payload: Parameters<typeof createProject>[0]) => editingProjectId ? updateProject(editingProjectId, payload) : createProject(payload),
    onSuccess: () => {
      const wasEditing = editingProjectId !== null
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      showSuccess(wasEditing ? 'Project changes saved.' : 'Project created.')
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
      const wasEditing = editingClientId !== null
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['client-directory'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      if (projectDialogOpen) setClientId(client.id)
      showSuccess(wasEditing ? 'Client changes saved.' : 'Client created.')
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
      setGstType('REGULAR')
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
      showSuccess('Contact saved.')
    },
  })
  const archiveMutation = useMutation({
    mutationFn: (clientId: string) => archiveClient(clientId),
    onSuccess: (client) => {
      queryClient.invalidateQueries({ queryKey: ['clients'] })
      queryClient.invalidateQueries({ queryKey: ['client-directory'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setSelectedClientId(null)
      setArchiveTarget(null)
      showSuccess(`${client.name} archived. It remains in project and quotation history.`)
    },
  })
  const projectArchiveMutation = useMutation({
    mutationFn: (projectId: string) => archiveProject(projectId),
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setSelectedProject(null)
      setArchiveTarget(null)
      showSuccess(`${project.name} archived. Project and quotation history is retained.`)
    },
  })
  const projectCloseMutation = useMutation({
    mutationFn: (projectId: string) => closeProject(projectId),
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      queryClient.invalidateQueries({ queryKey: ['client-projects'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setSelectedProject((current) => current?.id === project.id ? project : current)
      setProjectToClose(null)
      showSuccess(`${project.name} marked as completed. Client archiving is available after its other projects are closed.`)
    },
  })
  const quotationArchiveMutation = useMutation({
    mutationFn: (quotationId: string) => archiveQuotation(quotationId),
    onSuccess: (quotation) => {
      queryClient.invalidateQueries({ queryKey: ['quotations'] })
      queryClient.invalidateQueries({ queryKey: ['quotation'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setArchiveTarget(null)
      showSuccess(`${quotation.quotation_number} archived. Revisions and import history are retained.`)
    },
  })
  const setArchiveTarget = (target: ArchiveTarget | null) => {
    if (target) {
      archiveMutation.reset()
      projectArchiveMutation.reset()
      quotationArchiveMutation.reset()
    }
    setArchiveTargetState(target)
  }
  const requestCloseProject = (project: Project) => {
    projectCloseMutation.reset()
    setProjectToClose(project)
  }
  const quotation = useQuery({ queryKey: ['quotation', selectedProject?.id], queryFn: () => getProjectQuotation(selectedProject!.id), enabled: isAuthenticated && Boolean(selectedProject) })
  const createQuotationMutation = useMutation({
    mutationFn: (projectId: string) => createProjectQuotation(projectId),
    onSuccess: (createdQuotation) => {
      queryClient.invalidateQueries({ queryKey: ['quotation'] })
      queryClient.invalidateQueries({ queryKey: ['quotations'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setNewQuotationDialogOpen(false)
      setNewQuotationProjectId('')
      showSuccess(`Quotation ${createdQuotation.quotation_number} created.`)
    },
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
    onSuccess: (revision) => {
      queryClient.invalidateQueries({ queryKey: ['quotation', selectedProject?.id] })
      queryClient.invalidateQueries({ queryKey: ['quotations'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setRevisionDialogOpen(false)
      setRevisionReason(''); setRevisionNotes(''); setRevisionSubtotal(''); setRevisionDiscount(''); setRevisionTax(''); setRevisionGrandTotal('')
      showSuccess(`${revision.label} created. Finalize it when ready.`)
    },
  })
  const finalizeRevisionMutation = useMutation({
    mutationFn: (revisionId: string) => finalizeQuotationRevision(revisionId),
    onSuccess: (revision) => {
      queryClient.invalidateQueries({ queryKey: ['quotation', selectedProject?.id] })
      queryClient.invalidateQueries({ queryKey: ['quotations'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      showSuccess(`${revision.label} finalized and locked.`)
    },
  })
  const [importPreview, setImportPreview] = useState<QuotationImport | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadImportMutation = useMutation({
    mutationFn: (file: File) => uploadQuotationImport(quotation.data!.id, file),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setImportPreview(data)
      showSuccess('Workbook analyzed. Review the import before saving it as a revision.')
    },
  })
  const confirmImportMutation = useMutation({
    mutationFn: () => confirmQuotationImport(importPreview!.id),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['quotation', selectedProject?.id] })
      queryClient.invalidateQueries({ queryKey: ['quotations'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setImportPreview(null)
      showSuccess(`${result.label} imported as a new quotation revision.`)
    },
  })
  const cancelImportMutation = useMutation({
    mutationFn: () => cancelQuotationImport(importPreview!.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] })
      setImportPreview(null)
      showSuccess('Import cancelled. No quotation revision was created.')
    },
  })
  const handleQuotationFileSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) uploadImportMutation.mutate(file)
  }

  const openProjectDialog = (project?: Project) => {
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
    } else {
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

  const openClientDialog = (client?: Client) => {
    setEditingClientId(client?.id ?? null)
    setClientName(client?.name || '')
    setClientType(client?.client_type || 'INDIVIDUAL')
    setCompanyName(client?.company_name || '')
    setContactName(client?.primary_contact_name || '')
    setPhone(client?.phone || '')
    setAlternatePhone(client?.alternate_phone || '')
    setEmail(client?.email || '')
    setAlternateEmail(client?.alternate_email || '')
    setWebsite(client?.website || '')
    setAddress(client?.address || '')
    setCity(client?.city || '')
    setState(client?.state || '')
    setPinCode(client?.pin_code || '')
    setBillingAddress(client?.billing_address || '')
    setBillingCity(client?.billing_city || '')
    setBillingState(client?.billing_state || '')
    setBillingPinCode(client?.billing_pin_code || '')
    setGstNumber(client?.gst_number || '')
    setGstRegistered(client?.gst_registered ?? false)
    setGstType(client?.gst_type || 'REGULAR')
    setPanNumber(client?.pan_number || '')
    setNotes(client?.notes || '')
    setSelectedClientId(null)
    setClientDialogOpen(true)
  }

  const confirmArchive = () => {
    if (!archiveTarget) return
    if (archiveTarget.kind === 'client') archiveMutation.mutate(archiveTarget.id)
    else if (archiveTarget.kind === 'project') projectArchiveMutation.mutate(archiveTarget.id)
    else quotationArchiveMutation.mutate(archiveTarget.id)
  }
  const requestArchive = (target: ArchiveTarget) => {
    setArchiveTarget(target)
  }
  const openNewQuotationDialog = () => {
    createQuotationMutation.reset()
    setNewQuotationProjectId('')
    setNewQuotationDialogOpen(true)
  }
  const availableQuotationProjects = (projects.data ?? []).filter((project) =>
    project.status !== 'ARCHIVED' && !project.client.is_archived && !quotations.data?.some((item) => item.project.id === project.id),
  )
  const projectTypeOptions = [...new Set(['RESIDENTIAL', 'COMMERCIAL', 'INDUSTRIAL', 'INSTITUTIONAL', 'RENOVATION', 'OTHER', projectType])]
  const pageDescriptions: Record<string, string> = {
    Clients: 'Manage customer relationships, contacts and tax details.',
    Projects: 'Track project delivery, financial commitments and client ownership.',
    Quotations: 'Review commercial status, totals and quotation revision history.',
  }

  const submitContact = () => {
    if (!newContactName.trim() || !selectedClientId) return
    contactMutation.mutate({ name: newContactName.trim(), role: newContactRole.trim() || undefined, phone: newContactPhone.trim() || undefined, contact_type: newContactType, is_primary: newContactPrimary })
  }

  if (authChecking) return <Box className="auth-loading"><CircularProgress /></Box>
  if (!isAuthenticated) {
    return <LoginScreen onSubmit={(username, password) => loginMutation.mutate({ username, password })} error={loginMutation.error?.message} isPending={loginMutation.isPending} />
  }

  return <Box className="app-shell">
    {(clientMutation.isError || projectMutation.isError) && <Alert className="validation-banner" severity="error">{clientMutation.isError ? clientMutation.error.message : projectMutation.error?.message}</Alert>}
    <Dialog open={Boolean(archiveTarget)} onClose={() => setArchiveTarget(null)} maxWidth="xs" fullWidth>
      <DialogTitle>Archive {archiveTarget?.kind}?</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          <Typography><strong>{archiveTarget?.label}</strong> will be hidden from active {archiveTarget?.kind} records.</Typography>
          <Alert severity="info">{archiveTarget?.kind === 'client' ? 'Every associated project must be completed, rejected or archived. Client information remains available in project and quotation history.' : archiveTarget?.kind === 'quotation' ? 'All revisions and imported workbook history are retained. An archived quotation is read-only.' : 'The project and its quotation history are retained. Archiving does not delete data.'}</Alert>
          {archiveMutation.isError && archiveTarget?.kind === 'client' && <Alert severity="error">{archiveMutation.error.message}</Alert>}
          {projectArchiveMutation.isError && archiveTarget?.kind === 'project' && <Alert severity="error">{projectArchiveMutation.error.message}</Alert>}
          {quotationArchiveMutation.isError && archiveTarget?.kind === 'quotation' && <Alert severity="error">{quotationArchiveMutation.error.message}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={() => setArchiveTarget(null)}>Cancel</Button><Button color="error" variant="contained" onClick={confirmArchive} disabled={archiveMutation.isPending || projectArchiveMutation.isPending || quotationArchiveMutation.isPending}>{archiveMutation.isPending || projectArchiveMutation.isPending || quotationArchiveMutation.isPending ? 'Archiving...' : `Archive ${archiveTarget?.kind}`}</Button></DialogActions>
    </Dialog>
    <Dialog open={Boolean(projectToClose)} onClose={() => setProjectToClose(null)} maxWidth="xs" fullWidth>
      <DialogTitle>Close project?</DialogTitle>
      <DialogContent><Stack spacing={1.5} sx={{ pt: 1 }}>
        <Typography>Mark <strong>{projectToClose?.name}</strong> as completed?</Typography>
        <Alert severity="info">Project and quotation records remain available. A client can be archived after all of its projects are completed, rejected or archived.</Alert>
        {projectCloseMutation.isError && <Alert severity="error">{projectCloseMutation.error.message}</Alert>}
      </Stack></DialogContent>
      <DialogActions><Button onClick={() => setProjectToClose(null)}>Cancel</Button><Button variant="contained" onClick={() => projectToClose && projectCloseMutation.mutate(projectToClose.id)} disabled={projectCloseMutation.isPending}>{projectCloseMutation.isPending ? 'Closing...' : 'Close project'}</Button></DialogActions>
    </Dialog>
    <Dialog open={newQuotationDialogOpen} onClose={() => setNewQuotationDialogOpen(false)} maxWidth="sm" fullWidth>
      <DialogTitle>Create quotation</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Alert severity="info">Create one quotation per project, then use new revisions to record changes without altering finalized versions.</Alert>
          {(projects.isLoading || quotations.isLoading) && <Box className="records-loading"><CircularProgress size={24} /></Box>}
          {!projects.isLoading && !quotations.isLoading && availableQuotationProjects.length > 0 && <FormControl fullWidth required>
            <InputLabel id="new-quotation-project-label">Project</InputLabel>
            <Select labelId="new-quotation-project-label" value={newQuotationProjectId} label="Project" onChange={(event) => setNewQuotationProjectId(event.target.value)}>
              {availableQuotationProjects.map((project) => <MenuItem key={project.id} value={project.id}>{project.project_code} · {project.name} · {project.client.name}</MenuItem>)}
            </Select>
          </FormControl>}
          {!projects.isLoading && !quotations.isLoading && availableQuotationProjects.length === 0 && <Alert severity="warning">There are no projects without a quotation. Open an existing project to add a new revision.</Alert>}
          {projects.isError && <Alert severity="error">{projects.error.message}</Alert>}
          {quotations.isError && <Alert severity="error">{quotations.error.message}</Alert>}
          {createQuotationMutation.isError && <Alert severity="error">{createQuotationMutation.error.message}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={() => setNewQuotationDialogOpen(false)}>Cancel</Button><Button variant="contained" onClick={() => createQuotationMutation.mutate(newQuotationProjectId)} disabled={!newQuotationProjectId || createQuotationMutation.isPending || projects.isLoading || quotations.isLoading}>{createQuotationMutation.isPending ? 'Creating...' : 'Create quotation'}</Button></DialogActions>
    </Dialog>
    <Dialog open={Boolean(selectedProject)} onClose={() => setSelectedProject(null)} fullWidth maxWidth="md">
      <DialogTitle>Project details</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
            <Box><Typography variant="h4">{selectedProject?.name}</Typography><Typography className="muted">{selectedProject?.project_code} · {selectedProject?.project_type.replace(/_/g, ' ')} · {selectedProject?.status.replace(/_/g, ' ')}</Typography></Box>
            <Stack direction="row" spacing={1}>{selectedProject?.status !== 'ARCHIVED' && <Button size="small" variant="outlined" onClick={editSelectedProject}>Edit project</Button>}{selectedProject && !isProjectClosed(selectedProject.status) && <Button size="small" variant="outlined" onClick={() => requestCloseProject(selectedProject)}>Close project</Button>}{selectedProject && canArchiveProject(selectedProject.status) && <Button size="small" color="error" onClick={() => setArchiveTarget({ kind: 'project', id: selectedProject.id, label: selectedProject.name })}>Archive</Button>}</Stack>
          </Stack>
          <Paper className="detail-card" variant="outlined"><Typography variant="h6">Client and schedule</Typography><Typography>{selectedProject?.client.name} · {selectedProject?.client.company_name || selectedProject?.client.client_code}</Typography>{selectedProject?.client.is_archived && <Chip label="Archived client" size="small" className="record-status status-archived" />}<Typography>Start: {selectedProject?.start_date || 'Not provided'} · Expected completion: {selectedProject?.expected_completion_date || 'Not provided'}</Typography></Paper>
          <Paper className="detail-card" variant="outlined"><Typography variant="h6">Location and scope</Typography><Typography>{selectedProject?.site_address || 'Address not provided'}</Typography><Typography>{[selectedProject?.city, selectedProject?.state, selectedProject?.pin_code].filter(Boolean).join(', ') || 'Location not provided'}</Typography><Typography>Site contact: {selectedProject?.site_contact_name || 'Not provided'}{selectedProject?.site_contact_phone ? ` · ${selectedProject.site_contact_phone}` : ''}</Typography><Typography>Scope: {selectedProject?.scope_of_work?.join(', ') || 'Not provided'}</Typography></Paper>
          <Paper className="detail-card" variant="outlined"><Typography variant="h6">Description and commercial details</Typography><Typography>{selectedProject?.description || 'Description not provided'}</Typography><Grid2 container spacing={1}><Grid2 size={{ xs: 12, sm: 6 }}><Typography>Estimated cost: {selectedProject?.estimated_cost == null ? 'Not recorded' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(selectedProject.estimated_cost)}</Typography></Grid2><Grid2 size={{ xs: 12, sm: 6 }}><Typography>Quoted amount: {selectedProject?.quoted_amount == null ? 'Not recorded' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(selectedProject.quoted_amount)}</Typography></Grid2><Grid2 size={{ xs: 12, sm: 6 }}><Typography>Approved value: {selectedProject?.approved_contract_value == null ? 'Not recorded' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(selectedProject.approved_contract_value)}</Typography></Grid2><Grid2 size={{ xs: 12, sm: 6 }}><Typography>Advance received: {selectedProject?.advance_received == null ? 'Not recorded' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(selectedProject.advance_received)}</Typography></Grid2></Grid2><Typography>Tax / GST: {selectedProject?.tax_rate ? `${selectedProject.tax_rate}%` : 'Not provided'} · Payment terms: {selectedProject?.payment_terms || 'Not provided'}</Typography></Paper>
          <Paper className="detail-card" variant="outlined">
            <Stack direction="row" justifyContent="space-between" alignItems="center"><Box><Typography variant="h6">Quotation history</Typography><Typography className="muted">Finalized revisions remain unchanged; create a new revision for updates.</Typography></Box><Stack direction="row" spacing={1}>{quotation.data && quotation.data.status !== 'ARCHIVED' && selectedProject?.status !== 'ARCHIVED' && <Button size="small" variant="outlined" onClick={() => setRevisionDialogOpen(true)}>New revision</Button>}{quotation.data && quotation.data.status !== 'ARCHIVED' && selectedProject?.status !== 'ARCHIVED' && <Button size="small" variant="outlined" onClick={() => fileInputRef.current?.click()} disabled={uploadImportMutation.isPending}>{uploadImportMutation.isPending ? 'Uploading...' : 'Upload workbook'}</Button>}{!quotation.data && !quotation.isLoading && selectedProject?.status !== 'ARCHIVED' && <Button size="small" variant="contained" onClick={() => selectedProject && createQuotationMutation.mutate(selectedProject.id)} disabled={createQuotationMutation.isPending}>Create quotation</Button>}</Stack><input ref={fileInputRef} type="file" accept=".xlsx" hidden onChange={handleQuotationFileSelected} /></Stack>
            {selectedProject?.status === 'ARCHIVED' && <Alert severity="info">This project is archived. Quotation records are available for reference only.</Alert>}
            {quotation.data?.status === 'ARCHIVED' && <Alert severity="info">This quotation is archived. Its revisions and import history are available for reference only.</Alert>}
            {quotation.isLoading && <Box className="records-loading"><CircularProgress size={22} /></Box>}
            {quotation.isError && <Alert severity="error">{quotation.error.message}</Alert>}
            {createQuotationMutation.isError && <Alert severity="error">{createQuotationMutation.error.message}</Alert>}
            {uploadImportMutation.isError && <Alert severity="error">{uploadImportMutation.error.message}</Alert>}
            {quotation.data && <Typography variant="body2" className="muted">{quotation.data.quotation_number} · {quotation.data.status} · Current revision {quotation.data.current_revision_number || 'None'}</Typography>}
            {quotation.data?.revisions.length === 0 && <Typography className="muted">No revisions yet. Create a revision manually or upload a workbook.</Typography>}
            {quotation.data?.revisions.map((revision) => <Box className="activity-row" key={revision.id}><Box><Typography>{revision.label}</Typography><Typography variant="caption" className="muted">{revision.source_filename || revision.reason || 'Manual revision'} · {new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(revision.grand_total)}</Typography></Box><Chip label={revision.status} size="small" className={`record-status status-${revision.status.toLowerCase()}`} />{revision.status !== 'FINALIZED' && quotation.data?.status !== 'ARCHIVED' && selectedProject?.status !== 'ARCHIVED' && <Button size="small" onClick={() => finalizeRevisionMutation.mutate(revision.id)} disabled={finalizeRevisionMutation.isPending}>Finalize</Button>}</Box>)}
          </Paper>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={() => setSelectedProject(null)}>Close</Button></DialogActions>
    </Dialog>
    <Box component="aside" className="sidebar"><Box className="brand-lockup"><Box className="brand-mark" aria-hidden="true">UF</Box><Box><Typography className="brand">UNIQUE<span> FABRICATORS</span></Typography><Typography className="brand-caption">BUILDQUOTE · OPERATIONS</Typography></Box></Box><Stack spacing={1} className="nav-list">{['Dashboard', 'Projects', 'Clients', 'Quotations', 'Rate master', 'Materials', 'Documents', 'Reports'].map((item) => <Button key={item} onClick={() => setActiveView(item)} className={activeView === item ? 'nav-item active' : 'nav-item'}>{item}</Button>)}</Stack><Box className="sidebar-footer"><Typography variant="caption">Operations workspace</Typography><Typography variant="body2">Projects, clients &amp; quotations</Typography><Button className="nav-item sign-out-button" onClick={handleSignOut}>Sign out</Button></Box></Box>
    <Box component="main" className="main-content">
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start" className="page-header">
        <Box>
          <Typography className="eyebrow">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</Typography>
          <Typography variant="h1">{activeView === 'Dashboard' ? 'Executive overview' : activeView}</Typography>
          <Typography className="muted">{activeView === 'Dashboard' ? 'A live view of project delivery, commercial value and quotation activity.' : pageDescriptions[activeView] ?? `Manage the ${activeView.toLowerCase()} workspace.`}</Typography>
        </Box>
        {activeView === 'Dashboard' && <Button variant="contained" color="secondary" onClick={() => openProjectDialog()}>New project</Button>}
      </Stack>
      {activeView === 'Projects' && <ProjectsScreen projects={projects.data ?? []} isLoading={projects.isLoading} error={projects.error?.message} onCreate={() => openProjectDialog()} onCreateClient={() => openClientDialog()} onView={setSelectedProject} onEdit={openProjectDialog} onClose={requestCloseProject} onArchive={(project) => requestArchive({ kind: 'project', id: project.id, label: project.name })} />}
      {activeView === 'Clients' && <ClientsScreen clients={clientDirectory.data ?? []} projects={projects.data ?? []} isLoading={clientDirectory.isLoading} projectsLoading={projects.isLoading} error={clientDirectory.error?.message} projectsError={projects.error?.message} onCreate={() => openClientDialog()} onView={(client) => setSelectedClientId(client.id)} onEdit={openClientDialog} onArchive={(client) => requestArchive({ kind: 'client', id: client.id, label: client.name })} />}
      {activeView === 'Quotations' && <QuotationsScreen quotations={quotations.data ?? []} isLoading={quotations.isLoading} error={quotations.error?.message} onCreate={openNewQuotationDialog} onOpen={(item: QuotationListItem) => {
        const project = projects.data?.find((candidate) => candidate.id === item.project.id)
        if (project) setSelectedProject(project)
        else setNotice({ message: `Project details for ${item.quotation_number} are unavailable.`, severity: 'error' })
      }} onArchive={(item) => requestArchive({ kind: 'quotation', id: item.id, label: item.quotation_number })} />}
      {activeView !== 'Dashboard' && activeView !== 'Projects' && activeView !== 'Clients' && activeView !== 'Quotations' && <Paper className="activity-panel"><Typography variant="h2">{activeView}</Typography><Typography className="muted">This workspace is reserved for the next module.</Typography></Paper>}
      {activeView === 'Dashboard' && <ExecutiveDashboard
        data={summary.data}
        isLoading={summary.isLoading}
        error={summary.error?.message}
        onRefresh={() => { void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }) }}
        onNavigate={setActiveView}
      />}
      <Dialog open={projectDialogOpen} onClose={() => setProjectDialogOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>{editingProjectId ? 'Edit project' : 'Create project'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="h6">Project information</Typography>
            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Project name" value={projectName} onChange={(event) => setProjectName(event.target.value)} required autoFocus /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Project code" value="Generated on save" disabled /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><FormControl fullWidth required><InputLabel>Project type</InputLabel><Select value={projectType} label="Project type" onChange={(event) => setProjectType(event.target.value)}>{projectTypeOptions.map((type) => <MenuItem key={type} value={type}>{type.replace(/_/g, ' ')}</MenuItem>)}</Select></FormControl></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><FormControl fullWidth><InputLabel>Status</InputLabel><Select value={projectStatus} label="Status" onChange={(event) => setProjectStatus(event.target.value)}>{['DRAFT', 'ENQUIRY', 'QUOTATION', 'APPROVED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED'].map((status) => <MenuItem key={status} value={status}>{status.replace(/_/g, ' ')}</MenuItem>)}</Select></FormControl></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Start date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} InputLabelProps={{ shrink: true }} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Expected completion" type="date" value={expectedCompletionDate} onChange={(event) => setExpectedCompletionDate(event.target.value)} InputLabelProps={{ shrink: true }} error={Boolean(dateOrderError(startDate, expectedCompletionDate))} helperText={dateOrderError(startDate, expectedCompletionDate)} /></Grid2>
            </Grid2>
            <Typography variant="h6">Client</Typography>
            <FormControl fullWidth required><InputLabel>Client</InputLabel><Select value={clientId} label="Client" onChange={(event) => setClientId(event.target.value)}>{clients.isLoading && <MenuItem disabled>Loading clients...</MenuItem>}{clients.data?.map((client) => <MenuItem key={client.id} value={client.id}>{client.name}{client.company_name ? ` | ${client.company_name}` : ''}</MenuItem>)}</Select></FormControl>
            {clients.error && <Alert severity="error">{clients.error.message}</Alert>}
            {clients.data?.find((client) => client.id === clientId) && <Typography className="muted">Contact: {clients.data.find((client) => client.id === clientId)?.primary_contact_name || 'Not provided'} · Phone: {clients.data.find((client) => client.id === clientId)?.phone || 'Not provided'} · Email: {clients.data.find((client) => client.id === clientId)?.email || 'Not provided'}</Typography>}
            {clients.data?.length === 0 && <Alert severity="info">Create a client first before creating a project. <Button size="small" onClick={() => openClientDialog()}>Create client</Button></Alert>}
            <Typography variant="h6">Project location</Typography>
            <TextField label="Address" value={siteAddress} onChange={(event) => setSiteAddress(event.target.value)} multiline minRows={2} />
            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="City" value={projectCity} onChange={(event) => setProjectCity(event.target.value)} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="State" value={projectState} onChange={(event) => setProjectState(event.target.value)} error={Boolean(stateError(projectState))} helperText={stateError(projectState)} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="PIN code" value={projectPinCode} onChange={(event) => setProjectPinCode(event.target.value)} error={Boolean(pinCodeError(projectPinCode))} helperText={pinCodeError(projectPinCode)} /></Grid2>
            </Grid2>
            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Site contact person" value={siteContactName} onChange={(event) => setSiteContactName(event.target.value)} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Site contact phone" value={siteContactPhone} onChange={(event) => setSiteContactPhone(event.target.value)} error={Boolean(mobileError(siteContactPhone))} helperText={mobileError(siteContactPhone)} /></Grid2>
            </Grid2>
            <Typography variant="h6">Scope of work</Typography>
            <Grid2 container spacing={1}>{['Civil', 'Structural', 'Electrical', 'Plumbing', 'Painting', 'Flooring', 'Other'].map((scope) => <Grid2 size={{ xs: 6, sm: 3 }} key={scope}><FormControlLabel control={<Checkbox checked={scopeOfWork.includes(scope)} onChange={() => setScopeOfWork((current) => current.includes(scope) ? current.filter((item) => item !== scope) : [...current, scope])} />} label={scope} /></Grid2>)}</Grid2>
            <Typography variant="h6">Description</Typography><TextField label="Project description" value={description} onChange={(event) => setDescription(event.target.value)} multiline minRows={4} />
            <Typography variant="h6">Financial information</Typography>
            <Grid2 container spacing={2}>{[['Estimated cost', estimatedCost, setEstimatedCost], ['Quoted amount', quotedAmount, setQuotedAmount], ['Approved contract value', approvedContractValue, setApprovedContractValue], ['Advance received', advanceReceived, setAdvanceReceived], ['Tax / GST %', taxRate, setTaxRate]].map(([label, value, setter]) => <Grid2 size={{ xs: 12, sm: 6 }} key={label as string}><TextField fullWidth label={label as string} type="number" value={value as string} onChange={(event) => (setter as (value: string) => void)(event.target.value)} inputProps={{ min: 0, step: '0.01' }} /></Grid2>)}<Grid2 size={{ xs: 12 }}><TextField fullWidth label="Payment terms" value={paymentTerms} onChange={(event) => setPaymentTerms(event.target.value)} /></Grid2></Grid2>
            {projectMutation.isError && <Alert severity="error">{projectMutation.error.message}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setProjectDialogOpen(false)}>Cancel</Button><Button variant="contained" onClick={submitProject} disabled={!projectName.trim() || !clientId || projectMutation.isPending || Boolean(stateError(projectState) || pinCodeError(projectPinCode) || mobileError(siteContactPhone) || dateOrderError(startDate, expectedCompletionDate))}>{projectMutation.isPending ? 'Saving...' : editingProjectId ? 'Save changes' : 'Create project'}</Button></DialogActions>
      </Dialog>
      <Dialog open={clientDialogOpen} onClose={() => setClientDialogOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>{editingClientId ? 'Edit client' : 'Create client'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="h6">Identity and contact</Typography>
            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Client name" value={clientName} onChange={(event) => setClientName(event.target.value)} required autoFocus /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Company / institution name" value={companyName} onChange={(event) => setCompanyName(event.target.value)} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><FormControl fullWidth><InputLabel>Client type</InputLabel><Select value={clientType} label="Client type" onChange={(event) => setClientType(event.target.value)}>{['INDIVIDUAL', 'COMPANY', 'INSTITUTION', 'COLLEGE', 'SCHOOL', 'OTHER'].map((type) => <MenuItem key={type} value={type}>{type.replace(/_/g, ' ')}</MenuItem>)}</Select></FormControl></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Primary contact name" value={contactName} onChange={(event) => setContactName(event.target.value)} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Phone number" value={phone} onChange={(event) => setPhone(event.target.value)} error={Boolean(mobileError(phone))} helperText={mobileError(phone)} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Alternate phone" value={alternatePhone} onChange={(event) => setAlternatePhone(event.target.value)} error={Boolean(mobileError(alternatePhone))} helperText={mobileError(alternatePhone)} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} error={Boolean(emailError(email))} helperText={emailError(email)} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="Alternate email" type="email" value={alternateEmail} onChange={(event) => setAlternateEmail(event.target.value)} error={Boolean(emailError(alternateEmail))} helperText={emailError(alternateEmail)} /></Grid2>
              <Grid2 size={{ xs: 12 }}><TextField fullWidth label="Website" value={website} onChange={(event) => setWebsite(event.target.value)} /></Grid2>
            </Grid2>
            <Typography variant="h6">Registered address</Typography>
            <TextField fullWidth label="Address" value={address} onChange={(event) => setAddress(event.target.value)} multiline minRows={2} />
            <Grid2 container spacing={2}><Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="City" value={city} onChange={(event) => setCity(event.target.value)} /></Grid2><Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="State" value={state} onChange={(event) => setState(event.target.value)} error={Boolean(stateError(state))} helperText={stateError(state)} /></Grid2><Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="PIN code" value={pinCode} onChange={(event) => setPinCode(event.target.value)} error={Boolean(pinCodeError(pinCode))} helperText={pinCodeError(pinCode)} /></Grid2></Grid2>
            <Typography variant="h6">Billing address</Typography>
            <TextField fullWidth label="Billing address" value={billingAddress} onChange={(event) => setBillingAddress(event.target.value)} multiline minRows={2} />
            <Grid2 container spacing={2}><Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="Billing city" value={billingCity} onChange={(event) => setBillingCity(event.target.value)} /></Grid2><Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="Billing state" value={billingState} onChange={(event) => setBillingState(event.target.value)} error={Boolean(stateError(billingState))} helperText={stateError(billingState)} /></Grid2><Grid2 size={{ xs: 12, sm: 4 }}><TextField fullWidth label="Billing PIN code" value={billingPinCode} onChange={(event) => setBillingPinCode(event.target.value)} error={Boolean(pinCodeError(billingPinCode))} helperText={pinCodeError(billingPinCode)} /></Grid2></Grid2>
            <Typography variant="h6">Tax and business identity</Typography>
            <FormControlLabel control={<Checkbox checked={gstRegistered} onChange={(event) => setGstRegistered(event.target.checked)} />} label="GST registered" />
            <Grid2 container spacing={2}>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="GSTIN" value={gstNumber} onChange={(event) => setGstNumber(event.target.value.toUpperCase())} inputProps={{ maxLength: 15 }} error={Boolean(gstinError(gstNumber))} helperText={gstinError(gstNumber) || '15-character GST identification number'} /></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><FormControl fullWidth><InputLabel>GST type</InputLabel><Select value={gstType} label="GST type" onChange={(event) => setGstType(event.target.value)} disabled={!gstRegistered}>{['REGULAR', 'COMPOSITION', 'CASUAL', 'SEZ', 'UNREGISTERED'].map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}</Select></FormControl></Grid2>
              <Grid2 size={{ xs: 12, sm: 6 }}><TextField fullWidth label="PAN number" value={panNumber} onChange={(event) => setPanNumber(event.target.value.toUpperCase())} error={Boolean(panError(panNumber))} helperText={panError(panNumber)} inputProps={{ maxLength: 10 }} /></Grid2>
            </Grid2>
            <TextField fullWidth label="Notes" value={notes} onChange={(event) => setNotes(event.target.value)} multiline minRows={3} />
            {clientMutation.isError && <Alert severity="error">{clientMutation.error.message}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setClientDialogOpen(false)}>Cancel</Button><Button variant="contained" onClick={submitClient} disabled={!clientName.trim() || clientMutation.isPending || Boolean(mobileError(phone) || mobileError(alternatePhone) || emailError(email) || emailError(alternateEmail) || stateError(state) || pinCodeError(pinCode) || stateError(billingState) || pinCodeError(billingPinCode) || gstinError(gstNumber) || panError(panNumber))}>{clientMutation.isPending ? 'Saving...' : editingClientId ? 'Save changes' : 'Create client'}</Button></DialogActions>
      </Dialog>
      <Dialog open={Boolean(selectedClient)} onClose={() => setSelectedClientId(null)} fullWidth maxWidth="md">
        <DialogTitle>Client details</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="flex-start"><Box><Typography variant="h4">{selectedClient?.name}</Typography><Typography className="muted">{selectedClient?.client_code} · {selectedClient?.client_type.replace(/_/g, ' ')}</Typography></Box><Stack direction="row" spacing={1} alignItems="center"><Chip label={selectedClient?.is_archived ? 'Archived' : 'Active'} size="small" className={selectedClient?.is_archived ? 'record-status status-archived' : 'record-status status-active'} />{!selectedClient?.is_archived && <Button size="small" variant="outlined" onClick={() => selectedClient && openClientDialog(selectedClient)}>Edit client</Button>}{!selectedClient?.is_archived && <Button size="small" color="error" disabled={projects.isLoading || projects.isError || selectedClientOpenProjectCount > 0} title={selectedClientOpenProjectCount > 0 ? 'Complete or archive all projects before archiving this client' : undefined} onClick={() => selectedClient && setArchiveTarget({ kind: 'client', id: selectedClient.id, label: selectedClient.name })}>Archive</Button>}</Stack></Stack>
            {!selectedClient?.is_archived && <Alert severity={selectedClientOpenProjectCount > 0 ? 'warning' : 'info'}>{projects.isLoading ? 'Checking project status...' : selectedClientOpenProjectCount > 0 ? `${selectedClientOpenProjectCount} project(s) must be completed, rejected or archived before this client can be archived.` : 'All associated projects are closed. This client can be archived while retaining its project and quotation history.'}</Alert>}
            <Paper className="detail-card" variant="outlined"><Typography variant="h6">Contact information</Typography><Typography>Primary contact: {selectedClient?.primary_contact_name || 'Not provided'}</Typography><Typography>Mobile: {selectedClient?.phone || 'Not provided'} · Email: {selectedClient?.email || 'Not provided'}</Typography><Typography>Alternate: {selectedClient?.alternate_phone || selectedClient?.alternate_email || 'Not provided'}</Typography></Paper>
            <Paper className="detail-card" variant="outlined"><Typography variant="h6">Registered and billing address</Typography><Typography>{selectedClient?.address || 'Address not provided'}</Typography><Typography>{[selectedClient?.city, selectedClient?.state, selectedClient?.pin_code].filter(Boolean).join(', ') || 'Location not provided'}</Typography><Typography>Billing: {selectedClient?.billing_address || 'Same as registered address / not provided'}</Typography><Typography>{[selectedClient?.billing_city, selectedClient?.billing_state, selectedClient?.billing_pin_code].filter(Boolean).join(', ')}</Typography></Paper>
            <Paper className="detail-card" variant="outlined"><Typography variant="h6">Tax and business identity</Typography><Typography>GST: {selectedClient?.gst_registered && selectedClient?.gst_number ? `${selectedClient.gst_number} (${selectedClient.gst_type || 'registered'})` : 'Not registered'}</Typography><Typography>PAN: {selectedClient?.pan_number || 'Not provided'}</Typography><Typography>Website: {selectedClient?.website || 'Not provided'}</Typography></Paper>
            <Paper className="detail-card" variant="outlined"><Stack direction="row" justifyContent="space-between"><Typography variant="h6">Contacts</Typography><Button size="small" onClick={() => setContactDialogOpen(true)} disabled={selectedClient?.is_archived}>Add contact</Button></Stack>{clientContacts.data?.map((contact) => <Box className="activity-row" key={contact.id}><Box><Typography>{contact.name}</Typography><Typography variant="caption">{contact.role || contact.contact_type}</Typography></Box><Typography variant="caption">{contact.phone || '-'}</Typography><Chip label={contact.is_primary ? 'Primary' : contact.contact_type} size="small" /></Box>)}{clientContacts.data?.length === 0 && <Typography className="muted">No additional contacts.</Typography>}</Paper>
            <Paper className="detail-card" variant="outlined"><Typography variant="h6">Projects</Typography>{clientProjects.data?.map((project) => <Box className="activity-row" key={project.id}><Box><Typography>{project.project_code} · {project.name}</Typography><Typography variant="caption">{project.status.replace(/_/g, ' ')}</Typography></Box><Chip label={project.status} size="small" className={`record-status status-${project.status.toLowerCase().replace(/_/g, '-')}`} /></Box>)}{clientProjects.data?.length === 0 && <Typography className="muted">No projects associated with this client.</Typography>}</Paper>
            <Paper className="detail-card" variant="outlined"><Typography variant="h6">Client notes</Typography><Typography>{selectedClient?.notes || 'No notes recorded.'}</Typography></Paper>
          </Stack>
        </DialogContent>
        <DialogActions><Button onClick={() => setSelectedClientId(null)}>Close</Button></DialogActions>
      </Dialog>
      <Dialog open={contactDialogOpen} onClose={() => setContactDialogOpen(false)} fullWidth maxWidth="sm"><DialogTitle>Add contact</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><TextField label="Name" value={newContactName} onChange={(event) => setNewContactName(event.target.value)} required autoFocus /><TextField label="Role" value={newContactRole} onChange={(event) => setNewContactRole(event.target.value)} /><TextField label="Phone" value={newContactPhone} onChange={(event) => setNewContactPhone(event.target.value)} error={Boolean(mobileError(newContactPhone))} helperText={mobileError(newContactPhone)} /><FormControl fullWidth><InputLabel>Contact type</InputLabel><Select value={newContactType} label="Contact type" onChange={(event) => setNewContactType(event.target.value)}>{['ADMIN', 'ENGINEER', 'SITE', 'ACCOUNTS', 'OTHER'].map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}</Select></FormControl><FormControlLabel control={<Checkbox checked={newContactPrimary} onChange={(event) => setNewContactPrimary(event.target.checked)} />} label="Primary contact" /></Stack></DialogContent><DialogActions><Button onClick={() => setContactDialogOpen(false)}>Cancel</Button><Button variant="contained" onClick={submitContact} disabled={!newContactName.trim() || contactMutation.isPending}>Save contact</Button></DialogActions></Dialog>
      <Dialog open={revisionDialogOpen} onClose={() => setRevisionDialogOpen(false)} fullWidth maxWidth="sm"><DialogTitle>New quotation revision</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><TextField label="Reason" value={revisionReason} onChange={(event) => setRevisionReason(event.target.value)} /><TextField label="Notes" value={revisionNotes} onChange={(event) => setRevisionNotes(event.target.value)} multiline minRows={2} /><TextField label="Subtotal" type="number" value={revisionSubtotal} onChange={(event) => setRevisionSubtotal(event.target.value)} inputProps={{ min: 0, step: '0.01' }} /><TextField label="Discount" type="number" value={revisionDiscount} onChange={(event) => setRevisionDiscount(event.target.value)} inputProps={{ min: 0, step: '0.01' }} /><TextField label="Tax" type="number" value={revisionTax} onChange={(event) => setRevisionTax(event.target.value)} inputProps={{ min: 0, step: '0.01' }} /><TextField label="Grand total" type="number" value={revisionGrandTotal} onChange={(event) => setRevisionGrandTotal(event.target.value)} inputProps={{ min: 0, step: '0.01' }} />{createRevisionMutation.isError && <Alert severity="error">{createRevisionMutation.error.message}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => setRevisionDialogOpen(false)}>Cancel</Button><Button variant="contained" onClick={() => createRevisionMutation.mutate()} disabled={!revisionGrandTotal.trim() || createRevisionMutation.isPending}>{createRevisionMutation.isPending ? 'Creating...' : 'Create revision'}</Button></DialogActions></Dialog>
      <Dialog open={Boolean(importPreview)} onClose={() => setImportPreview(null)} fullWidth maxWidth="md"><DialogTitle>Review quotation import</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><Typography variant="body2" className="muted">{importPreview?.original_filename}</Typography>{importPreview?.workbook_metadata.work_name && <Typography><strong>Workbook work:</strong> {importPreview.workbook_metadata.work_name}</Typography>}{importPreview?.workbook_metadata.client_name && <Typography><strong>Workbook client:</strong> {importPreview.workbook_metadata.client_name}</Typography>}{importPreview?.workbook_metadata.contractor_name && <Typography><strong>Contractor:</strong> {importPreview.workbook_metadata.contractor_name}</Typography>}{importPreview?.workbook_metadata.quotation_date && <Typography><strong>Quotation date:</strong> {importPreview.workbook_metadata.quotation_date}</Typography>}<Typography><strong>Importing against:</strong> {selectedProject?.name} | Client: {selectedProject?.client.name}</Typography><Typography variant="body2">Subtotal: {importPreview?.subtotal} | Items: {importPreview?.parsed_items.length} | Sections: {new Set(importPreview?.parsed_items.map((item) => item.section_name).filter(Boolean)).size}</Typography>{importPreview?.detected_sheets.some((sheet) => !sheet.parsed && ['QUANTITY_TAKEOFF', 'STEEL'].includes(sheet.classification)) && <Alert severity="info">Quantity takeoff and steel schedule tabs are kept in the original workbook; only priced quotation tabs are imported as line items.</Alert>}<Typography variant="h6">Line item preview</Typography>{importPreview?.parsed_items.slice(0, 10).map((item, index) => <Box className="activity-row" key={`${item.source_sheet}-${item.source_row}-${index}`}><Box><Typography>{item.description}</Typography><Typography variant="caption" className="muted">{item.quantity ?? '-'} {item.unit || ''} × {item.rate ?? '-'}</Typography></Box><Typography variant="body2">{item.amount ?? '-'}</Typography></Box>)}{importPreview && importPreview.parsed_items.length > 10 && <Typography variant="caption" className="muted">Showing first 10 of {importPreview.parsed_items.length} imported items.</Typography>}<Typography variant="h6">Detected sheets</Typography>{importPreview?.detected_sheets.map((sheet) => <Box className="activity-row" key={sheet.name}><Box><Typography>{sheet.name}</Typography><Typography variant="caption" className="muted">{sheet.classification}</Typography></Box><Typography variant="caption">{sheet.item_count} items</Typography><Chip label={sheet.parsed ? 'Imported' : ['QUANTITY_TAKEOFF', 'STEEL'].includes(sheet.classification) ? 'Source only' : 'Not imported'} size="small" color={sheet.parsed ? 'success' : 'default'} /></Box>)}{importPreview && importPreview.warnings.length > 0 && <Alert severity="warning">{importPreview.warnings.join(' ')}</Alert>}{confirmImportMutation.isError && <Alert severity="error">{confirmImportMutation.error.message}</Alert>}</Stack></DialogContent><DialogActions><Button onClick={() => cancelImportMutation.mutate()} disabled={cancelImportMutation.isPending}>Cancel import</Button><Button variant="contained" onClick={() => confirmImportMutation.mutate()} disabled={!importPreview?.parsed_items.length || confirmImportMutation.isPending}>{confirmImportMutation.isPending ? 'Confirming...' : 'Confirm import'}</Button></DialogActions></Dialog>
      <Snackbar open={Boolean(notice)} autoHideDuration={5000} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} onClose={() => setNotice(null)}>
        {notice ? <Alert severity={notice.severity} variant="filled" onClose={() => setNotice(null)}>{notice.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  </Box>
}

type LoginScreenProps = {
  onSubmit: (username: string, password: string) => void
  error?: string
  isPending: boolean
}

function LoginScreen({ onSubmit, error, isPending }: LoginScreenProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onSubmit(username.trim(), password)
  }

  return <Box className="login-page">
    <Paper component="form" className="login-card" onSubmit={handleSubmit} elevation={0}>
      <Box className="login-brand">
        <Box className="brand-mark" aria-hidden="true">UF</Box>
        <Box>
          <Typography className="login-wordmark">UNIQUE<span> FABRICATORS</span></Typography>
          <Typography className="login-caption">BUILDQUOTE · OPERATIONS</Typography>
        </Box>
      </Box>
      <Typography className="login-title" variant="h1">Welcome back</Typography>
      <Typography className="login-description">Sign in to access your BuildQuote workspace.</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      <TextField fullWidth label="Username" value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required autoFocus />
      <TextField fullWidth label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
      <Button fullWidth type="submit" variant="contained" size="large" disabled={!username.trim() || !password || isPending}>
        {isPending ? 'Signing in...' : 'Sign in to BuildQuote'}
      </Button>
      <Typography className="login-footnote">Authorized Unique Fabricators personnel only.</Typography>
    </Paper>
  </Box>
}
