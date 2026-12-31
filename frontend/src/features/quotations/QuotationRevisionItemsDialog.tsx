import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import type { QuotationRevision, QuotationRevisionItemValueUpdate } from '../../api'

type QuotationRevisionItemsDialogProps = {
  open: boolean
  revision: QuotationRevision | null
  canEdit: boolean
  isSaving: boolean
  error?: string
  onClose: () => void
  onSave: (items: QuotationRevisionItemValueUpdate[]) => void
}

type EditableValues = {
  id: string
  quantity: string
  rate: string
  amount: string
}
type EditableField = 'quantity' | 'rate' | 'amount'

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value)
}

function toEditableValues(revision: QuotationRevision | null): EditableValues[] {
  return (revision?.items ?? []).map((item) => ({
    id: item.id,
    quantity: item.quantity == null ? '' : String(item.quantity),
    rate: item.rate == null ? '' : String(item.rate),
    amount: item.amount == null ? '' : String(item.amount),
  }))
}

function parseNumber(value: string): number | null {
  if (!value.trim()) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

export default function QuotationRevisionItemsDialog({
  open,
  revision,
  canEdit,
  isSaving,
  error,
  onClose,
  onSave,
}: QuotationRevisionItemsDialogProps) {
  const [values, setValues] = useState<EditableValues[]>([])
  const originals = toEditableValues(revision)

  useEffect(() => {
    setValues(toEditableValues(revision))
  }, [revision?.id, revision?.items])

  const isEditable = revision?.status !== 'FINALIZED' && canEdit
  const isDirty = JSON.stringify(values) !== JSON.stringify(originals)
  const itemsById = new Map((revision?.items ?? []).map((item) => [item.id, item]))
  const subtotal = values.reduce((total, item) => total + (parseNumber(item.amount) ?? 0), 0)
  const updateValue = (id: string, field: EditableField, value: string) => {
    setValues((current) => current.map((item) => item.id === id ? { ...item, [field]: parseNumber(value) } : item))
  }

  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="xl">
    <DialogTitle>{revision ? `${revision.label} · Quotation items` : 'Quotation items'}</DialogTitle>
    <DialogContent>
      {revision && <Stack spacing={1.5} sx={{ pt: 1 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <Typography><strong>Status:</strong> {revision.status}</Typography>
          <Typography><strong>Subtotal:</strong> {formatCurrency(isEditable ? subtotal : revision.subtotal)}</Typography>
          <Typography><strong>Grand total:</strong> {formatCurrency(revision.grand_total)}</Typography>
        </Stack>
        {isEditable
          ? <Alert severity="info">Edit quantity, rate, and amount on this draft. The subtotal follows the line amounts; the project proposed amount is separate.</Alert>
          : <Alert severity="info">{revision.status === 'FINALIZED' ? 'This revision is finalized and read-only. Create a new revision to make changes.' : 'This quotation is archived and read-only.'}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        {revision.items.length === 0
          ? <Alert severity="warning">This revision has no detailed line items.</Alert>
          : <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: '65vh' }}>
            <Table size="small" stickyHeader aria-label={`${revision.label} quotation items`}>
              <TableHead><TableRow>
                <TableCell>Section</TableCell>
                <TableCell>Sl. No.</TableCell>
                <TableCell>Description</TableCell>
                <TableCell align="right">Quantity</TableCell>
                <TableCell>Unit</TableCell>
                <TableCell align="right">Rate</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell>Source</TableCell>
              </TableRow></TableHead>
              <TableBody>{values.map((value) => {
                const item = itemsById.get(value.id)
                if (!item) return null
                return <TableRow key={item.id} hover>
                  <TableCell>{item.section_name || '—'}</TableCell>
                  <TableCell>{item.sl_no || '—'}</TableCell>
                  <TableCell sx={{ minWidth: 220, whiteSpace: 'normal' }}>{item.description}</TableCell>
                  <TableCell align="right"><TextField size="small" type="number" value={value.quantity ?? ''} onChange={(event) => updateValue(item.id, 'quantity', event.target.value)} disabled={!isEditable || isSaving} inputProps={{ min: 0, step: '0.001' }} sx={{ width: 110 }} /></TableCell>
                  <TableCell>{item.unit || '—'}</TableCell>
                  <TableCell align="right"><TextField size="small" type="number" value={value.rate ?? ''} onChange={(event) => updateValue(item.id, 'rate', event.target.value)} disabled={!isEditable || isSaving} inputProps={{ min: 0, step: '0.01' }} sx={{ width: 130 }} /></TableCell>
                  <TableCell align="right"><TextField size="small" type="number" value={value.amount ?? ''} onChange={(event) => updateValue(item.id, 'amount', event.target.value)} disabled={!isEditable || isSaving} inputProps={{ min: 0, step: '0.01' }} sx={{ width: 140 }} /></TableCell>
                  <TableCell><Typography variant="caption">{item.source_sheet} · row {item.source_row}</Typography></TableCell>
                </TableRow>
              })}</TableBody>
            </Table>
          </TableContainer>}
      </Stack>}
      {!revision && <Box className="records-loading"><CircularProgress size={24} /></Box>}
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Close</Button>
      {isEditable && <Button variant="contained" onClick={() => onSave(values.map((item) => ({
        id: item.id,
        quantity: parseNumber(item.quantity),
        rate: parseNumber(item.rate),
        amount: parseNumber(item.amount),
      })))} disabled={!isDirty || isSaving || !revision?.items.length}>
        {isSaving ? 'Saving...' : 'Save draft values'}
      </Button>}
    </DialogActions>
  </Dialog>
}
