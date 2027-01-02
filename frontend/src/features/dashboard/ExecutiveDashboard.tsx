import { Alert, Box, Button, CircularProgress, Grid2, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import type { DashboardOverview, DashboardStatusCount } from '../../api'

type ExecutiveDashboardProps = {
  data?: DashboardOverview
  isLoading: boolean
  error?: string
  onRefresh: () => void
  onNavigate: (view: string) => void
}

function formatCurrency(value: number | null): string {
  if (value === null) return 'Not recorded'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

function formatDate(value: string): string {
  const timestamp = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
  const date = new Date(timestamp)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
}

function formatStatus(status: string): string {
  return status.toLowerCase().split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ')
}

function StatusLabel({ status }: { status: string }) {
  return <span className={`dashboard-status status-${status.toLowerCase().replace(/_/g, '-')}`}>{formatStatus(status)}</span>
}

function StatusDistribution({ title, statuses, total, emptyLabel }: {
  title: string
  statuses: DashboardStatusCount[]
  total: number
  emptyLabel: string
}) {
  return <Box className="distribution-list">
    <Typography className="dashboard-section-kicker">{title}</Typography>
    {statuses.length === 0 && <Typography className="dashboard-empty-copy">{emptyLabel}</Typography>}
    {statuses.map((item) => {
      const percentage = total > 0 ? Math.round((item.count / total) * 100) : 0
      return <Box className="distribution-item" key={item.status}>
        <Box className="distribution-label"><Typography>{formatStatus(item.status)}</Typography><Typography>{item.count}</Typography></Box>
        <LinearProgress className={`distribution-progress status-${item.status.toLowerCase().replace(/_/g, '-')}`} variant="determinate" value={percentage} />
      </Box>
    })}
  </Box>
}

export default function ExecutiveDashboard({ data, isLoading, error, onRefresh, onNavigate }: ExecutiveDashboardProps) {
  const metrics = [
    {
      label: 'Projects in portfolio',
      value: data ? String(data.total_projects) : '—',
      note: data ? `${data.active_projects} open across all stages` : 'Live project portfolio',
      mark: 'PR',
      tone: 'blue',
    },
    {
      label: 'Open quotations',
      value: data ? String(data.open_quotations) : '—',
      note: data ? `${data.finalized_quotations} finalized quotations` : 'Current quotation pipeline',
      mark: 'QT',
      tone: 'teal',
    },
    {
      label: 'Approved contract value',
      value: data ? formatCurrency(data.approved_contract_value) : '—',
      note: data?.approved_contract_value === null ? 'No approved values recorded yet' : 'Across recorded projects',
      mark: '₹',
      tone: 'amber',
    },
    {
      label: 'Total revision cost',
      value: data ? formatCurrency(data.total_revision_cost) : '—',
      note: 'Across finalized revisions',
      mark: '₹',
      tone: 'teal',
    },
    {
      label: 'Active clients',
      value: data ? String(data.total_clients) : '—',
      note: 'Available client accounts',
      mark: 'CL',
      tone: 'violet',
    },
  ]

  return <Box className="executive-dashboard">
    {error && <Alert severity="error" action={<Button color="inherit" size="small" onClick={onRefresh}>Retry</Button>}>{error}</Alert>}
    <Stack className="executive-dashboard-toolbar" direction="row" justifyContent="flex-end">
      <Button onClick={onRefresh} disabled={isLoading}>Refresh dashboard data</Button>
    </Stack>

    <Grid2 container spacing={2} className="executive-metrics">
      {metrics.map((metric) => <Grid2 key={metric.label} size={{ xs: 12, sm: 6, md: 4, xl: 2.4 }}>
        <Paper className={`executive-metric-card metric-${metric.tone}`}>
          <Box className="executive-metric-top">
            <Typography className="executive-metric-label">{metric.label}</Typography>
            <Box className="executive-metric-mark" aria-hidden="true">{metric.mark}</Box>
          </Box>
          <Typography className="executive-metric-value">{metric.value}</Typography>
          <Typography className="executive-metric-note">{metric.note}</Typography>
        </Paper>
      </Grid2>)}
    </Grid2>

    <Grid2 container spacing={2} className="executive-insights">
      <Grid2 size={{ xs: 12, lg: 7 }}>
        <Paper className="executive-panel portfolio-panel">
          <Box className="executive-panel-heading">
            <Box>
              <Typography className="executive-panel-title">Portfolio health</Typography>
              <Typography className="executive-panel-subtitle">Project distribution by current status</Typography>
            </Box>
            <Button onClick={() => onNavigate('Projects')}>View projects</Button>
          </Box>
          {isLoading ? <Box className="dashboard-loading"><CircularProgress size={24} /></Box> : data && <>
            <StatusDistribution title="PROJECTS" statuses={data.project_statuses} total={data.total_projects} emptyLabel="No projects have been added yet." />
            <Box className="portfolio-footer">
              <Box><Typography className="portfolio-footer-value">{data.pending_reviews}</Typography><Typography>Projects awaiting review</Typography></Box>
              <Box><Typography className="portfolio-footer-value">{data.pending_import_reviews}</Typography><Typography>Quotation imports to review</Typography></Box>
              <Box><Typography className="portfolio-footer-value">{data.quotation_stage_projects}</Typography><Typography>In quotation stage</Typography></Box>
            </Box>
          </>}
        </Paper>
      </Grid2>
      <Grid2 size={{ xs: 12, lg: 5 }}>
        <Paper className="executive-panel quotation-panel">
          <Box className="executive-panel-heading">
            <Box>
              <Typography className="executive-panel-title">Quotation pipeline</Typography>
              <Typography className="executive-panel-subtitle">Latest revision value for open quotes</Typography>
            </Box>
            <Button onClick={() => onNavigate('Quotations')}>View all</Button>
          </Box>
          {isLoading ? <Box className="dashboard-loading"><CircularProgress size={24} /></Box> : data && <>
            <Typography className="pipeline-value">{formatCurrency(data.open_quotation_value)}</Typography>
            <Typography className="pipeline-caption">Current open quotation value</Typography>
            <StatusDistribution title="QUOTATIONS" statuses={data.quotation_statuses} total={data.quotation_statuses.reduce((sum, item) => sum + item.count, 0)} emptyLabel="No quotations have been created yet." />
          </>}
        </Paper>
      </Grid2>
    </Grid2>

    <Grid2 container spacing={2} className="executive-records">
      <Grid2 size={{ xs: 12, xl: 6 }}>
        <Paper className="executive-panel record-panel">
          <Box className="executive-panel-heading">
            <Box>
              <Typography className="executive-panel-title">Recent projects</Typography>
              <Typography className="executive-panel-subtitle">Recently updated project records</Typography>
            </Box>
            <Button onClick={() => onNavigate('Projects')}>All projects</Button>
          </Box>
          {isLoading ? <Box className="dashboard-loading"><CircularProgress size={24} /></Box> : data?.recent_projects.length ? <Box className="dashboard-record-list">
            {data.recent_projects.map((project) => <Box className="dashboard-record" key={project.id} onClick={() => onNavigate('Projects')} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onNavigate('Projects') }}>
              <Box className="record-copy"><Typography className="record-title">{project.name}</Typography><Typography className="record-subtitle">{project.project_code} <span>·</span> {project.client_name}</Typography></Box>
              <StatusLabel status={project.status} />
              <Box className="record-value"><Typography>{formatCurrency(project.approved_contract_value)}</Typography><Typography>{formatDate(project.updated_at)}</Typography></Box>
            </Box>)}
          </Box> : <Box className="dashboard-empty"><Typography>No projects yet</Typography><Button onClick={() => onNavigate('Projects')}>Open projects</Button></Box>}
        </Paper>
      </Grid2>
      <Grid2 size={{ xs: 12, xl: 6 }}>
        <Paper className="executive-panel record-panel">
          <Box className="executive-panel-heading">
            <Box>
              <Typography className="executive-panel-title">Recent quotations</Typography>
              <Typography className="executive-panel-subtitle">Latest revisions across your clients</Typography>
            </Box>
            <Button onClick={() => onNavigate('Quotations')}>All quotations</Button>
          </Box>
          {isLoading ? <Box className="dashboard-loading"><CircularProgress size={24} /></Box> : data?.recent_quotations.length ? <Box className="dashboard-record-list">
            {data.recent_quotations.map((quotation) => <Box className="dashboard-record" key={quotation.id} onClick={() => onNavigate('Quotations')} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') onNavigate('Quotations') }}>
              <Box className="record-copy"><Typography className="record-title">{quotation.project_name}</Typography><Typography className="record-subtitle">{quotation.quotation_number} <span>·</span> {quotation.client_name}{quotation.revision_label ? ` · ${quotation.revision_label}` : ''}</Typography></Box>
              <StatusLabel status={quotation.status} />
              <Box className="record-value"><Typography>{formatCurrency(quotation.grand_total)}</Typography><Typography>{formatDate(quotation.updated_at)}</Typography></Box>
            </Box>)}
          </Box> : <Box className="dashboard-empty"><Typography>No quotations yet</Typography><Button onClick={() => onNavigate('Quotations')}>Open quotations</Button></Box>}
        </Paper>
      </Grid2>
    </Grid2>

  </Box>
}
