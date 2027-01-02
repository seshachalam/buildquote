import { useState } from 'react'
import { Alert, Box, Button, Chip, CircularProgress, FormControl, InputLabel, MenuItem, Paper, Select, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material'
import type { Project } from '../../api'
import { canArchiveProject, isProjectClosed } from './projectStatus'

type ProjectsScreenProps = {
  projects: Project[]
  isLoading: boolean
  error?: string
  onCreate: () => void
  onCreateClient: () => void
  onView: (project: Project) => void
  onEdit: (project: Project) => void
  onClose: (project: Project) => void
  onArchive: (project: Project) => void
}

function formatCurrency(value?: number): string {
  if (value === undefined || value === null) return '—'
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
}

function ProjectStatus({ status }: { status: string }) {
  const label = status.toLowerCase().split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ')
  const className = `record-status status-${status.toLowerCase().replace(/_/g, '-')}`
  return <Chip size="small" label={label} className={className} />
}

export default function ProjectsScreen({ projects, isLoading, error, onCreate, onCreateClient, onView, onEdit, onClose, onArchive }: ProjectsScreenProps) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('OPEN')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const activeProjects = projects.filter((project) => !isProjectClosed(project.status))
  const closedCount = projects.filter((project) => ['COMPLETED', 'REJECTED'].includes(project.status)).length
  const archivedCount = projects.filter((project) => project.status === 'ARCHIVED').length
  const filteredProjects = projects.filter((project) => {
    const matchesStatus = statusFilter === 'ALL'
      || (statusFilter === 'ARCHIVED' ? project.status === 'ARCHIVED' : statusFilter === 'CLOSED'
        ? ['COMPLETED', 'REJECTED'].includes(project.status)
        : !isProjectClosed(project.status))
    const haystack = [project.project_code, project.name, project.client.name, project.client.company_name, project.city, project.status]
      .filter(Boolean).join(' ').toLocaleLowerCase()
    return matchesStatus && haystack.includes(search.trim().toLocaleLowerCase())
  })
  const visibleProjects = filteredProjects.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  return <Box className="records-workspace">
    <Stack className="records-summary-strip" direction="row" spacing={1}>
      <Paper className="records-summary-card"><Typography>Open projects</Typography><strong>{activeProjects.length}</strong></Paper>
      <Paper className="records-summary-card"><Typography>Completed / rejected</Typography><strong>{closedCount}</strong></Paper>
      <Paper className="records-summary-card"><Typography>Archived</Typography><strong>{archivedCount}</strong></Paper>
      <Paper className="records-summary-card"><Typography>Matching records</Typography><strong>{filteredProjects.length}</strong></Paper>
    </Stack>
    <Paper className="records-panel">
      <Stack className="records-toolbar" direction="row" alignItems="center" justifyContent="space-between">
        <Box><Typography className="records-title">Project register</Typography><Typography className="records-description">Track delivery status, client ownership, timelines, approved value and revision cost.</Typography></Box>
        <Stack direction="row" spacing={1}><Button variant="outlined" onClick={onCreateClient}>Add client</Button><Button variant="contained" onClick={onCreate}>Add project</Button></Stack>
      </Stack>
      <Stack className="records-filters" direction="row" spacing={1.5}>
        <TextField size="small" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} placeholder="Search project, code, client..." aria-label="Search projects" />
        <FormControl size="small" className="records-status-filter">
          <InputLabel id="project-status-filter-label">Status</InputLabel>
          <Select labelId="project-status-filter-label" value={statusFilter} label="Status" onChange={(event) => { setStatusFilter(event.target.value); setPage(0) }}>
            <MenuItem value="OPEN">Open projects</MenuItem><MenuItem value="CLOSED">Completed / rejected</MenuItem><MenuItem value="ARCHIVED">Archived projects</MenuItem><MenuItem value="ALL">All projects</MenuItem>
          </Select>
        </FormControl>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {isLoading ? <Box className="records-loading"><CircularProgress size={28} /></Box> : filteredProjects.length === 0 ? <Box className="records-empty">
        <Typography className="records-empty-title">{search ? 'No matching projects' : 'No projects in this view'}</Typography>
        <Typography className="records-description">{search ? 'Try another project, client or status.' : 'Create a project and link it to a client to begin tracking work.'}</Typography>
        {!search && statusFilter === 'OPEN' && <Button variant="outlined" onClick={onCreate}>Add first project</Button>}
      </Box> : <TableContainer className="records-table-container">
        <Table size="medium" aria-label="Project register">
          <TableHead><TableRow><TableCell>Project</TableCell><TableCell>Client</TableCell><TableCell>Type</TableCell><TableCell>Status</TableCell><TableCell>Approved value</TableCell><TableCell>Total revision cost</TableCell><TableCell>Expected completion</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
          <TableBody>{visibleProjects.map((project) => <TableRow key={project.id} hover>
            <TableCell><Box className="table-primary-cell"><Typography>{project.name}</Typography><Typography>{project.project_code}</Typography></Box></TableCell>
            <TableCell><Box className="table-primary-cell"><Typography>{project.client.name}</Typography><Typography>{project.client.company_name || project.client.client_code}</Typography></Box></TableCell>
            <TableCell>{project.project_type.replace(/_/g, ' ')}</TableCell>
            <TableCell><ProjectStatus status={project.status} /></TableCell>
            <TableCell>{formatCurrency(project.approved_contract_value)}</TableCell>
            <TableCell>{formatCurrency(project.total_revision_cost)}</TableCell>
            <TableCell>{project.expected_completion_date || '—'}</TableCell>
            <TableCell align="right"><Stack className="record-actions" direction="row" justifyContent="flex-end" spacing={0.5}>
              <Button size="small" onClick={() => onView(project)}>View</Button>{project.status !== 'ARCHIVED' && <Button size="small" onClick={() => onEdit(project)}>Edit</Button>}
              {!isProjectClosed(project.status) && <Button size="small" onClick={() => onClose(project)}>Close</Button>}
              {canArchiveProject(project.status) && <Button size="small" color="error" onClick={() => onArchive(project)}>Archive</Button>}
            </Stack></TableCell>
          </TableRow>)}</TableBody>
        </Table>
        <TablePagination component="div" count={filteredProjects.length} page={page} onPageChange={(_, nextPage) => setPage(nextPage)} rowsPerPage={rowsPerPage} onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0) }} rowsPerPageOptions={[10, 25, 50]} />
      </TableContainer>}
    </Paper>
  </Box>
}
