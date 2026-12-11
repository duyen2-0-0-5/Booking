import type { Metadata } from 'next'
import { ServiceCatalog } from '@/components/services/service-catalog'

export const metadata: Metadata = { title: 'Dịch vụ' }

export default function ServicesPage() {
  return (
    <>
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Dịch vụ của chúng tôi</h1>
        <p className="mt-1 text-slate-500">Bảng giá niêm yết đã bao gồm VAT.</p>
      </div>
      <ServiceCatalog />
    </>
  )
}
