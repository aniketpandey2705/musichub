interface EmptyStateProps {
  title: string
  description?: string
  icon?: React.ReactNode
  action?: React.ReactNode
}

export function EmptyState({ title, description, icon, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      {icon && (
        <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-nb-lg border-4 border-nb-black bg-nb-white shadow-nb text-nb-black">
          {icon}
        </div>
      )}
      <p className="text-lg font-extrabold text-nb-black">{title}</p>
      {description && (
        <p className="text-sm font-bold text-nb-black mt-2 max-w-xs">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
