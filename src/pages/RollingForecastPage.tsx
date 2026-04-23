import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { addWeeks, addMonths, startOfWeek, endOfWeek, startOfMonth, endOfMonth, format, startOfToday } from 'date-fns'
import { Download, Plus } from 'lucide-react'
import { generateForecast, type ComponentForecast, type ForecastBucket } from '../services/mrpEngine'
import { useClients } from '../hooks/useSupabaseQuery'
import { Card, CardHeader } from '../components/ui/Card'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { PageSpinner } from '../components/ui/Spinner'

type WindowOption = '4w' | '8w' | '12w' | '6m' | '12m'

function buildBuckets(window: WindowOption) {
  const today = startOfToday()
  const buckets: Array<{ label: string; start: Date; end: Date }> = []

  if (window.endsWith('w')) {
    const weeks = parseInt(window)
    for (let i = 0; i < weeks; i++) {
      const start = startOfWeek(addWeeks(today, i), { weekStartsOn: 1 })
      const end = endOfWeek(addWeeks(today, i), { weekStartsOn: 1 })
      buckets.push({ label: `W${format(start, 'ww')} ${format(start, 'MMM d')}`, start, end })
    }
  } else {
    const months = parseInt(window)
    for (let i = 0; i < months; i++) {
      const start = startOfMonth(addMonths(today, i))
      const end = endOfMonth(addMonths(today, i))
      buckets.push({ label: format(start, 'MMM yyyy'), start, end })
    }
  }
  return buckets
}

