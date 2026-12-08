import { createFileRoute, Link } from "@tanstack/react-router";
import {
  QrCode,
  ArrowRight,
  ShieldCheck,
  BarChart3,
  FlaskConical,
  Camera,
  GraduationCap,
  Lock,
  Clock,
  CheckCircle2,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Attendrix — Smart QR Attendance Platform" },
      {
        name: "description",
        content: "Rotating QR code attendance, lab tracking, and batch analytics.",
      },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-primary/20 selection:text-primary">
      {/* TOP BAR */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary text-primary-foreground border border-primary/40 shadow-sm">
              <QrCode className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-black tracking-tight text-foreground">
                Attendrix
              </span>
              <span className="text-[10px] font-mono text-muted-foreground -mt-1">
                QR Attendance System
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-muted-foreground">
            <Link to="/about" className="hover:text-foreground transition-colors">
              About
            </Link>
            <Link to="/contact" className="hover:text-foreground transition-colors">
              Contact
            </Link>
            <Link to="/student-login" className="hover:text-foreground transition-colors">
              Student
            </Link>
            <Link to="/admin-login" className="hover:text-foreground transition-colors">
              Admin
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="outline" size="sm" className="text-xs font-semibold border-border cursor-pointer">
                Sign In
              </Button>
            </Link>
            <Link to="/register">
              <Button size="sm" className="text-xs font-bold gap-1.5 cursor-pointer">
                Register <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* ASYMMETRIC SPLIT HERO */}
      <main className="flex-1">
        <section className="border-b border-border bg-hero-gradient">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
            {/* Left: Brand & Portal Actions */}
            <div className="lg:col-span-7 space-y-6">
              <Badge
                variant="outline"
                className="gap-1.5 px-3 py-1 text-[11px] font-mono font-bold bg-card text-primary border-border rounded-full"
              >
                <Lock className="h-3 w-3 text-emerald-500" />
                5-Min Rotating UUID QR • Role-Verified JWT
              </Badge>

              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-foreground leading-[1.12]">
                Campus Attendance,{" "}
                <span className="text-primary">Verified in Seconds.</span>
              </h1>

              <p className="max-w-lg text-sm sm:text-base text-muted-foreground leading-relaxed">
                Session-bound QR scanning, practical lab check-ins, and instant batch reports for students and faculty.
              </p>

              <div className="flex flex-wrap gap-3 pt-1">
                <Link to="/student-login">
                  <Button size="lg" className="h-11 px-6 text-xs font-bold gap-2 cursor-pointer">
                    <GraduationCap className="h-4 w-4" />
                    Student Sign In
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                <Link to="/admin-login">
                  <Button
                    size="lg"
                    variant="outline"
                    className="h-11 px-6 text-xs font-bold gap-2 border-border bg-card hover:bg-muted cursor-pointer"
                  >
                    <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    Admin / Faculty Sign In
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Single-use QR tokens
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Batch enrollment check
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> PDF & Excel exports
                </span>
              </div>
            </div>

            {/* Right: Architectural Live Console Preview */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border-2 border-border bg-card shadow-lg overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/40">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    <span className="text-xs font-mono font-bold text-foreground">
                      LIVE SESSION PREVIEW
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground px-2 py-0.5 rounded border border-border bg-background">
                    TTL 05:00
                  </span>
                </div>

                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-background p-4">
                    <div className="space-y-1">
                      <div className="text-[11px] font-mono text-muted-foreground uppercase">
                        Active Batch
                      </div>
                      <div className="text-sm font-bold text-foreground">CS-2026-A • Sem 6</div>
                      <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-primary" /> Rotating Session Token
                      </div>
                    </div>
                    <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl border border-border bg-primary/10 text-primary">
                      <QrCode className="h-9 w-9" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    <div className="rounded-xl border border-border bg-background p-3">
                      <div className="text-lg font-black text-foreground">QR</div>
                      <div className="text-[11px] text-muted-foreground">UUID Token</div>
                    </div>
                    <div className="rounded-xl border border-border bg-background p-3">
                      <div className="text-lg font-black text-emerald-500">Labs</div>
                      <div className="text-[11px] text-muted-foreground">Terminals</div>
                    </div>
                    <div className="rounded-xl border border-border bg-background p-3">
                      <div className="text-lg font-black text-primary">Logs</div>
                      <div className="text-[11px] text-muted-foreground">PDF / CSV</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BENTO CAPABILITY STRIP */}
        <section className="border-b border-border bg-muted/20 py-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: Camera,
                title: "Optical QR Scan",
                label: "Instant camera verification",
              },
              {
                icon: Layers,
                title: "Batch & Section",
                label: "Enrollment-locked sessions",
              },
              {
                icon: FlaskConical,
                title: "Practical Labs",
                label: "Terminal & experiment logs",
              },
              {
                icon: BarChart3,
                title: "Live Analytics",
                label: "Department & export reports",
              },
            ].map((item) => (
              <div
                key={item.title}
                className="flex items-center gap-3.5 rounded-xl border border-border bg-card p-4"
              >
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-border bg-primary/10 text-primary">
                  <item.icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground">{item.title}</div>
                  <div className="text-xs text-muted-foreground">{item.label}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* PORTAL GATEWAY */}
        <section className="py-12 bg-background">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 grid md:grid-cols-2 gap-5">
            <div className="rounded-2xl border border-border bg-card p-6 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <GraduationCap className="h-4 w-4 text-primary" /> Student Workspace
                </div>
                <p className="text-xs text-muted-foreground">
                  Dynamic QR pass, attendance stats & lab records.
                </p>
              </div>
              <Link to="/student-register">
                <Button size="sm" variant="outline" className="text-xs font-bold border-border shrink-0 cursor-pointer">
                  Register
                </Button>
              </Link>
            </div>

            <div className="rounded-2xl border border-border bg-card p-6 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <ShieldCheck className="h-4 w-4 text-emerald-500" /> Admin & Faculty Workspace
                </div>
                <p className="text-xs text-muted-foreground">
                  Live QR scanner, batches, departments & reports.
                </p>
              </div>
              <Link to="/admin-register">
                <Button size="sm" variant="outline" className="text-xs font-bold border-border shrink-0 cursor-pointer">
                  Register
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="border-t border-border bg-card/50 py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 font-mono">
            <QrCode className="h-4 w-4 text-primary" />
            <span>© {new Date().getFullYear()} Attendrix</span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/about" className="hover:text-foreground transition-colors">
              About
            </Link>
            <Link to="/contact" className="hover:text-foreground transition-colors">
              Contact
            </Link>
            <Link to="/login" className="hover:text-foreground transition-colors">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
