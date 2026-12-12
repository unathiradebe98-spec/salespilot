import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  Bell,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Copy,
  Download,
  FileText,
  Filter,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  MoreHorizontal,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  UserRound,
  Users,
  Workflow,
  X,
  type LucideIcon,
} from "lucide-react";

export const appIcons = {
  dashboard: LayoutDashboard,
  contacts: Users,
  companies: Building2,
  deals: Target,
  quotes: FileText,
  products: Package,
  tasks: CheckCircle2,
  calendar: CalendarDays,
  email: Mail,
  automation: Workflow,
  reports: TrendingUp,
  settings: Settings,
  search: Search,
  add: Plus,
  notifications: Bell,
  filter: Filter,
  down: ChevronDown,
  left: ChevronLeft,
  right: ChevronRight,
  back: ArrowLeft,
  forward: ArrowRight,
  external: ArrowUpRight,
  close: X,
  menu: Menu,
  more: MoreHorizontal,
  help: CircleHelp,
  activity: Activity,
  clock: Clock3,
  document: FileText,
  download: Download,
  upload: Upload,
  success: Check,
  secure: ShieldCheck,
  sliders: SlidersHorizontal,
  decline: ArrowDownRight,
  user: UserRound,
  phone: Phone,
  logout: LogOut,
  collapse: PanelLeftClose,
  expand: PanelLeftOpen,
  undo: RotateCcw,
  note: MessageSquare,
  trash: Trash2,
  copy: Copy,
  printer: Printer,
  alert: AlertTriangle,
  sort: ArrowUpDown,
  refresh: RefreshCw,
} satisfies Record<string, LucideIcon>;

export type AppIconName = keyof typeof appIcons;

export function AppIcon({
  name,
  size = 18,
  strokeWidth = 1.8,
  className = "",
}: {
  name: AppIconName;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const Icon = appIcons[name];
  return (
    <Icon
      size={size}
      strokeWidth={strokeWidth}
      className={`shrink-0 ${className}`.trim()}
      aria-hidden="true"
    />
  );
}
