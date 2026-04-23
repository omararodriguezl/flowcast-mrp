import { useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Upload, Download, CheckCircle, XCircle, AlertCircle } from 'lucide-react'
import * as XLSX from 'xlsx'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { Card, CardHeader } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { toast } from '../components/ui/Toast'

type ImportType = 'raw_materials' | 'supplies' | 'products' | 'sales_orders' | 'inventory'

interface ImportResult {
  row: number
  status: 'ok' | 'error' | 'skip'
  message: string
  data?: any
}

const templates: Record<ImportType, { name: string; headers: string[]; example: any[] }> = {
  raw_materials: {
    name: 'Raw Materials',
    headers: ['name', 'sku', 'unit', 'unit_cost', 'current_stock', 'reorder_point', 'lead_time_days', 'description', 'notes'],
    example: [{ name: 'Ibuprofen API', sku: 'API-IBU-500', unit: 'g', unit_cost: 0.045, current_stock: 10000, reorder_point: 5000, lead_time_days: 21 }],
  },
  supplies: {
    name: 'Supplies',
    headers: ['name', 'sku', 'unit', 'unit_cost', 'current_stock', 'reorder_point', 'lead_time_days', 'description', 'notes'],
    example: [{ name: 'Frasco HDPE 100cc', sku: 'PKG-FRASCO-100', unit: 'pcs', unit_cost: 0.18, current_stock: 5000, reorder_point: 2000, lead_time_days: 30 }],
  },
  products: {
    name: 'Products + Formula',
    headers: ['name', 'sku', 'units_per_box', 'sale_price', 'description'],
    example: [{ name: 'IBU 500mg 100ct', sku: 'FP-IBU-100', units_per_box: 12, sale_price: 8.5 }],
  },
  sales_orders: {
    name: 'Sales Orders',
    headers: ['order_number', 'client_name', 'order_type', 'requested_date', 'product_sku', 'quantity', 'unit_price'],
    example: [{ order_number: 'SO-2026-001', client_name: 'Cliente A', order_type: 'confirmed', requested_date: '2026-07-01', product_sku: 'FP-IBU-A-100', quantity: 1000 }],
  },
  inventory: {
    name: 'Initial Inventory',
    headers: ['component_type', 'sku', 'current_stock'],
    example: [{ component_type: 'raw_material', sku: 'API-IBU-500', current_stock: 15000 }],
  },
}

