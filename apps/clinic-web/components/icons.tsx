'use client'

/**
 * Iconsax (iconsax.io) wrappers — use these instead of lucide-react.
 * Default variant: Linear. Pass className for Tailwind color via currentColor.
 */
import type { ComponentType, SVGProps } from 'react'
import {
  Activity,
  Add,
  ArrowDown2,
  ArrowLeft2,
  ArrowRight2,
  ArrowUp2,
  Briefcase,
  Building,
  Building4,
  Calendar,
  Calendar1,
  Call,
  Card,
  Category,
  Chart,
  Chart1,
  Chart21,
  Clock,
  CloseCircle,
  DocumentDownload,
  DocumentText,
  Edit2,
  Eye,
  FolderOpen,
  HambergerMenu,
  Health,
  Heart,
  Home2,
  Hospital,
  Location,
  Logout,
  Message,
  MessageQuestion,
  MessageText1,
  Money,
  More,
  Notification,
  People,
  Play,
  Profile2User,
  SearchNormal1,
  Send2,
  Setting2,
  Setting4,
  ShieldTick,
  Sms,
  Star1,
  Tag,
  TickCircle,
  Trash,
  User,
  ArrowRotateLeft,
  Filter,
} from 'iconsax-react'

type IconsaxVariant = 'Linear' | 'Outline' | 'Bold' | 'Bulk' | 'Broken' | 'TwoTone'

type IconProps = {
  className?: string
  size?: number | string
  color?: string
  variant?: IconsaxVariant
} & Omit<SVGProps<SVGSVGElement>, 'ref' | 'color'>

type IconsaxComponent = ComponentType<{
  size?: number | string
  color?: string
  variant?: IconsaxVariant
  className?: string
}>

function wrap(Icon: IconsaxComponent, defaultVariant: IconsaxVariant = 'Bold') {
  return function IconsaxIcon({
    className,
    size = 20,
    color = 'currentColor',
    variant = defaultVariant,
    ...rest
  }: IconProps) {
    return <Icon size={size} color={color} variant={variant} className={className} {...rest} />
  }
}

/* —— Core / nav —— */
export const IconHome = wrap(Home2)
export const IconDashboard = wrap(Category)
export const IconMenu = wrap(HambergerMenu)
export const IconSettings = wrap(Setting2)
export const IconSliders = wrap(Setting4)
export const IconFilter = wrap(Filter)
export const IconLogout = wrap(Logout)
export const IconHospital = wrap(Hospital)
export const IconBuilding = wrap(Building4)
export const IconBuildings = wrap(Building)
export const IconHealth = wrap(Health)
export const IconHeart = wrap(Heart)
export const IconActivity = wrap(Activity)
export const IconMessageQuestion = wrap(MessageQuestion)

/* —— People —— */
export const IconUser = wrap(User)
export const IconUsers = wrap(People)
export const IconProfile2User = wrap(Profile2User)
export const IconStethoscope = wrap(Health)

/* —— Actions —— */
export const IconPlus = wrap(Add)
export const IconX = wrap(CloseCircle)
export const IconCheck = wrap(TickCircle)
export const IconCheckCircle = wrap(TickCircle)
export const IconTrash = wrap(Trash)
export const IconEdit = wrap(Edit2)
export const IconEye = wrap(Eye)
export const IconPlay = wrap(Play)
export const IconBan = wrap(CloseCircle)
export const IconMoreVertical = wrap(More)
export const IconSearch = wrap(SearchNormal1)
export const IconSend = wrap(Send2)
export const IconUpload = wrap(DocumentText)

/* —— Domain —— */
export const IconCalendar = wrap(Calendar1)
export const IconCalendarClock = wrap(Calendar)
export const IconClock = wrap(Clock)
export const IconBriefcase = wrap(Briefcase)
export const IconFolderTree = wrap(FolderOpen)
export const IconCategory = wrap(Category)
export const IconTags = wrap(Category)
export const IconStar = wrap(Star1)
export const IconMessage = wrap(Message)
export const IconMessageSquare = wrap(MessageText1)
export const IconMessageText = wrap(MessageText1)
export const IconPhone = wrap(Call)
export const IconMail = wrap(Sms)
export const IconMapPin = wrap(Location)
export const IconMapPinned = wrap(Location)
export const IconDocument = wrap(DocumentText)
export const IconFileText = wrap(DocumentText)
export const IconBanknote = wrap(Money)
export const IconMoney = wrap(Money)
export const IconCreditCard = wrap(Card)
export const IconChart = wrap(Chart21)
export const IconChartBar = wrap(Chart1)
export const IconBarChart = wrap(Chart)
export const IconShield = wrap(ShieldTick)
export const IconGitBranch = wrap(Location)

