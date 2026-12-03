'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** Categories are platform-owned in console-web. Legacy route redirects to services. */
export default function CategoriesPage() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/dashboard/clinic?tab=services')
  }, [router])
  return null
}
