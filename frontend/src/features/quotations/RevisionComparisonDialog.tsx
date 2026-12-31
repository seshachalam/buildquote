import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import type { QuotationItemSnapshot, QuotationRevisionChange, QuotationRevisionComparison } from '../../api'

type RevisionComparisonDialogProps = {
  open: boolean
  comparison: QuotationRevisionComparison | null
  isLoading: boolean
  isSaving: boolean
  error?: string
  onClose: () => void
  onResolve: (changeId: string, decision: 'ACCEPT' | 'REJECT') => void
  onManualMatch: (oldItemId: string, newItemId: string) => void
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value)
}

function itemLabel(item: QuotationItemSnapshot | null): string {
  if (!item) return '—'
  return [item.sl_no, item.description].filter(Boolean).join(' · ')
}

function itemDetails(item: QuotationItemSnapshot | null): string {
  if (!item) return 'No corresponding item'
  const quantity = item.quantity == null ? 'quantity not recorded' : `${item.quantity} ${item.unit ?? ''}`.trim()
  const rate = item.rate == null ? 'rate not recorded' : formatCurrency(item.rate)
  const amount = item.amount == null ? 'amount not recorded' : formatCurrency(item.amount)
  return [item.section_name, quantity, `Rate ${rate}`, `Amount ${amount}`].filter(Boolean).join(' · ')
}

function statusLabel(status: string): string {
  return status.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
}

function UnmatchedItem({ change, side }: { change: QuotationRevisionChange; side: 'old' | 'new' }) {
  const item = side === 'old' ? change.old_snapshot : change.new_snapshot
  return <MenuItem value={side === 'old' ? change.old_item_id ?? '' : change.new_item_id ?? ''}>
    {itemLabel(item)}
  </MenuItem>
}

