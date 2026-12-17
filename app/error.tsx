'use client'

import { RouteError } from '@/components/route-error'

export default function Error(props: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="mx-auto max-w-lg px-4 py-20"><RouteError {...props} /></main>
}
