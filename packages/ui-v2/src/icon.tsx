import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  Blend,
  Bold,
  BookOpen,
  Brain,
  Captions,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleHelp,
  Clapperboard,
  Clock,
  Code,
  Compass,
  Contrast,
  Copy,
  CreditCard,
  Download,
  Ellipsis,
  Eye,
  FileText,
  Film,
  Flame,
  Folder,
  GalleryHorizontalEnd,
  Globe,
  GripVertical,
  Heading1,
  History,
  House,
  Image,
  Images,
  Italic,
  Landmark,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Lightbulb,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Maximize2,
  Megaphone,
  MessageSquare,
  Mic,
  Minus,
  Monitor,
  Music,
  Package,
  Palette,
  PanelLeft,
  PanelRight,
  Paperclip,
  Pause,
  Pencil,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Scissors,
  Search,
  Settings,
  Shapes,
  ShieldCheck,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  SquareArrowRight,
  SquareSplitHorizontal,
  Star,
  Strikethrough,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  TrendingUp,
  Type,
  Undo2,
  Unlock,
  Upload,
  User,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  WandSparkles,
  X,
  Zap,
  ZoomIn,
} from "lucide-react"
import { cn } from "./lib/utils"
import type { LucideIcon } from "lucide-react"

export type IconName =
  | "house"
  | "folder"
  | "template"
  | "images"
  | "settings"
  | "search"
  | "plus"
  | "minus"
  | "x"
  | "check"
  | "chevron-down"
  | "chevron-up"
  | "chevron-right"
  | "chevron-left"
  | "arrow-down"
  | "arrow-left"
  | "arrow-right"
  | "arrow-up"
  | "sparkles"
  | "play"
  | "pause"
  | "skip-back"
  | "skip-forward"
  | "volume"
  | "volume-2"
  | "volume-x"
  | "maximize"
  | "scissors"
  | "trash"
  | "undo"
  | "redo"
  | "copy"
  | "ellipsis"
  | "film"
  | "flame"
  | "image"
  | "clapperboard"
  | "shapes"
  | "mic"
  | "music"
  | "captions"
  | "type"
  | "paperclip"
  | "link"
  | "clock"
  | "user"
  | "users"
  | "map-pin"
  | "package"
  | "file-text"
  | "download"
  | "upload"
  | "bell"
  | "brain"
  | "card"
  | "code"
  | "zap"
  | "lock"
  | "unlock"
  | "eye"
  | "refresh"
  | "refresh-cw"
  | "wand"
  | "wand-sparkles"
  | "sliders"
  | "smartphone"
  | "shield-check"
  | "strikethrough"
  | "heading-1"
  | "history"
  | "palette"
  | "panel"
  | "panel-left"
  | "panel-right"
  | "message"
  | "message-square"
  | "pencil"
  | "grip"
  | "grip-vertical"
  | "circle-check"
  | "circle-alert"
  | "circle-help"
  | "trending-up"
  | "loader"
  | "monitor"
  | "book-open"
  | "megaphone"
  | "lightbulb"
  | "landmark"
  | "layout-grid"
  | "globe"
  | "bold"
  | "italic"
  | "list"
  | "list-ordered"
  | "layers"
  | "video"
  | "star"
  | "compass"
  | "log-out"
  | "thumbs-up"
  | "thumbs-down"
  | "cut"
  | "blend"
  | "contrast"
  | "wipe"
  | "slide"
  | "zoom-in"

const ICON_MAP: Record<IconName, LucideIcon> = {
  house: House,
  folder: Folder,
  template: LayoutTemplate,
  images: Images,
  settings: Settings,
  search: Search,
  plus: Plus,
  minus: Minus,
  x: X,
  check: Check,
  "chevron-down": ChevronDown,
  "chevron-up": ChevronUp,
  "chevron-right": ChevronRight,
  "chevron-left": ChevronLeft,
  "arrow-down": ArrowDown,
  "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight,
  "arrow-up": ArrowUp,
  sparkles: Sparkles,
  play: Play,
  pause: Pause,
  "skip-back": SkipBack,
  "skip-forward": SkipForward,
  volume: Volume2,
  "volume-2": Volume2,
  "volume-x": VolumeX,
  maximize: Maximize2,
  scissors: Scissors,
  trash: Trash2,
  undo: Undo2,
  redo: Redo2,
  copy: Copy,
  ellipsis: Ellipsis,
  film: Film,
  flame: Flame,
  image: Image,
  clapperboard: Clapperboard,
  shapes: Shapes,
  mic: Mic,
  music: Music,
  captions: Captions,
  type: Type,
  paperclip: Paperclip,
  link: Link2,
  clock: Clock,
  user: User,
  users: Users,
  "map-pin": MapPin,
  package: Package,
  "file-text": FileText,
  download: Download,
  upload: Upload,
  bell: Bell,
  brain: Brain,
  card: CreditCard,
  code: Code,
  zap: Zap,
  lock: Lock,
  unlock: Unlock,
  eye: Eye,
  refresh: RefreshCw,
  "refresh-cw": RefreshCw,
  wand: Wand2,
  "wand-sparkles": WandSparkles,
  sliders: SlidersHorizontal,
  smartphone: Smartphone,
  "shield-check": ShieldCheck,
  strikethrough: Strikethrough,
  "heading-1": Heading1,
  history: History,
  palette: Palette,
  panel: PanelLeft,
  "panel-left": PanelLeft,
  "panel-right": PanelRight,
  message: MessageSquare,
  "message-square": MessageSquare,
  pencil: Pencil,
  grip: GripVertical,
  "grip-vertical": GripVertical,
  "circle-check": CheckCircle2,
  "circle-alert": AlertCircle,
  "circle-help": CircleHelp,
  "trending-up": TrendingUp,
  loader: Loader2,
  monitor: Monitor,
  "book-open": BookOpen,
  megaphone: Megaphone,
  lightbulb: Lightbulb,
  landmark: Landmark,
  "layout-grid": LayoutGrid,
  globe: Globe,
  bold: Bold,
  italic: Italic,
  list: List,
  "list-ordered": ListOrdered,
  layers: Layers,
  video: Video,
  star: Star,
  compass: Compass,
  "log-out": LogOut,
  "thumbs-up": ThumbsUp,
  "thumbs-down": ThumbsDown,
  cut: SquareSplitHorizontal,
  blend: Blend,
  contrast: Contrast,
  wipe: SquareArrowRight,
  slide: GalleryHorizontalEnd,
  "zoom-in": ZoomIn,
}

export const ALL_ICON_NAMES = Object.keys(ICON_MAP) as Array<IconName>

export interface IconProps {
  name: IconName
  size?: number
  className?: string
  strokeWidth?: number
}

export function Icon({
  name,
  size = 16,
  className,
  strokeWidth = 1.75,
}: IconProps) {
  const Component =
    (ICON_MAP as Partial<Record<IconName, LucideIcon>>)[name] ?? Sparkles
  return (
    <Component
      size={size}
      strokeWidth={strokeWidth}
      className={cn("shrink-0", name === "loader" && "animate-spin", className)}
    />
  )
}
