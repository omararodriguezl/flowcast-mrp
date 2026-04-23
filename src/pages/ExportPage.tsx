import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, FileText, Table2 } from 'lucide-react'
import * as XLSX from 'xlsx'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { format, addWeeks, startOfToday } from 'date-fns'
import { useQuery } from '@tanstack/react-query'
import { runMRP } from '../services/mrpEngine'
import { useRawMaterials, useSupplies, usePurchaseOrders } from '../hooks/useSupabaseQuery'
import { Card, CardHeader } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { toast } from '../components/ui/Toast'

export function ExportPage() {
  const { t } = useTranslation()
  const [exporting, setExporting] = useState<string | null>(null)
  const { data: rms } = useRawMaterials()
  const { data: ss } = useSupplies()
  const { data: pos } = usePurchaseOrders()

  const today = startOfToday()
  const { data: mrpData } = useQuery({
    queryKey: ['mrp', today.toISOString(), addWeeks(today, 12).toISOString()],
    queryFn: () => runMRP(today, addWeeks(today, 12)),
  })

  const exportInventoryExcel = async () => {
    setExporting('inventory')
    try {
      const rmData = (rms || []).map((rm) => ({
        Type: 'Raw Material', Name: rm.name, SKU: rm.sku, Unit: rm.unit,
        'Current Stock': rm.current_stock, 'Reorder Point': rm.reorder_point || '',
        'Lead Time (days)': rm.lead_time_days, 'Unit Cost': rm.unit_cost || '',
      }))
      const sData = (ss || []).map((s) => ({
        Type: 'Supply', Name: s.name, SKU: s.sku, Unit: s.unit,
        'Current Stock': s.current_stock, 'Reorder Point': s.reorder_point || '',
        'Lead Time (days)': s.lead_time_days, 'Unit Cost': s.unit_cost || '',
      }))
      const all = [...rmData, ...sData]
      const ws = XLSX.utils.json_to_sheet(all)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Inventory')
      XLSX.writeFile(wb, `inventory_${format(new Date(), 'yyyy-MM-dd')}.xlsx`)
      toast.success('Inventory exported')
    } finally { setExporting(null) }
  }

  const exportPurchaseListPDF = async () => {
    setExporting('po-pdf')
    try {
      const doc = new jsPDF()
      doc.setFontSize(18)
      doc.text('Purchase Requirements', 14, 22)
      doc.setFontSize(10)
      doc.text(`Generated: ${format(new Date(), 'MMM d, yyyy')} | 12-Week Window`, 14, 30)

      const rows = (mrpData || [])
        .filter((r) => r.net_to_buy > 0)
        .map((r) => [
          r.name, r.sku, r.component_type === 'raw_material' ? 'MP' : 'Ins',
          `${r.net_to_buy.toLocaleString()} ${r.unit}`,
          r.supplier_name || 'TBD', r.order_deadline,
          `${r.days_until_deadline <= 0 ? 'OVERDUE' : r.days_until_deadline + 'd'}`,
          r.alert_status.toUpperCase(),
        ])

      autoTable(doc, {
        startY: 36,
        head: [['Component', 'SKU', 'Type', 'To Buy', 'Supplier', 'Deadline', 'Days Left', 'Status']],
        body: rows,
        styles: { fontSize: 8 },
        headStyles: { fillColor: [37, 99, 235] },
        didDrawCell: (data) => {
          if (data.column.index === 7 && data.row.section === 'body') {
            const status = data.cell.text[0]
            if (status === 'OVERDUE') {
              doc.setTextColor(220, 38, 38)
            } else if (status === 'URGENT') {
              doc.setTextColor(234, 88, 12)
            }
          }
        },
      })

      doc.save(`purchase_requirements_${format(new Date(), 'yyyy-MM-dd')}.pdf`)
      toast.success('PDF exported')
    } finally { setExporting(null) }
  }

  const exportPOMRPExcel = async () => {
    setExporting('mrp-excel')
    try {
      const rows = (mrpData || []).map((r) => ({
        Component: r.name, SKU: r.sku, Type: r.component_type,
        Unit: r.unit, 'Total Needed': r.total_needed, 'Current Stock': r.current_stock,
        'On Order': r.quantity_on_order, 'Net To Buy': r.net_to_buy,
        'Earliest Required': r.earliest_required_date, 'Order Deadline': r.order_deadline,
        'Days Until Deadline': r.days_until_deadline, 'Alert Status': r.alert_status,
        Supplier: r.supplier_name || '',
      }))
      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'MRP Requirements')
      XLSX.writeFile(wb, `mrp_requirements_${format(new Date(), 'yyyy-MM-dd')}.xlsx`)
      toast.success('MRP Excel exported')
    } finally { setExporting(null) }
  }

  const exportPOExcel = async () => {
    setExporting('po-excel')
    try {
      const rows = (pos || []).map((po) => ({
        'PO Number': po.po_number, Type: po.component_type,
        Component: po.raw_materials?.name || po.supplies?.name || '',
        SKU: po.raw_materials?.sku || po.supplies?.sku || '',
        'Qty Ordered': po.quantity_ordered, 'Unit Cost': po.unit_cost || '',
        'Total Cost': po.total_cost || '', Supplier: po.suppliers?.name || '',
        'Order Date': po.order_date || '', 'Expected Arrival': po.expected_arrival || '',
        Status: po.status,
      }))
      const ws = XLSX.utils.json_to_sheet(rows)
      const wb = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(wb, ws, 'Purchase Orders')
      XLSX.writeFile(wb, `purchase_orders_${format(new Date(), 'yyyy-MM-dd')}.xlsx`)
      toast.success('Purchase orders exported')
    } finally { setExporting(null) }
  }

  const exports = [
    { id: 'po-pdf', title: 'Purchase Requirements PDF', subtitle: 'MRP results — what to buy, from who, by when', icon: <FileText size={20} />, action: exportPurchaseListPDF, color: 'text-red-500' },
    { id: 'mrp-excel', title: 'MRP Requirements Excel', subtitle: 'Full MRP matrix with alert statuses', icon: <Table2 size={20} />, action: exportPOMRPExcel, color: 'text-green-500' },
    { id: 'po-excel', title: 'Purchase Orders Excel', subtitle: 'All active purchase orders', icon: <Table2 size={20} />, action: exportPOExcel, color: 'text-blue-500' },
    { id: 'inventory', title: 'Inventory Snapshot Excel', subtitle: 'Current stock of all components', icon: <Table2 size={20} />, action: exportInventoryExcel, color: 'text-purple-500' },
  ]

  return (
    <div className="space-y-4 max-w-2xl">
      <Card>
        <CardHeader title={t('nav.export')} subtitle="Export data to PDF or Excel" />
        <div className="p-4 space-y-3">
          {exports.map((exp) => (
            <div key={exp.id} className="flex items-center gap-4 p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50">
              <div className={`p-2 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 ${exp.color}`}>
                {exp.icon}
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{exp.title}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{exp.subtitle}</p>
              </div>
              <Button
                variant="primary"
                size="sm"
                icon={<Download size={13} />}
                loading={exporting === exp.id}
                onClick={exp.action}
              >
                Export
              </Button>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}
