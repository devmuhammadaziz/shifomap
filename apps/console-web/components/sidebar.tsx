"use client"

import { usePathname, useRouter } from "next/navigation"
import Link from "next/link"
import { useAuthStore } from "@/store/auth-store"
import {
  Category,
  Profile2User,
  Send2,
  VolumeHigh,
  Hospital,
  FolderOpen,
  Gallery,
  Book1,
  Location,
  MessageText1,
  Health,
  Chart21,
  Setting2,
  Logout,
  ShieldTick,
} from "iconsax-react"
import { Button } from "./ui/button"
import { cn } from "@/lib/utils"
import { useMobileNav } from "@/components/mobile-nav"

const nav = [
  { name: "Dashboard", href: "/dashboard", icon: Category },
  { name: "Users", href: "/dashboard/users", icon: Profile2User },
  { name: "Telegram Users", href: "/dashboard/telegram-users", icon: Send2 },
  { name: "Bot messages", href: "/dashboard/bot-messages", icon: VolumeHigh },
  { name: "Clinics", href: "/dashboard/clinics", icon: Hospital },
  { name: "Categories", href: "/dashboard/service-categories", icon: FolderOpen },
  { name: "Posts", href: "/dashboard/posts", icon: Gallery },
  { name: "Stories", href: "/dashboard/stories", icon: Book1 },
  { name: "Pharmacies", href: "/dashboard/pharmacies", icon: Location },
  { name: "AI Feedbacks", href: "/dashboard/ai-feedbacks", icon: MessageText1 },
  { name: "Pill check-ins", href: "/dashboard/pill-checks", icon: Health },
  { name: "Analytics", href: "/dashboard/analytics", icon: Chart21 },
  { name: "Settings", href: "/dashboard/settings", icon: Setting2 },
]

export default function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { logout, user } = useAuthStore()
  const { open: mobileOpen, setOpen: setMobileOpen } = useMobileNav()

  const handleSignOut = () => {
    logout()
    if (typeof window !== "undefined") {
      const keysToRemove: string[] = []
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i)
        if (key) keysToRemove.push(key)
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k))
    }
    router.push("/auth/login")
    router.refresh()
  }

  return (
    <>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-[min(248px,88vw)] flex-col border-r border-[color:var(--line)] bg-white transition-transform duration-300",
          "pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]",
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-[color:var(--line)] px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[color:var(--blue)]">
              <ShieldTick size={18} color="#fff" variant="Bold" />
            </div>
            <div>
              <p className="text-[15px] font-semibold tracking-tight text-[color:var(--ink)]">
                ShifoYoʻl
              </p>
              <p className="text-overline mt-0.5">Console</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-4">
          {nav.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(item.href))
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-2xl px-3 text-[14px] font-semibold transition-colors",
                  isActive
                    ? "bg-[color:var(--ink)] text-white"
                    : "text-[color:var(--ink-2)] hover:bg-[color:var(--canvas)] hover:text-[color:var(--ink)]"
                )}
              >
                <item.icon size={20} color="currentColor" variant="Linear" />
                <span className="truncate">{item.name}</span>
              </Link>
            )
          })}
        </nav>

        <div className="space-y-3 border-t border-[color:var(--line)] p-4">
          <div className="flex items-center gap-3 px-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] text-[13px] font-semibold text-[color:var(--ink)]">
              {(user?.displayName || user?.name)?.charAt(0)?.toUpperCase() ?? "A"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[14px] font-semibold text-[color:var(--ink)]">
                {user?.displayName || user?.name || "Admin"}
              </p>
              <p className="truncate text-[12px] font-medium text-[color:var(--ink-3)]">
                {user?.username ?? "admin"}
              </p>
            </div>
          </div>
          <Button variant="outline" className="w-full justify-start" onClick={handleSignOut}>
            <Logout size={18} color="currentColor" variant="Linear" />
            Sign out
          </Button>
        </div>
      </aside>

      {mobileOpen ? (
        <div
          className="fixed inset-0 z-30 bg-[color:var(--ink)]/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      ) : null}
    </>
  )
}
