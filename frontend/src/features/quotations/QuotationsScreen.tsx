import { useState } from 'react'
import { Alert, Box, Button, Chip, CircularProgress, FormControl, InputLabel, MenuItem, Paper, Select, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, Typography } from '@mui/material'
import type { QuotationListItem, QuotationRevision } from '../../api'

type QuotationsScreenProps = {
  quotations: QuotationListItem[]
  isLoading: boolean
  error?: string
  onCreate: () => void
  onOpen: (quotation: QuotationListItem) => void
  onArchive: (quotation: QuotationListItem) => void
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
}

function latestRevision(quotation: QuotationListItem): QuotationRevision | undefined {
  return quotation.revisions.reduce<QuotationRevision | undefined>(
    (latest, revision) => revision.revision_number > (latest?.revision_number ?? 0) ? revision : latest,
    undefined,
  )
}

function QuotationStatus({ status }: { status: string }) {
  const label = status.toLowerCase().split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ')
  return <Chip size="small" label={label} className={`record-status status-${status.toLowerCase().replace(/_/g, '-')}`} />
}

export default function QuotationsScreen({ quotations, isLoading, error, onCreate, onOpen, onArchive }: QuotationsScreenProps) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ACTIVE')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const filteredQuotations = quotations.filter((quotation) => {
    const matchesStatus = statusFilter === 'ALL'
      || (statusFilter === 'ACTIVE' ? !['ARCHIVED', 'CANCELLED'].includes(quotation.status) : quotation.status === statusFilter)
    const haystack = [quotation.quotation_number, quotation.project.name, quotation.project.project_code, quotation.project.client.name, quotation.status]
      .filter(Boolean).join(' ').toLocaleLowerCase()
    return matchesStatus && haystack.includes(search.trim().toLocaleLowerCase())
  })
  const visibleQuotations = filteredQuotations.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
  const openCount = quotations.filter((quotation) => !['FINALIZED', 'CANCELLED', 'ARCHIVED'].includes(quotation.status)).length
  const finalizedCount = quotations.filter((quotation) => quotation.status === 'FINALIZED').length
  const archivedCount = quotations.filter((quotation) => quotation.status === 'ARCHIVED').length
  const openTotals = quotations
    .filter((quotation) => !['FINALIZED', 'CANCELLED', 'ARCHIVED'].includes(quotation.status))
    .map(latestRevision)
    .filter((revision): revision is QuotationRevision => revision !== undefined)
  const pipelineValue = openTotals.reduce((total, revision) => total + revision.grand_total, 0)

  return <Box className="records-workspace">
    <Stack className="records-summary-strip" direction="row" spacing={1}>
      <Paper className="records-summary-card"><Typography>Quotations</Typography><strong>{quotations.length}</strong></Paper>
      <Paper className="records-summary-card"><Typography>Open</Typography><strong>{openCount}</strong></Paper>
      <Paper className="records-summary-card"><Typography>Finalized</Typography><strong>{finalizedCount}</strong></Paper>
      <Paper className="records-summary-card"><Typography>Archived</Typography><strong>{archivedCount}</strong></Paper>
      <Paper className="records-summary-card"><Typography>Open value</Typography><strong>{openTotals.length ? formatCurrency(pipelineValue) : '—'}</strong></Paper>
    </Stack>
    <Paper className="records-panel">
      <Stack className="records-toolbar" direction="row" alignItems="center" justifyContent="space-between">
        <Box><Typography className="records-title">Quotation register</Typography><Typography className="records-description">Review commercial status and revision history across projects.</Typography></Box>
        <Button variant="contained" onClick={onCreate}>Create quotation</Button>
      </Stack>
      <Alert className="quotation-policy-note" severity="info">Finalized revisions are immutable. Archiving a quotation retains its revisions and imported workbook history and makes it read-only.</Alert>
      <Stack className="records-filters" direction="row" spacing={1.5}>
        <TextField size="small" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }} placeholder="Search quote, project, client..." aria-label="Search quotations" />
        <FormControl size="small" className="records-status-filter">
          <InputLabel id="quotation-status-filter-label">Status</InputLabel>
          <Select labelId="quotation-status-filter-label" value={statusFilter} label="Status" onChange={(event) => { setStatusFilter(event.target.value); setPage(0) }}>
            <MenuItem value="ACTIVE">Active quotations</MenuItem><MenuItem value="ARCHIVED">Archived</MenuItem><MenuItem value="ALL">All statuses</MenuItem><MenuItem value="DRAFT">Draft</MenuItem><MenuItem value="PROCESSING">Processing</MenuItem><MenuItem value="FINALIZED">Finalized</MenuItem><MenuItem value="CANCELLED">Cancelled</MenuItem>
          </Select>
        </FormControl>
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {isLoading ? <Box className="records-loading"><CircularProgress size={28} /></Box> : filteredQuotations.length === 0 ? <Box className="records-empty">
        <Typography className="records-empty-title">{search || statusFilter !== 'ACTIVE' ? 'No matching quotations' : 'No active quotations'}</Typography>
        <Typography className="records-description">{search || statusFilter !== 'ACTIVE' ? 'Try a different search term or status.' : 'Create a quotation from an existing project to begin tracking revisions.'}</Typography>
        {!search && statusFilter === 'ACTIVE' && <Button variant="outlined" onClick={onCreate}>Create first quotation</Button>}
      </Box> : <TableContainer className="records-table-container">
        <Table size="medium" aria-label="Quotation register">
          <TableHead><TableRow><TableCell>Quotation / project</TableCell><TableCell>Client</TableCell><TableCell>Latest revision</TableCell><TableCell>Status</TableCell><TableCell align="right">Current total</TableCell><TableCell>Last updated</TableCell><TableCell align="right">Action</TableCell></TableRow></TableHead>
          <TableBody>{visibleQuotations.map((quotation) => {
            const revision = latestRevision(quotation)
            return <TableRow key={quotation.id} hover>
              <TableCell><Box className="table-primary-cell"><Typography>{quotation.quotation_number}</Typography><Typography>{quotation.project.name} · {quotation.project.project_code}</Typography></Box></TableCell>
              <TableCell>{quotation.project.client.name}</TableCell>
              <TableCell>{revision ? `${revision.label} · ${revision.status}` : 'No revisions'}</TableCell>
              <TableCell><QuotationStatus status={quotation.status} /></TableCell>
              <TableCell align="right">{revision ? formatCurrency(revision.grand_total) : '—'}</TableCell>
              <TableCell>{new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${quotation.updated_at}${/(?:Z|[+-]\d{2}:\d{2})$/i.test(quotation.updated_at) ? '' : 'Z'}`))}</TableCell>
              <TableCell align="right"><Stack className="record-actions" direction="row" justifyContent="flex-end" spacing={0.5}><Button size="small" onClick={() => onOpen(quotation)}>View revisions</Button>{quotation.status !== 'ARCHIVED' && <Button size="small" color="error" onClick={() => onArchive(quotation)}>Archive</Button>}</Stack></TableCell>
            </TableRow>
          })}</TableBody>
        </Table>
        <TablePagination component="div" count={filteredQuotations.length} page={page} onPageChange={(_, nextPage) => setPage(nextPage)} rowsPerPage={rowsPerPage} onRowsPerPageChange={(event) => { setRowsPerPage(Number(event.target.value)); setPage(0) }} rowsPerPageOptions={[10, 25, 50]} />
      </TableContainer>}
    </Paper>
  </Box>
}