export function ImportPage() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [importType, setImportType] = useState<ImportType>('raw_materials')
  const [preview, setPreview] = useState<any[]>([])
  const [results, setResults] = useState<ImportResult[]>([])
  const [importing, setImporting] = useState(false)
  const [done, setDone] = useState(false)

  const downloadTemplate = () => {
    const tmpl = templates[importType]
    const ws = XLSX.utils.json_to_sheet(tmpl.example)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, tmpl.name)
    XLSX.writeFile(wb, `template_${importType}.xlsx`)
  }

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setDone(false)
    setResults([])
    const reader = new FileReader()
    reader.onload = (ev) => {
      const wb = XLSX.read(ev.target?.result, { type: 'binary' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json(ws)
      setPreview(rows as any[])
    }
    reader.readAsBinaryString(file)
  }

  const runImport = async () => {
    setImporting(true)
    const results: ImportResult[] = []

    for (let i = 0; i < preview.length; i++) {
      const row = preview[i]
      try {
        if (importType === 'raw_materials') {
          const { error } = await supabase.from('raw_materials').upsert({
            name: String(row.name || ''), sku: String(row.sku || ''), unit: String(row.unit || 'g'),
            unit_cost: row.unit_cost ? Number(row.unit_cost) : null, current_stock: Number(row.current_stock || 0),
            reorder_point: row.reorder_point ? Number(row.reorder_point) : null, lead_time_days: Number(row.lead_time_days || 30),
            description: row.description || null, notes: row.notes || null,
          }, { onConflict: 'sku' })
          if (error) throw error
          results.push({ row: i + 2, status: 'ok', message: `${row.name} imported` })
        } else if (importType === 'supplies') {
          const { error } = await supabase.from('supplies').upsert({
            name: String(row.name || ''), sku: String(row.sku || ''), unit: String(row.unit || 'pcs'),
            unit_cost: row.unit_cost ? Number(row.unit_cost) : null, current_stock: Number(row.current_stock || 0),
            reorder_point: row.reorder_point ? Number(row.reorder_point) : null, lead_time_days: Number(row.lead_time_days || 15),
            description: row.description || null, notes: row.notes || null,
          }, { onConflict: 'sku' })
          if (error) throw error
          results.push({ row: i + 2, status: 'ok', message: `${row.name} imported` })
        } else if (importType === 'inventory') {
          const sku = String(row.sku || '')
          const stock = Number(row.current_stock || 0)
          if (row.component_type === 'raw_material') {
            const { data: rm } = await supabase.from('raw_materials').select('id').eq('sku', sku).single()
            if (!rm) throw new Error(`SKU ${sku} not found`)
            const { error } = await supabase.from('raw_materials').update({ current_stock: stock, updated_at: new Date().toISOString() }).eq('id', rm.id)
            if (error) throw error
          } else {
            const { data: s } = await supabase.from('supplies').select('id').eq('sku', sku).single()
            if (!s) throw new Error(`SKU ${sku} not found`)
            const { error } = await supabase.from('supplies').update({ current_stock: stock, updated_at: new Date().toISOString() }).eq('id', s.id)
            if (error) throw error
          }
          results.push({ row: i + 2, status: 'ok', message: `${sku}: stock set to ${stock}` })
        } else {
          results.push({ row: i + 2, status: 'skip', message: 'Import type not yet implemented for this row' })
        }
      } catch (err: any) {
        results.push({ row: i + 2, status: 'error', message: err.message || 'Unknown error' })
      }
    }

    setResults(results)
    setImporting(false)
    setDone(true)
    qc.invalidateQueries({ queryKey: ['raw_materials'] })
    qc.invalidateQueries({ queryKey: ['supplies'] })

    const ok = results.filter((r) => r.status === 'ok').length
    const errors = results.filter((r) => r.status === 'error').length
    toast.success(`Import complete: ${ok} OK, ${errors} errors`)
  }

  const tmpl = templates[importType]

  return (
    <div className="space-y-4 max-w-4xl">
      <Card>
        <CardHeader title={t('nav.import')} subtitle="Import data from Excel files" />
        <div className="p-4 space-y-4">
          {/* Select type */}
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">Import Type</label>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(templates) as ImportType[]).map((type) => (
                <button key={type} onClick={() => { setImportType(type); setPreview([]); setResults([]); setDone(false) }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${importType === type ? 'bg-blue-600 text-white' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>
                  {templates[type].name}
                </button>
              ))}
            </div>
          </div>

          {/* Template download */}
          <div className="flex items-center gap-3 p-3 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-800">
            <Download size={16} className="text-blue-500 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-medium text-blue-700 dark:text-blue-300">Download Template</p>
              <p className="text-xs text-blue-500">Required columns: {tmpl.headers.join(', ')}</p>
            </div>
            <Button variant="secondary" size="sm" onClick={downloadTemplate}>Download</Button>
          </div>

          {/* File upload */}
          <div>
            <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
            <button onClick={() => fileRef.current?.click()}
              className="w-full border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl p-8 text-center hover:border-blue-500 transition-colors group">
              <Upload size={24} className="mx-auto mb-2 text-gray-400 group-hover:text-blue-500" />
              <p className="text-sm font-medium text-gray-600 dark:text-gray-400 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                Click to upload Excel / CSV file
              </p>
              <p className="text-xs text-gray-400 mt-1">.xlsx, .xls, .csv supported</p>
            </button>
          </div>

          {/* Preview */}
          {preview.length > 0 && !done && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">{preview.length} rows ready to import</p>
                <Button variant="primary" loading={importing} onClick={runImport} icon={<Upload size={13} />}>Import Now</Button>
              </div>
              <div className="overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800">
                <table className="min-w-full text-xs">
                  <thead className="bg-gray-50 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                    <tr>{Object.keys(preview[0] || {}).map((k) => <th key={k} className="px-2 py-2 text-left font-medium text-gray-500 dark:text-gray-400">{k}</th>)}</tr>
                  </thead>
                  <tbody>
                    {preview.slice(0, 10).map((row, i) => (
                      <tr key={i} className="border-t border-gray-100 dark:border-gray-800">
                        {Object.values(row).map((v: any, j) => <td key={j} className="px-2 py-1.5 text-gray-700 dark:text-gray-300">{String(v ?? '')}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {preview.length > 10 && <p className="text-xs text-center py-2 text-gray-400">... and {preview.length - 10} more rows</p>}
              </div>
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <div className="space-y-1 max-h-64 overflow-y-auto scrollbar-thin">
              <div className="flex gap-3 mb-2">
                <Badge variant="green">{results.filter((r) => r.status === 'ok').length} OK</Badge>
                <Badge variant="red">{results.filter((r) => r.status === 'error').length} Errors</Badge>
                <Badge variant="yellow">{results.filter((r) => r.status === 'skip').length} Skipped</Badge>
              </div>
              {results.map((r, i) => (
                <div key={i} className="flex items-start gap-2 text-xs p-2 rounded-lg bg-gray-50 dark:bg-gray-800">
                  {r.status === 'ok' ? <CheckCircle size={13} className="text-emerald-500 flex-shrink-0 mt-0.5" /> :
                    r.status === 'error' ? <XCircle size={13} className="text-red-500 flex-shrink-0 mt-0.5" /> :
                    <AlertCircle size={13} className="text-yellow-500 flex-shrink-0 mt-0.5" />}
                  <span className="text-gray-500 font-mono w-12 flex-shrink-0">Row {r.row}</span>
                  <span className={r.status === 'error' ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'}>{r.message}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
