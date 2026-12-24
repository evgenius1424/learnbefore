import type { ReactNode } from 'react'

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="page">
      <header>
        <a className="logo" href="/">
          learnbefore
        </a>
      </header>
      <main>{children}</main>
    </div>
  )
}
