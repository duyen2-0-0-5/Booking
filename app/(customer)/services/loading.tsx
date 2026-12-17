import { ResourceListSkeleton, ServiceListSkeleton } from '@/components/services/service-catalog'
import { HeaderSkeleton } from '@/components/skeletons'

export default function Loading() {
  return <><HeaderSkeleton /><div className="space-y-10"><ServiceListSkeleton /><ResourceListSkeleton /></div></>
}
