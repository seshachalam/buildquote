import { useState } from 'react'
import { Alert, Box, Button, Chip, CircularProgress, FormControl, InputLabel, MenuItem, Paper, Select, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material'
import type { Client, Project } from '../../api'
import { isProjectClosed } from '../projects/projectStatus'

type ClientsScreenProps = {
  clients: Client[]
  projects: Project[]
  isLoading: boolean
  projectsLoading: boolean
  error?: string
  projectsError?: string
  onCreate: () => void
  onView: (client: Client) => void
  onEdit: (client: Client) => void
  onArchive: (client: Client) => void
}

function ClientStatus({ archived }: { archived: boolean }) {
  return <Chip size="small" label={archived ? 'Archived' : 'Active'} className={archived ? 'record-status status-archived' : 'record-status status-active'} />
}

export default function ClientsScreen({ clients, projects, isLoading, projectsLoading, error, projectsError, onCreate, onView, onEdit, onArchive }: ClientsScreenProps) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ACTIVE')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const activeCount = clients.filter((client) => !client.is_archived).length
  const archivedCount = clients.length - activeCount
  const openProjectCount = (clientId: string) => projects.filter((project) => project.client_id === clientId && !isProjectClosed(project.status)).length
  const clientsWithOpenProjects = clients.filter((client) => !client.is_archived && openProjectCount(client.id) > 0).length
  const filteredClients = clients.filter((client) => {
    const matchesStatus = statusFilter === 'ALL' || (statusFilter === 'ARCHIVED' ? client.is_archived : !client.is_archived)
    const haystack = [client.client_code, client.name, client.company_name, client.primary_contact_name, client.phone, client.email, client.gst_number]
      .filter(Boolean).join(' ').toLocaleLowerCase()
    return matchesStatus && haystack.includes(search.trim().toLocaleLowerCase())
  })
  const visibleClients = filteredClients.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  return <Box className="records-workspace">
    <Stack className="records-summary-strip" direction="row" spacing={1}>
      <Paper className="records-summary-card"><Typography>Active clients</Typography><strong>{activeCount}</strong></Paper>
      <Paper className="records-summary-card"><Typography>With open projects</Typography><strong>{projectsLoading ? '—' : clientsWithOpenProjects}</strong></Paper>
      <Paper className="records-summary-card"><Typography>Archived</Typography><strong>{archivedCount}</strong></Paper>
      <Paper className="records-summary-card"><Typography>Matching records</Typography><strong>{filteredClients.length}</strong></Paper>
    </Stack>
    <Paper className="records-panel">
      <Stack className="records-toolbar" direction="row" alignItems="center" justifyContent="space-between">
        <Box><Typography className="records-title">Client directory</Typography><Typography className="records-description">Maintain customer, tax and billing records in one place.</Typography></Box>
        <Button variant="contained" onClick={onCreate}>Add client</Button>
      </Stack>
      <Alert severity="info">Clients can be archived only after every associated project is completed, rejected or archived. Project and quotation history is retained.</Alert>
      <Stack className="records-filters" direction="row" spacing={1.5}>
        <TextField size="small" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} placeholder="Search name, company, code, GSTIN..." aria-label="Search clients" />
        <FormControl size="small" className="records-status-filter">
          <InputLabel id="client-status-filter-label">Status</InputLabel>
          <Select labelId="client-status-filter-label" value={statusFilter} label="Status" onChange={(event) => { setStatusFilter(event.target.value); setPage(0) }}>
            <MenuItem value="ACTIVE">Active clients</MenuItem><MenuItem value="ARCHIVED">Archived clients</MenuItem><MenuItem value="ALL">All clients</MenuItem>
          </Select>
        </FormControl>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {projectsError && <Alert severity="error">Project status could not be checked. Client archiving is disabled until projects load successfully. {projectsError}</Alert>}
      {isLoading ? <Box className="records-loading"><CircularProgress size={28} /></Box> : filteredClients.length === 0 ? <Box className="records-empty">
        <Typography className="records-empty-title">{search ? 'No matching clients' : 'No clients in this view'}</Typography>
        <Typography className="records-description">{search ? 'Try a different search term or status filter.' : 'Create a client record to link it to projects and quotations.'}</Typography>
        {!search && statusFilter === 'ACTIVE' && <Button variant="outlined" onClick={onCreate}>Add first client</Button>}
      </Box> : <TableContainer className="records-table-container">
        <Table size="medium" aria-label="Client directory">
          <TableHead><TableRow><TableCell>Client</TableCell><TableCell>Primary contact</TableCell><TableCell>Client type</TableCell><TableCell>Tax registration</TableCell><TableCell>Open projects</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
          <TableBody>{visibleClients.map((client) => <TableRow key={client.id} hover>
            <TableCell><Box className="table-primary-cell"><Typography>{client.name}</Typography><Typography>{client.client_code}{client.company_name ? ` · ${client.company_name}` : ''}</Typography></Box></TableCell>
            <TableCell><Box className="table-primary-cell"><Typography>{client.primary_contact_name || '—'}</Typography><Typography>{client.phone || client.email || 'No contact details'}</Typography></Box></TableCell>
            <TableCell>{client.client_type.replace(/_/g, ' ')}</TableCell>
            <TableCell>{client.gst_registered ? <Box className="table-primary-cell"><Typography>Registered</Typography><Typography>{client.gst_number || 'GSTIN not entered'}</Typography></Box> : 'Not registered'}</TableCell>
            <TableCell>{projectsLoading ? 'Loading...' : openProjectCount(client.id) || 'None'}</TableCell>
            <TableCell><ClientStatus archived={client.is_archived} /></TableCell>
            <TableCell align="right"><Stack className="record-actions" direction="row" justifyContent="flex-end" spacing={0.5}>
              <Button size="small" onClick={() => onView(client)}>View</Button>{!client.is_archived && <Button size="small" onClick={() => onEdit(client)}>Edit</Button>}
              {!client.is_archived && <Button size="small" color="error" onClick={() => onArchive(client)} disabled={projectsLoading || Boolean(projectsError) || openProjectCount(client.id) > 0} title={openProjectCount(client.id) > 0 ? 'Complete or archive all projects before archiving this client' : undefined}>Archive</Button>}
            </Stack></TableCell>
          </TableRow>)}</TableBody>
        </Table>
        <TablePagination component="div" count={filteredClients.length} page={page} onPageChange={(_, nextPage) => setPage(nextPage)} rowsPerPage={rowsPerPage} onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0) }} rowsPerPageOptions={[10, 25, 50]} />
      </TableContainer>}
    </Paper>
  </Box>
}