/* —— Trends / arrows —— */
export const IconTrendingUp = wrap(ArrowUp2)
export const IconTrendingDown = wrap(ArrowDown2)
export function IconMinus({ className, size = 20, color = 'currentColor' }: IconProps) {
  const s = typeof size === 'number' ? size : Number(size) || 20
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none" className={className} aria-hidden>
      <path d="M6 12h12" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}
export const IconHouse = wrap(Home2)
export const IconChevronLeft = wrap(ArrowLeft2)
export const IconChevronRight = wrap(ArrowRight2)
export const IconChevronDown = wrap(ArrowDown2)
export const IconArrowRight = wrap(ArrowRight2)
export const IconArrowLeft = wrap(ArrowLeft2)
export const IconGlobe = wrap(Setting2)
export const IconBell = wrap(Notification)
export const IconDownload = wrap(DocumentDownload)
export const IconTag = wrap(Tag)

/* —— Loading —— */
export const IconLoader = wrap(ArrowRotateLeft)

/** Spinner-friendly loader (add `animate-spin` in className). */
export function IconLoader2({ className, size = 20, color = 'currentColor' }: IconProps) {
  return <ArrowRotateLeft size={size} color={color} variant="Linear" className={className} />
}

/* Lucide-compatible aliases (Iconsax under the hood) */
export {
  IconActivity as Activity,
  IconArrowLeft as ArrowLeft,
  IconArrowRight as ArrowRight,
  IconBan as Ban,
  IconBanknote as Banknote,
  IconBanknote as Wallet,
  IconBarChart as BarChart3,
  IconBriefcase as Briefcase,
  IconBuilding as Building2,
  IconCalendar as Calendar,
  IconCalendarClock as CalendarCheck,
  IconCalendarClock as CalendarClock,
  IconChartBar as BarChart2,
  IconCheck as Check,
  IconCheckCircle as CheckCircle2,
  IconBell as Bell,
  IconChevronDown as ChevronDown,
  IconChevronLeft as ChevronLeft,
  IconChevronRight as ChevronRight,
  IconDownload as Download,
  IconClock as Clock,
  IconCreditCard as CreditCard,
  IconDashboard as LayoutDashboard,
  IconDocument as Document,
  IconEdit as Edit,
  IconEdit as Pencil,
  IconEye as Eye,
  IconFileText as FileText,
  IconFilter as Filter,
  IconFolderTree as FolderTree,
  IconGitBranch as GitBranch,
  IconGlobe as Globe,
  IconHealth as Health,
  IconHeart as Heart,
  IconHome as Home,
  IconMessageQuestion as MessageQuestion,
  IconHouse as House,
  IconLoader2 as Loader2,
  IconLoader2 as RefreshCw,
  IconLogout as LogOut,
  IconMail as Mail,
  IconMail as Sms,
  IconMapPin as MapPin,
  IconMapPinned as MapPinned,
  IconMenu as Menu,
  IconMessage as MessageCircle,
  IconMessageSquare as MessageSquare,
  IconMessageText as MessageSquareText,
  IconMinus as Minus,
  IconMoney as DollarSign,
  IconMoreVertical as MoreVertical,
  IconPhone as Call,
  IconPhone as Phone,
  IconPlay as Play,
  IconPlus as Plus,
  IconProfile2User as UserCheck,
  IconSearch as Search,
  IconSend as Send,
  IconSettings as Settings,
  IconShield as Shield,
  IconSliders as SlidersHorizontal,
  IconStar as Star,
  IconStethoscope as Stethoscope,
  IconTag as Tag,
  IconTags as Tags,
  IconTrash as Trash2,
  IconTrendingDown as ArrowDownRight,
  IconTrendingDown as TrendingDown,
  IconTrendingUp as ArrowUpRight,
  IconTrendingUp as TrendingUp,
  IconUpload as Upload,
  IconUser as User,
  IconUsers as Users,
  IconX as X,
  IconX as XCircle,
}
