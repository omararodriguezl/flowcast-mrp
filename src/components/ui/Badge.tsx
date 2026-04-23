import type { ReactNode } from 'react'

type BadgeVariant = 'green' | 'yellow' | 'red' | 'blue' | 'purple' | 'gray' | 'orange'

const variantClasses: Record<BadgeVariant, string> = {
  green: 'bg-emerald-500/15 text-emerald-400 dark:bg-emerald-500/20 dark:text-emerald-300',
  yellow: 'bg-yellow-500/15 text-yellow-600 dark:bg-yellow-500/20 dark:text-yellow-300',
  red: 'bg-red-500/15 text-red-600 dark:bg-red-500/20 dark:text-red-400',
  blue: 'bg-blue-500/15 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300',
  purple: 'bg-purple-500/15 text-purple-600 dark:bg-purple-500/20 dark:text-purple-300',
  gray: 'bg-gray-500/15 text-gray-600 dark:bg-gray-500/20 dark:text-gray-400',
  orange: 'bg-orange-500/15 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300',
}

interface BadgeProps {
  variant?: BadgeVariant
  children: ReactNode
  className?: string
}

export function Badge({ variant = 'gray', children, className = '' }: BadgeProps) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${variantClasses[variant]} ${className}`}>
      {children}
    </span>
  )
}