export function RollingForecastPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [window, setWindow] = useState<WindowOption>('12w')
  const [filterClient, setFilterClient] = useState('all')
  const [filterType, setFilterType] = useState<'all' | 'raw_material' | 'supply'>('all')
  const { data: clients } = useClients()
  const buckets = buildBuckets(window)

  const { data: forecast, isLoading } = useQuery({
    queryKey: ['forecast', window, filterClient],
    queryFn: () => generateForecast(buckets, filterClient !== 'all' ? filterClient : undefined),
  })

  if (isLoading) return <PageSpinner />

  const components = (forecast || []).filter(
    (c) => filterType === 'all' || c.component_type === filterType
  )

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        {(['4w', '8w', '12w', '6m', '12m'] as WindowOption[]).map((w) => (
          <button
            key={w}
            onClick={() => setWindow(w)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              window === w
                ? 'bg-blue-600 text-white'
                : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-gray-800 hover:border-blue-500'
            }`}
          >
            {t(`forecast.${w.replace('w', 'weeks').replace('m', 'months')}`).replace('weeks', 'w').replace('months', 'mo') || w}
          </button>
        ))}

        <select value={filterType} onChange={(e) => setFilterType(e.target.value as any)} className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 px-2 py-1.5">
          <option value="all">All Types</option>
          <option value="raw_material">Raw Materials</option>
          <option value="supply">Supplies</option>
        </select>

        <select value={filterClient} onChange={(e) => setFilterClient(e.target.value)} className="text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-300 px-2 py-1.5">
          <option value="all">All Clients</option>
          {(clients || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>

        <div className="ml-auto flex gap-2">
          <Button variant="secondary" size="sm" icon={<Download size={13} />}>
            Excel
          </Button>
          <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => navigate('/purchase-orders')}>
            {t('forecast.createPOs')}
          </Button>
        </div>
      </div>

      {/* Supply/Demand Matrix */}
      <Card>
        <CardHeader title={t('forecast.supplyDemand')} />
        {/* overflow-visible so fixed-position tooltips are not clipped */}
        <div className="overflow-x-auto scrollbar-thin" style={{ overflowY: 'visible' }}>
          <table className="min-w-full text-xs" style={{ overflow: 'visible' }}>
            <thead className="border-b border-gray-200 dark:border-gray-800">
              <tr>
                <th className="sticky left-0 z-10 bg-white dark:bg-gray-900 px-3 py-2 text-left font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap min-w-[180px]">
                  Component
                </th>
                <th className="px-2 py-2 text-left font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">Type</th>
                <th className="px-2 py-2 text-right font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap">Stock</th>
                {buckets.map((b) => (
                  <th key={b.label} className="px-2 py-2 text-center font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap min-w-[90px]">
                    {b.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800" style={{ overflow: 'visible' }}>
              {components.length === 0 ? (
                <tr>
                  <td colSpan={3 + buckets.length} className="text-center py-12 text-gray-400">
                    No demand data in this window
                  </td>
                </tr>
              ) : (
                components.map((comp) => (
                  <ComponentRow key={comp.id} comp={comp} />
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

function ComponentRow({ comp }: { comp: ComponentForecast }) {
  const [tooltip, setTooltip] = useState<{ bucket: ForecastBucket; x: number; y: number } | null>(null)

  return (
    <tr className="hover:bg-gray-50 dark:hover:bg-gray-800/30">
      <td className="sticky left-0 z-10 bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800/30 px-3 py-2 font-medium text-gray-900 dark:text-gray-100 whitespace-nowrap">
        {comp.name}
        <div className="text-xs text-gray-400 font-mono">{comp.sku}</div>
      </td>
      <td className="px-2 py-2 whitespace-nowrap">
        <Badge variant={comp.component_type === 'raw_material' ? 'green' : 'blue'}>
          {comp.component_type === 'raw_material' ? 'MP' : 'Ins'}
        </Badge>
      </td>
      <td className="px-2 py-2 text-right whitespace-nowrap text-gray-700 dark:text-gray-300">
        {comp.current_stock.toLocaleString()}
        <div className="text-xs text-gray-400">{comp.unit}</div>
      </td>
      {comp.buckets.map((b, i) => (
        <td
          key={i}
          className="px-1 py-1 text-center cursor-default"
          onMouseEnter={(e) => {
            if (b.confirmed_demand > 0 || b.forecast_demand > 0 || b.incoming_pos > 0) {
              const rect = e.currentTarget.getBoundingClientRect()
              setTooltip({ bucket: b, x: rect.left + rect.width / 2, y: rect.top })
            }
          }}
          onMouseLeave={() => setTooltip(null)}
        >
          <div className={`rounded px-1 py-1 ${
            b.status === 'red' ? 'bg-red-500/20' : b.status === 'yellow' ? 'bg-yellow-500/20' : ''
          }`}>
            {b.confirmed_demand > 0 || b.forecast_demand > 0 ? (
              <div>
                {b.confirmed_demand > 0 && (
                  <div className="text-blue-600 dark:text-blue-400 font-mono font-medium">
                    {b.confirmed_demand.toLocaleString()}
                  </div>
                )}
                {b.forecast_demand > 0 && (
                  <div className="text-gray-400 font-mono text-xs">
                    +{b.forecast_demand.toLocaleString()}
                  </div>
                )}
              </div>
            ) : (
              <span className="text-gray-300 dark:text-gray-700">—</span>
            )}
            {b.incoming_pos > 0 && (
              <div className="text-emerald-500 font-mono text-xs">
                ↑{b.incoming_pos.toLocaleString()}
              </div>
            )}
            <div className={`text-xs font-mono mt-0.5 ${
              b.projected_stock < 0 ? 'text-red-500 font-bold' : 'text-gray-500 dark:text-gray-400'
            }`}>
              ={b.projected_stock.toLocaleString()}
            </div>
          </div>

          {/* Tooltip rendered inside this td but position:fixed — escapes overflow clipping on all rows */}
          {tooltip?.bucket === b && (
            <div
              style={{
                position: 'fixed',
                left: tooltip.x,
                top: tooltip.y - 8,
                transform: 'translate(-50%, -100%)',
                zIndex: 9999,
              }}
              className="bg-gray-900 dark:bg-gray-800 border border-gray-700 rounded-lg p-2 text-left text-xs shadow-xl min-w-[160px] pointer-events-none"
            >
              <p className="font-semibold text-gray-100 mb-1">{b.label}</p>
              <p className="text-blue-400">Confirmed: {b.confirmed_demand.toLocaleString()}</p>
              <p className="text-gray-400">Forecast: {b.forecast_demand.toLocaleString()}</p>
              {b.incoming_pos > 0 && <p className="text-emerald-400">Incoming: +{b.incoming_pos.toLocaleString()}</p>}
              <p className={`mt-1 font-semibold ${b.projected_stock < 0 ? 'text-red-400' : 'text-gray-200'}`}>
                End stock: {b.projected_stock.toLocaleString()}
              </p>
            </div>
          )}
        </td>
      ))}
    </tr>
  )
}