export default function RevisionComparisonDialog({
  open,
  comparison,
  isLoading,
  isSaving,
  error,
  onClose,
  onResolve,
  onManualMatch,
}: RevisionComparisonDialogProps) {
  const [oldItemId, setOldItemId] = useState('')
  const [newItemId, setNewItemId] = useState('')
  useEffect(() => {
    setOldItemId('')
    setNewItemId('')
  }, [comparison?.id, comparison?.changes])

  const changes = comparison?.changes ?? []
  const pendingMatches = changes.filter((change) => change.change_type === 'POSSIBLE_MATCH' && change.resolution === 'PENDING')
  const removedItems = changes.filter((change) => change.change_type === 'REMOVED' && change.old_item_id)
  const addedItems = changes.filter((change) => change.change_type === 'ADDED' && change.new_item_id)
  const counts = changes.reduce<Record<string, number>>((totals, change) => {
    totals[change.change_type] = (totals[change.change_type] ?? 0) + 1
    return totals
  }, {})
  const totalDelta = comparison
    ? comparison.revision.grand_total - (comparison.previous_revision?.grand_total ?? 0)
    : 0

  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="xl">
    <DialogTitle>Quotation revision comparison</DialogTitle>
    <DialogContent>
      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', p: 5 }}><CircularProgress /></Box> : <>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {comparison && <>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} sx={{ mb: 2 }}>
            <Paper variant="outlined" sx={{ flex: 1, p: 2 }}>
              <Typography variant="caption" color="text.secondary">Previous</Typography>
              <Typography fontWeight={700}>{comparison.previous_revision?.label ?? 'No earlier revision'}</Typography>
              <Typography>{comparison.previous_revision ? formatCurrency(comparison.previous_revision.grand_total) : '—'}</Typography>
            </Paper>
            <Paper variant="outlined" sx={{ flex: 1, p: 2 }}>
              <Typography variant="caption" color="text.secondary">Current</Typography>
              <Typography fontWeight={700}>{comparison.revision.label}</Typography>
              <Typography>{formatCurrency(comparison.revision.grand_total)}</Typography>
            </Paper>
            <Paper variant="outlined" sx={{ flex: 1, p: 2 }}>
              <Typography variant="caption" color="text.secondary">Quotation total change</Typography>
              <Typography fontWeight={700}>{formatCurrency(totalDelta)}</Typography>
              <Typography variant="caption" color="text.secondary">
                {counts.ADDED ?? 0} added · {counts.REMOVED ?? 0} removed · {counts.MODIFIED ?? 0} changed · {counts.POSSIBLE_MATCH ?? 0} to review
              </Typography>
            </Paper>
          </Stack>

          {pendingMatches.length > 0 && <Alert severity="warning" sx={{ mb: 2 }}>
            Suggested matches are not treated as confirmed changes until you review them.
          </Alert>}

          {removedItems.length > 0 && addedItems.length > 0 && <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Map unmatched items</Typography>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems={{ md: 'center' }}>
              <FormControl fullWidth size="small">
                <InputLabel id="comparison-old-item-label">Previous item</InputLabel>
                <Select labelId="comparison-old-item-label" value={oldItemId} label="Previous item" onChange={(event) => setOldItemId(event.target.value)}>
                  {removedItems.map((change) => <UnmatchedItem key={change.id} change={change} side="old" />)}
                </Select>
              </FormControl>
              <FormControl fullWidth size="small">
                <InputLabel id="comparison-new-item-label">Current item</InputLabel>
                <Select labelId="comparison-new-item-label" value={newItemId} label="Current item" onChange={(event) => setNewItemId(event.target.value)}>
                  {addedItems.map((change) => <UnmatchedItem key={change.id} change={change} side="new" />)}
                </Select>
              </FormControl>
              <Button
                variant="outlined"
                onClick={() => onManualMatch(oldItemId, newItemId)}
                disabled={!oldItemId || !newItemId || isSaving}
                sx={{ whiteSpace: 'nowrap' }}
              >
                Map as same item
              </Button>
            </Stack>
          </Paper>}

          {changes.length === 0 ? <Alert severity="info">There are no quotation items in these revisions to compare.</Alert> : <TableContainer component={Paper} variant="outlined">
            <Table size="small" aria-label="Quotation revision changes">
              <TableHead><TableRow>
                <TableCell>Change</TableCell>
                <TableCell>Previous revision</TableCell>
                <TableCell>Current revision</TableCell>
                <TableCell>Changed fields</TableCell>
                <TableCell align="right">Amount change</TableCell>
                <TableCell>Match</TableCell>
              </TableRow></TableHead>
              <TableBody>{changes.map((change) => <TableRow key={change.id} hover>
                <TableCell><Chip size="small" label={statusLabel(change.change_type)} color={change.change_type === 'POSSIBLE_MATCH' ? 'warning' : 'default'} /></TableCell>
                <TableCell>
                  <Typography variant="body2">{itemLabel(change.old_snapshot)}</Typography>
                  <Typography variant="caption" color="text.secondary">{itemDetails(change.old_snapshot)}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{itemLabel(change.new_snapshot)}</Typography>
                  <Typography variant="caption" color="text.secondary">{itemDetails(change.new_snapshot)}</Typography>
                </TableCell>
                <TableCell>
                  {change.changed_fields.length
                    ? change.changed_fields.map((field) => <Typography key={field.field} variant="caption" display="block">
                      {statusLabel(field.field)}: {field.old_value ?? '—'} → {field.new_value ?? '—'}
                    </Typography>)
                    : <Typography variant="caption" color="text.secondary">No field changes</Typography>}
                </TableCell>
                <TableCell align="right">
                  {change.change_type === 'POSSIBLE_MATCH' && change.resolution === 'PENDING'
                    ? `Potential ${formatCurrency(change.financial_impact)}`
                    : formatCurrency(change.financial_impact)}
                </TableCell>
                <TableCell>
                  {change.change_type === 'POSSIBLE_MATCH' && change.resolution === 'PENDING'
                    ? <Stack direction="row" spacing={0.5}>
                      <Button size="small" onClick={() => onResolve(change.id, 'ACCEPT')} disabled={isSaving}>Confirm</Button>
                      <Button size="small" color="inherit" onClick={() => onResolve(change.id, 'REJECT')} disabled={isSaving}>Separate</Button>
                    </Stack>
                    : <Typography variant="caption">{change.match_method === 'NONE' ? 'Unmatched' : `${statusLabel(change.match_method)} · ${statusLabel(change.resolution)}`}</Typography>}
                </TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </TableContainer>}
        </>}
      </>}
    </DialogContent>
    <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
  </Dialog>
}
