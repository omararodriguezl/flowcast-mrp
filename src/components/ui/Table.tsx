import type { ReactNode } from 'react'

interface TableProps {
  children: ReactNode
  className?: string
}

export function Table({ children, className = '' }: TableProps) {
  return (
    <div className={`w-full overflow-x-auto scrollbar-thin ${className}`}>
      <table className="min-w-full text-sm">{children}</table>
    </div>
  )
}

export function Thead({ children }: { children: ReactNode }) {
  return (
    <thead className="border-b border-gray-200 dark:border-gray-800">
      {children}
    </thead>
  )
}

export function Tbody({ children }: { children: ReactNode }) {
  return <tbody className="divide-y divide-gray-100 dark:divide-gray-800">{children}</tbody>
}

interface ThProps {
  children?: ReactNode
  className?: string
  onClick?: () => void
  sortable?: boolean
}

export function Th({ children, className = '', onClick, sortable }: ThProps) {
  return (
    <th
      onClick={onClick}
      className={`px-3 py-2.5 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap
        ${sortable ? 'cursor-pointer hover:text-gray-700 dark:hover:text-gray-200 select-none' : ''}
        ${className}`}
    >
      {children}
    </th>
  )
}

interface TdProps {
  children: ReactNode
  className?: string
  colSpan?: number
}

export function Td({ children, className = '', colSpan }: TdProps) {
  return (
    <td
      colSpan={colSpan}
      className={`px-3 py-2.5 text-gray-700 dark:text-gray-300 whitespace-nowrap ${className}`}
    >
      {children}
    </td>
  )
}

interface TrProps {
  children: ReactNode
  onClick?: () => void
  className?: string
  highlight?: boolean
}

export function Tr({ children, onClick, className = '', highlight }: TrProps) {
  return (
    <tr
      onClick={onClick}
      className={`
        transition-colors
        ${onClick ? 'cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50' : ''}
        ${highlight ? 'bg-red-50/50 dark:bg-red-900/10' : ''}
        ${className}
      `}
    >
      {children}
    </tr>
  )
}

interface EmptyRowProps {
  colSpan: number
  message?: string
}

export function EmptyRow({ colSpan, message = 'No data found' }: EmptyRowProps) {
  return (
    <Tr>
      <Td colSpan={colSpan} className="text-center py-12 text-gray-400 dark:text-gray-600">
        {message}
      </Td>
    </Tr>
  )
}
