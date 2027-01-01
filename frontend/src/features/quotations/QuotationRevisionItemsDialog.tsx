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
import { calculateQuotationLineAmount } from './quotationMath'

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
  row_key: string
  id: string | null
  section_name: string
  sl_no: string
  description: string
  quantity: string
  unit: string
  rate: string
  amount: string
  source_sheet: string
  source_row: number | null
}
type EditableField = 'section_name' | 'sl_no' | 'description' | 'quantity' | 'unit' | 'rate' | 'amount'

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value)
}

function toEditableValues(revision: QuotationRevision | null): EditableValues[] {
  return (revision?.items ?? []).map((item) => ({
    row_key: item.id,
    id: item.id,
    section_name: item.section_name ?? '',
    sl_no: item.sl_no ?? '',
    description: item.description,
    quantity: item.quantity == null ? '' : String(item.quantity),
    unit: item.unit ?? '',
    rate: item.rate == null ? '' : String(item.rate),
    amount: item.amount == null ? '' : String(item.amount),
    source_sheet: item.source_sheet,
    source_row: item.source_row,
  }))
}

function parseNumber(value: string): number | null {
  if (!value.trim()) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function isValidNumber(value: string): boolean {
  if (!value.trim()) return true
  const number = parseNumber(value)
  return number !== null && number >= 0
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

  const isEditable = Boolean(revision && revision.status !== 'FINALIZED' && canEdit)
  const isDirty = JSON.stringify(values) !== JSON.stringify(originals)
  const lineAmount = (item: EditableValues) => calculateQuotationLineAmount(
    parseNumber(item.quantity),
    parseNumber(item.rate),
    parseNumber(item.amount),
  )
  const subtotal = values.reduce((total, item) => total + (lineAmount(item) ?? 0), 0)
  const grandTotal = revision ? revision.grand_total + subtotal - revision.subtotal : 0
  const hasInvalidValues = values.some((item) =>
    !item.description.trim()
    || !isValidNumber(item.quantity)
    || !isValidNumber(item.rate)
    || !isValidNumber(item.amount),
  )
  const updateValue = (rowKey: string, field: EditableField, value: string) => {
    setValues((current) => current.map((item) => item.row_key === rowKey ? { ...item, [field]: value } : item))
  }
  const addItem = () => {
    setValues((current) => [...current, {
      row_key: crypto.randomUUID(),
      id: null,
      section_name: '',
      sl_no: '',
      description: '',
      quantity: '',
      unit: '',
      rate: '',
      amount: '',
      source_sheet: 'Manual entry',
      source_row: null,
    }])
  }

  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="xl">
    <DialogTitle>{revision ? `${revision.label} · Quotation items` : 'Quotation items'}</DialogTitle>
    <DialogContent>
      {revision && <Stack spacing={1.5} sx={{ pt: 1 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <Typography><strong>Status:</strong> {revision.status}</Typography>
          <Typography><strong>Subtotal:</strong> {formatCurrency(isEditable ? subtotal : revision.subtotal)}</Typography>
          <Typography><strong>Grand total:</strong> {formatCurrency(isEditable ? grandTotal : revision.grand_total)}</Typography>
        </Stack>
        {isEditable
          ? <Alert severity="info">Edit any line, add rows, or remove rows on this draft. Amounts recalculate from quantity × rate when both are set; otherwise amount is a manual lump sum. The finalized revision remains unchanged.</Alert>
          : <Alert severity="info">{revision.status === 'FINALIZED' ? 'This revision is finalized and read-only. Create a new revision to make changes.' : 'This quotation is archived and read-only.'}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        {isEditable && <Button variant="outlined" onClick={addItem} disabled={isSaving} sx={{ alignSelf: 'flex-start' }}>Add line item</Button>}
        {!isEditable && revision.items.length === 0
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
                {isEditable && <TableCell>Action</TableCell>}
              </TableRow></TableHead>
              <TableBody>{values.map((value) => {
                const quantity = parseNumber(value.quantity)
                const rate = parseNumber(value.rate)
                const amountIsCalculated = quantity !== null && rate !== null
                return <TableRow key={value.row_key} hover>
                  <TableCell><TextField size="small" value={value.section_name} onChange={(event) => updateValue(value.row_key, 'section_name', event.target.value)} disabled={!isEditable || isSaving} sx={{ width: 140 }} /></TableCell>
                  <TableCell><TextField size="small" value={value.sl_no} onChange={(event) => updateValue(value.row_key, 'sl_no', event.target.value)} disabled={!isEditable || isSaving} sx={{ width: 90 }} /></TableCell>
                  <TableCell sx={{ minWidth: 220 }}><TextField size="small" fullWidth value={value.description} onChange={(event) => updateValue(value.row_key, 'description', event.target.value)} disabled={!isEditable || isSaving} required /></TableCell>
                  <TableCell align="right"><TextField size="small" type="number" value={value.quantity} onChange={(event) => updateValue(value.row_key, 'quantity', event.target.value)} disabled={!isEditable || isSaving} inputProps={{ min: 0, step: '0.001' }} sx={{ width: 110 }} /></TableCell>
                  <TableCell><TextField size="small" value={value.unit} onChange={(event) => updateValue(value.row_key, 'unit', event.target.value)} disabled={!isEditable || isSaving} sx={{ width: 85 }} /></TableCell>
                  <TableCell align="right"><TextField size="small" type="number" value={value.rate} onChange={(event) => updateValue(value.row_key, 'rate', event.target.value)} disabled={!isEditable || isSaving} inputProps={{ min: 0, step: '0.01' }} sx={{ width: 130 }} /></TableCell>
                  <TableCell align="right"><TextField size="small" type="number" value={lineAmount(value) ?? ''} onChange={(event) => updateValue(value.row_key, 'amount', event.target.value)} disabled={!isEditable || isSaving || amountIsCalculated} inputProps={{ min: 0, step: '0.01' }} helperText={amountIsCalculated ? 'Qty × rate' : 'Manual'} sx={{ width: 140 }} /></TableCell>
                  <TableCell><Typography variant="caption">{value.source_row === null ? 'Manual entry' : `${value.source_sheet} · row ${value.source_row}`}</Typography></TableCell>
                  {isEditable && <TableCell><Button size="small" color="error" onClick={() => setValues((current) => current.filter((item) => item.row_key !== value.row_key))} disabled={isSaving}>Remove</Button></TableCell>}
                </TableRow>
              })}
              {values.length === 0 && <TableRow><TableCell colSpan={isEditable ? 9 : 8} align="center">No line items. Add a line item to continue.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </TableContainer>}
      </Stack>}
      {!revision && <Box className="records-loading"><CircularProgress size={24} /></Box>}
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Close</Button>
      {isEditable && <Button variant="contained" onClick={() => onSave(values.map((item) => ({
        id: item.id,
        section_name: item.section_name.trim() || null,
        sl_no: item.sl_no.trim() || null,
        description: item.description.trim(),
        quantity: parseNumber(item.quantity),
        unit: item.unit.trim() || null,
        rate: parseNumber(item.rate),
        amount: lineAmount(item),
      })))} disabled={!isDirty || hasInvalidValues || isSaving || !values.length}>
        {isSaving ? 'Saving...' : 'Save draft items'}
      </Button>}
    </DialogActions>
  </Dialog>
}
