import { ReactNode } from 'react'

type PageHeaderProps = {
    title: string
    subtitle?: string
    children?: ReactNode
}

export function PageHeader({ title, subtitle, children }: PageHeaderProps) {
    return (
        <header className="mb-6 border-b border-hairline pb-4 md:mb-8 md:pb-6">
            <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                <div>
                    <h1 className="font-editorial text-primary">{title}</h1>
                    {subtitle ? <p className="mt-1 max-w-prose text-secondary">{subtitle}</p> : null}
                </div>
                {children ? <div className="mt-3 flex items-center gap-3 md:mt-0">{children}</div> : null}
            </div>
        </header>
    )
}
