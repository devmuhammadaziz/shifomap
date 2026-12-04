/**
 * Legacy barrel — keeps existing page imports working.
 * Prefer importing from `@/components/ui/*` for new code.
 */
export {
  Atmosphere,
  Avatar,
  Badge,
  StatusChip,
  type BookingStatus,
  Button,
  Card,
  GlassCard,
  EmptyState,
  ErrorState,
  OfflineBanner,
  HeroBanner,
  IconTile,
  Input,
  Select,
  SearchInput,
  ListRow,
  ListDivider,
  QuickActionTile,
  Sheet,
  Modal,
  ConfirmSheet,
  Skeleton,
  SkeletonCard,
  PageSkeleton,
  Table,
  TableRow,
  TableCell,
  TableToolbar,
  Pagination,
  UnderlineTabs,
  SegmentedControl,
  ToastProvider,
  useToast,
  PageHeader,
} from './ui/index'

import type { PropsWithChildren } from 'react'
import { EmptyState } from './ui/EmptyState'
import { PageSkeleton } from './ui/Skeleton'

/** @deprecated use EmptyState */
export function Empty({ text }: { text: string }) {
  return <EmptyState title={text} caption="" />
}

/** @deprecated use PageSkeleton / Skeleton */
export function Loading() {
  return <PageSkeleton />
}

/** @deprecated layout helper from early shell — no enter animation (boot/loading must paint immediately) */
export function Screen({ children, className = '' }: PropsWithChildren<{ className?: string }>) {
  return <div className={`sy-screen ${className}`}>{children}</div>
}
