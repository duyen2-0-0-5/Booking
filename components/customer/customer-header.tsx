import type { User } from '@/lib/schemas'
import { Logo } from '../logo'
import { LogoutButton } from '../logout-button'
import { UserAvatar } from '../user-avatar'
import { CustomerNav } from './customer-nav'
import { MobileMenu } from './mobile-menu'

export function CustomerHeader({ user }: { user: User }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo href="/booking" />
        <CustomerNav className="hidden items-center gap-1 md:flex" />
        <div className="hidden items-center gap-2 md:flex">
          <UserAvatar name={user.name} />
          <span className="max-w-40 truncate text-sm font-medium">{user.name}</span>
          <LogoutButton compact className="w-11 justify-center px-0" />
        </div>
        <MobileMenu>
          <CustomerNav className="flex flex-col gap-1" />
          <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3">
            <UserAvatar name={user.name} />
            <span className="flex-1 truncate text-sm font-medium">{user.name}</span>
            <LogoutButton />
          </div>
        </MobileMenu>
      </div>
    </header>
  )
}
