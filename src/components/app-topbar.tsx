import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, Moon, Search, Sun, LogOut, X, QrCode, Camera, ShieldCheck, GraduationCap } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useApp } from "@/lib/app-context";
import { toast } from "sonner";
import { useState } from "react";

export function AppTopbar() {
  const { theme, toggleTheme, role, userName, userEmail, logout } = useApp();
  const nav = useNavigate();
  const [showMobileSearch, setShowMobileSearch] = useState(false);

  const initials = userName
    ? userName
        .split(" ")
        .map((s) => s[0])
        .slice(0, 2)
        .join("")
    : "U";

  const todayFormatted = new Date().toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-background/80 px-3 backdrop-blur-xl sm:px-6">
      {showMobileSearch ? (
        <div className="flex w-full items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            placeholder="Search classes, students, or reports..."
            className="h-9 flex-1 text-xs bg-muted/30"
            autoFocus
          />
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 shrink-0"
            onClick={() => setShowMobileSearch(false)}
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <>
          <SidebarTrigger />

          <div className="relative hidden max-w-sm flex-1 md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search classes, students, or reports..."
              className="h-9 pl-9 text-xs bg-muted/20 border-border/60 focus:bg-background"
            />
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-8 w-8"
              onClick={() => setShowMobileSearch(true)}
              aria-label="Open search"
            >
              <Search className="h-4 w-4" />
            </Button>

            {/* Date Indicator Pill */}
            <span className="hidden xl:inline-flex text-[11px] font-medium text-muted-foreground bg-muted/40 border border-border/60 px-2.5 py-1 rounded-full font-mono">
              {todayFormatted}
            </span>

            {/* Role Badge */}
            <Badge
              variant="outline"
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full ${
                role === "admin"
                  ? "bg-primary/10 text-primary border-primary/20"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
              }`}
            >
              {role === "admin" ? (
                <>
                  <ShieldCheck className="h-3 w-3" /> Staff Admin
                </>
              ) : (
                <>
                  <GraduationCap className="h-3 w-3" /> Student
                </>
              )}
            </Badge>

            {/* 1-Click Quick Action Button */}
            {role === "student" ? (
              <Link to="/app/attendance" className="hidden sm:inline-flex">
                <Button size="sm" className="h-8 gap-1.5 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs">
                  <QrCode className="h-3.5 w-3.5" /> My QR
                </Button>
              </Link>
            ) : (
              <Link to="/app/attendance" className="hidden sm:inline-flex">
                <Button size="sm" className="h-8 gap-1.5 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs">
                  <Camera className="h-3.5 w-3.5" /> Take Attendance
                </Button>
              </Link>
            )}

            {/* Theme Toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </Button>

            {/* Notifications */}
            <Link to="/app/notifications" className="relative">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-foreground"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
              </Button>
            </Link>

            {/* User Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-full p-0.5 hover:bg-accent focus:outline-none ring-offset-background transition-colors">
                  <Avatar className="h-8 w-8 border border-border/80">
                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 p-1.5">
                <DropdownMenuLabel className="p-2">
                  <div className="text-xs font-bold text-foreground truncate">{userName}</div>
                  <div className="text-[11px] text-muted-foreground font-mono truncate">{userEmail}</div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => nav({ to: "/app/profile" })}
                  className="text-xs cursor-pointer"
                >
                  My Profile
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => nav({ to: "/app/settings" })}
                  className="text-xs cursor-pointer"
                >
                  Account Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    toast.success("Signed out");
                    logout();
                  }}
                  className="text-xs text-destructive focus:text-destructive cursor-pointer font-medium"
                >
                  <LogOut className="mr-2 h-3.5 w-3.5" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </>
      )}
    </header>
  );
}
