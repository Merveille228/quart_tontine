import {
  ArrowDown,
  ArrowUp,
  Bell,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Send,
  SlidersHorizontal,
  UsersRound,
} from 'lucide-react';

function LucideIcon({ icon: Icon, className = 'h-6 w-6', ...props }) {
  return <Icon className={className} aria-hidden="true" focusable="false" {...props}/>;
}

export function IconWeek(props) {
  return <LucideIcon icon={CalendarRange} {...props}/>;
}

export function IconCalendar(props) {
  return <LucideIcon icon={CalendarDays} {...props}/>;
}

export function IconMembers(props) {
  return <LucideIcon icon={UsersRound} {...props}/>;
}

export function IconAdmin(props) {
  return <LucideIcon icon={SlidersHorizontal} {...props}/>;
}

export function IconChevron({ direction, ...props }) {
  return <LucideIcon icon={direction === 'left' ? ChevronLeft : ChevronRight} className="h-5 w-5" {...props}/>;
}

export function IconUp() {
  return <LucideIcon icon={ArrowUp} className="h-5 w-5"/>;
}

export function IconDown() {
  return <LucideIcon icon={ArrowDown} className="h-5 w-5"/>;
}

export function IconBell(props) {
  return <LucideIcon icon={Bell} {...props}/>;
}

export function IconSend(props) {
  return <LucideIcon icon={Send} {...props}/>;
}
