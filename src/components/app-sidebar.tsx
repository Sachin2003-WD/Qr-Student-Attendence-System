import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Calendar,
  Bell,
  User,
  Settings,
  Users,
  BarChart3,
  Building2,
  ShieldCheck,
  Sparkles,
  QrCode,
  FileCheck,
  Clock,
  Layers,
  FlaskConical,
  LogOut,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { useApp } from "@/lib/app-context";

type NavItem = {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
};

type NavSection = {
  label: string;
  items: NavItem[];
};

const studentSections: NavSection[] = [
  {
    label: "Main",
    items: [
      { title: "Dashboard", url: "/app/dashboard", icon: LayoutDashboard },
      { title: "My QR Code", url: "/app/attendance", icon: QrCode },
      { title: "Class Timetable", url: "/app/timetable", icon: Clock },
    ],
  },
  {
    label: "Academics",
    items: [
      { title: "Lab Attendance", url: "/app/labs", icon: FlaskConical },
      { title: "Academic Calendar", url: "/app/calendar", icon: Calendar },
      { title: "My Attendance Reports", url: "/app/reports", icon: BarChart3 },
    ],
  },
  {
    label: "Requests & Alerts",
    items: [
      { title: "Leave Applications", url: "/app/leaves", icon: FileCheck },
      { title: "Announcements", url: "/app/notifications", icon: Bell },
    ],
  },
  {
    label: "Account",
    items: [
      { title: "My Profile", url: "/app/profile", icon: User },
      { title: "Settings", url: "/app/settings", icon: Settings },
    ],
  },
];

const adminSections: NavSection[] = [
  {
    label: "Command Center",
    items: [
      { title: "Dashboard", url: "/app/dashboard", icon: LayoutDashboard },
      { title: "Take Attendance", url: "/app/attendance", icon: QrCode },
      { title: "Practical Labs", url: "/app/labs", icon: FlaskConical },
    ],
  },
  {
    label: "Academic Management",
    items: [
      { title: "Class Batches", url: "/app/batches", icon: Layers },
      { title: "Academic Departments", url: "/app/departments", icon: Building2 },
      { title: "Student Directory", url: "/app/students", icon: Users },
      { title: "Class Timetable", url: "/app/timetable", icon: Clock },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Leave Requests", url: "/app/leaves", icon: FileCheck },
      { title: "Official Reports", url: "/app/reports", icon: BarChart3 },
      { title: "System Admins", url: "/app/admins", icon: ShieldCheck },
      { title: "Announcements", url: "/app/notifications", icon: Bell },
    ],
  },
  {
    label: "Account",
    items: [
      { title: "Profile", url: "/app/profile", icon: User },
      { title: "Settings", url: "/app/settings", icon: Settings },
    ],
  },
];

export function AppSidebar() {
  const { role, logout } = useApp();
  const { setOpenMobile } = useSidebar();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isActive = (u: string) => pathname === u;

  const sections = role === "admin" ? adminSections : studentSections;
  const roleLabel = role === "admin" ? "Faculty Admin" : "Student Portal";

  const handleNavClick = () => {
    setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <Link
          to="/app/dashboard"
          onClick={handleNavClick}
          className="flex items-center gap-2.5 px-2 py-2"
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-chart-2 text-primary-foreground shadow-md">
            <Sparkles className="h-5 w-5" />
          </div>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <div className="truncate text-sm font-bold tracking-tight text-foreground">
              Attendrix
            </div>
            <div className="truncate text-[11px] font-medium text-muted-foreground">
              {roleLabel}
            </div>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-1.5 py-1">
        {sections.map((sec) => (
          <SidebarGroup key={sec.label} className="py-1">
            <SidebarGroupLabel className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80 px-2">
              {sec.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {sec.items.map((i) => (
                  <SidebarMenuItem key={i.url + i.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(i.url)}
                      tooltip={i.title}
                      className="text-xs font-medium h-8.5 rounded-lg"
                    >
                      <Link to={i.url} onClick={handleNavClick}>
                        <i.icon className="h-4 w-4 shrink-0" />
                        <span>{i.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-2.5 space-y-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={logout}
              tooltip="Sign out"
              className="text-xs font-medium h-8.5 rounded-lg text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>Sign out</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="group-data-[collapsible=icon]:hidden px-2 text-[11px] text-muted-foreground flex items-center justify-between">
          <span className="font-medium">Smart Attendance</span>
          <span className="font-mono text-[10px]">v2.0</span>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

