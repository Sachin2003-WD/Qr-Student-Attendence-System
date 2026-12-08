import { createFileRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { AppTopbar } from "@/components/app-topbar";
import { api, getRoleFromToken, isTokenExpired } from "@/lib/api-client";
import { useApp } from "@/lib/app-context";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: "Workspace — Smart Attendance System" },
      { name: "description", content: "Your Smart Attendance workspace." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AppLayout,
});

function AppLayout() {
  const nav = useNavigate();
  const location = useLocation();
  const { setRole } = useApp();
  const [authStatus, setAuthStatus] = useState<"checking" | "authenticated" | "unauthenticated">("checking");

  useEffect(() => {
    let cancelled = false;

    const verify = async () => {
      const token = api.getToken();
      const decodedRole = getRoleFromToken(token);

      if (!token || !decodedRole || isTokenExpired(token)) {
        api.logout();
        if (!cancelled) {
          setAuthStatus("unauthenticated");
          nav({ to: "/login" });
        }
        return;
      }

      const result = await api.validateSession();
      if (cancelled) return;

      if (!result.valid) {
        api.logout();
        setAuthStatus("unauthenticated");
        nav({ to: "/login" });
        return;
      }

      setRole(result.role);
      setAuthStatus("authenticated");
    };

    verify();
    return () => {
      cancelled = true;
    };
  }, [location.pathname, nav]);

  if (authStatus === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
        <div className="space-y-2">
          <div className="text-sm font-semibold text-primary animate-pulse">Verifying Session…</div>
        </div>
      </div>
    );
  }

  if (authStatus === "unauthenticated") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
        <div className="space-y-2">
          <div className="text-base font-semibold">Authentication required</div>
          <div className="text-xs text-muted-foreground">Redirecting to sign in...</div>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <AppTopbar />
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
