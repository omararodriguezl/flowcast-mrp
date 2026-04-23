import type { InputHTMLAttributes, ReactNode } from 'react'

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  startAdornment?: ReactNode
  endAdornment?: ReactNode
}

export function Input({ label, error, hint, startAdornment, endAdornment, className = '', ...props }: InputProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
          {label}
          {props.required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}
      <div className="relative flex items-center">
        {startAdornment && (
          <div className="absolute left-3 text-gray-400 dark:text-gray-500 text-sm">{startAdornment}</div>
        )}
        <input
          className={`
            w-full rounded-lg border bg-white dark:bg-gray-900 px-3 py-2 text-sm
            text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600
            border-gray-300 dark:border-gray-700
            focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500
            disabled:opacity-50 disabled:cursor-not-allowed
            ${error ? 'border-red-500 focus:ring-red-500/50 focus:border-red-500' : ''}
            ${startAdornment ? 'pl-9' : ''}
            ${endAdornment ? 'pr-9' : ''}
            ${className}
          `}
          {...props}
        />
        {endAdornment && (
          <div className="absolute right-3 text-gray-400 dark:text-gray-500 text-sm">{endAdornment}</div>
        )}
      </div>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {hint && !error && <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </div>
  )
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
  hint?: string
  children: ReactNode
}

export function Select({ label, error, hint, children, className = '', ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
          {label}
          {props.required && <span className="text-red-500 ml-0.5">*</span>}
        </label>
      )}
      <select
        className={`
          w-full rounded-lg border bg-white dark:bg-gray-900 px-3 py-2 text-sm
          text-gray-900 dark:text-gray-100
          border-gray-300 dark:border-gray-700
          focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500
          disabled:opacity-50 disabled:cursor-not-allowed
          ${error ? 'border-red-500' : ''}
          ${className}
        `}
        {...props}
      >
        {children}
      </select>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {hint && !error && <p className="text-xs text-gray-500 dark:text-gray-400">{hint}</p>}
    </div>
  )
}

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

export function Textarea({ label, error, className = '', ...props }: TextareaProps) {
  return (
    <div className="flex flex-col gap-1">
      {label && (
        <label className="text-xs font-medium text-gray-700 dark:text-gray-300">{label}</label>
      )}
      <textarea
        className={`
          w-full rounded-lg border bg-white dark:bg-gray-900 px-3 py-2 text-sm
          text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600
          border-gray-300 dark:border-gray-700
          focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500
          resize-none
          ${error ? 'border-red-500' : ''}
          ${className}
        `}
        rows={3}
        {...props}
      />
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}
