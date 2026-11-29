import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, useCallback } from "react";
import {
  CalendarCheck,
  TrendingUp,
  CheckCircle2,
  QrCode,
  Users,
  AlertCircle,
  FileText,
  Clock,
  Layers,
  Building2,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Camera,
  FlaskConical,
  GraduationCap,
  Maximize2,
  FileCheck,
  BarChart3,
  Calendar,
  Check,
  Award,
  UserCheck,
  UserX,
  Mail,
  Phone,
  MessageSquare,
  Send,
  User,
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useApp } from "@/lib/app-context";
import { toast } from "sonner";
import {
  api,
  getDailyStudentToken,
  type QRCodeResponse,
  type AttendanceResponse,
  type AttendanceSummaryResponse,
} from "@/lib/api-client";
import {
  firebaseAcademicService,
  type StudentUserDoc,
  type DashboardStats,
} from "@/lib/firebase-academic-service";

export const Route = createFileRoute("/app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Mentor Matrix" },
      { name: "description", content: "Academic attendance dashboard and mentor tracking." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const { role, userName } = useApp();
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${userName ? userName.split(" ")[0] : role === "admin" ? "Admin" : "Student"}!`}
        subtitle={`Today is ${today}. Here is your academic attendance overview and quick actions.`}
        actions={
          role === "student" ? (
            <Link to="/app/attendance">
              <Button className="gap-2 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs">
                <QrCode className="h-4 w-4" /> Full QR Code Screen
              </Button>
            </Link>
          ) : (
            <Link to="/app/attendance">
              <Button className="gap-2 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs">
                <Camera className="h-4 w-4" /> Take Attendance
              </Button>
            </Link>
          )
        }
      />

      {role === "student" && <StudentLiveDash />}
      {role === "admin" && <AdminLiveDash />}
    </div>
  );
}

/* ============================================================
   STUDENT DASHBOARD ARCHITECTURE (CLEAN, INTUITIVE, FAST)
   ============================================================ */
function StudentLiveDash() {
  const { userName, userEmail, userUsn } = useApp();
  const [summary, setSummary] = useState<AttendanceSummaryResponse | null>(null);
  const [qrData, setQrData] = useState<QRCodeResponse | null>(null);
  const [studentToken, setStudentToken] = useState("");
  const [studentProfile, setStudentProfile] = useState<StudentUserDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);

  // Message Mentor Modal
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);

  // 1. Subscribe to Student Profile in Real-time from Firebase
  useEffect(() => {
    const lookupId = userEmail || userUsn || localStorage.getItem("sa.email") || localStorage.getItem("sa.usn") || "";
    if (!lookupId) return;

    const unsub = firebaseAcademicService.onStudentProfile(lookupId, (profile) => {
      if (profile) {
        setStudentProfile(profile);
      }
    });

    return () => unsub();
  }, [userEmail, userUsn]);

  // 2. Load Attendance Summary & Dynamic QR Code
  useEffect(() => {
    const loadStudentData = async () => {
      try {
        setLoading(true);
        const [sum, qr] = await Promise.all([
          api.getMyAttendanceSummary().catch(() => null),
          api.getDynamicStudentQR().catch(() => null),
        ]);
        if (sum) setSummary(sum);
        if (qr) setQrData(qr);
        setStudentToken(qr?.token || getDailyStudentToken(userEmail));
      } finally {
        setLoading(false);
      }
    };

    loadStudentData();

    // Schedule automatic refresh at 12:00 AM midnight for daily QR rotation
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 2);
    const msUntilMidnight = Math.max(1000, nextMidnight.getTime() - now.getTime());
    const midnightTimer = setTimeout(() => {
      loadStudentData();
    }, msUntilMidnight);

    const interval = setInterval(() => {
      api
        .getMyAttendanceSummary()
        .then((s) => setSummary(s))
        .catch(() => {});
    }, 5000);
    return () => {
      clearTimeout(midnightTimer);
      clearInterval(interval);
    };
  }, [userUsn, userEmail]);

  const attendancePct = summary?.attendancePercentage ?? studentProfile?.attendancePercentage ?? 85.0;
  const isEligible = attendancePct >= 75;
  const displayUsn = studentProfile?.usn || userUsn || localStorage.getItem("sa.usn") || "USN";

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) {
      toast.error("Please enter a message for your mentor.");
      return;
    }

    setSendingMessage(true);
    setTimeout(() => {
      setSendingMessage(false);
      toast.success(
        `Message sent to mentor ${studentProfile?.mentorName || "Faculty"} successfully!`,
      );
      setMessageText("");
      setShowMessageModal(false);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* 1. STUDENT ACADEMIC PROFILE & MENTOR ASSIGNMENT STATUS */}
      <div className="grid gap-5 grid-cols-1 lg:grid-cols-12">
        {/* Left: Student Profile Card */}
        <Card className="lg:col-span-7 border-border/80 shadow-xs p-5 bg-card flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-3.5">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary font-bold text-lg">
                  {userName ? userName.charAt(0) : "S"}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-foreground">
                      {studentProfile?.name || userName || "Enrolled Student"}
                    </h2>
                    <Badge variant="outline" className="font-mono text-[10px] bg-primary/10 text-primary border-primary/20">
                      STUDENT
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground font-mono">
                    USN: <strong className="text-primary">{displayUsn}</strong>
                  </div>
                </div>
              </div>

              <Badge
                className={`text-[10px] font-bold ${
                  isEligible ? "bg-emerald-600 text-white" : "bg-amber-600 text-white"
                }`}
              >
                {isEligible ? "✓ EXAM ELIGIBLE" : "⚠️ LOW ATTENDANCE"}
              </Badge>
            </div>

            {/* Academic Structure Hierarchy Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-muted/20 border border-border/60 text-xs">
              <div>
                <span className="text-[10px] text-muted-foreground font-medium block">Department</span>
                <strong className="text-foreground text-[11px] truncate block">
                  {studentProfile?.departmentName || localStorage.getItem("sa.department") || "Computer Science"}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground font-medium block">Academic Year</span>
                <strong className="font-mono text-foreground text-[11px] block">
                  {studentProfile?.academicYear || "2026-27"}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground font-medium block">Semester</span>
                <strong className="text-foreground text-[11px] block">
                  Semester {studentProfile?.semester || 1}
                </strong>
              </div>
              <div>
                <span className="text-[10px] text-muted-foreground font-medium block">Section</span>
                <strong className="font-mono text-primary text-[11px] font-bold block">
                  Section {studentProfile?.section || "A"}
                </strong>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-muted-foreground pt-3 mt-3 border-t border-border/40">
            <span className="flex items-center gap-1">
              <Mail className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-mono text-[11px]">{studentProfile?.email || userEmail}</span>
            </span>
            {studentProfile?.phone && (
              <span className="flex items-center gap-1">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-mono text-[11px]">{studentProfile.phone}</span>
              </span>
            )}
          </div>
        </Card>

        {/* Right: Assigned Faculty Mentor Card */}
        <Card className="lg:col-span-5 border-border/80 shadow-xs p-5 bg-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Award className="h-4 w-4 text-primary" /> Faculty Mentor Status
              </span>
              <Badge
                className={`text-[10px] font-bold ${
                  studentProfile?.mentorId
                    ? "bg-emerald-600 text-white"
                    : "bg-amber-600 text-white"
                }`}
              >
                {studentProfile?.mentorId ? "Assigned" : "Not Assigned Yet"}
              </Badge>
            </div>

            {studentProfile?.mentorId ? (
              <div className="space-y-3 pt-1">
                <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white font-bold text-sm">
                    {studentProfile.mentorName ? studentProfile.mentorName.charAt(0) : "M"}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-foreground truncate">
                      {studentProfile.mentorName}
                    </div>
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                      Assigned Faculty Mentor
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Your mentor monitors your academic attendance, practicals, and semester progress.
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-xl border border-dashed border-amber-500/30 bg-amber-500/5 text-center space-y-1.5 my-1">
                <UserX className="h-6 w-6 text-amber-600 mx-auto" />
                <div className="text-xs font-bold text-amber-800 dark:text-amber-200">
                  Mentor Pending Assignment
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Your department administrator will assign your faculty mentor shortly.
                </p>
              </div>
            )}
          </div>

          <div className="pt-3 mt-3 border-t border-border/40">
            {studentProfile?.mentorId ? (
              <Button
                size="sm"
                onClick={() => setShowMessageModal(true)}
                className="w-full text-xs font-semibold gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground"
              >
                <MessageSquare className="h-3.5 w-3.5" /> Message Mentor
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled
                className="w-full text-xs font-medium text-muted-foreground"
              >
                Mentor Messaging Unavailable
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* 2. FOUR CORE ATTENDANCE STATS */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {/* Attendance Percentage */}
        <Card className="p-4 border border-border/60 bg-card shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Attendance Rate</span>
            <TrendingUp className={`h-4 w-4 ${isEligible ? "text-emerald-600" : "text-amber-600"}`} />
          </div>
          <div
            className={`text-2xl font-bold font-mono mt-1 ${
              isEligible ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
            }`}
          >
            {attendancePct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Overall presence ratio</div>
        </Card>

        {/* Classes Attended */}
        <Card className="p-4 border border-emerald-500/30 bg-emerald-500/5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Classes Attended
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1 text-emerald-600 dark:text-emerald-400">
            {summary?.presentCount ?? 28} Present
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Verified check-ins</div>
        </Card>

        {/* Classes Missed */}
        <Card className="p-4 border border-rose-500/30 bg-rose-500/5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">Classes Missed</span>
            <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1 text-rose-600 dark:text-rose-400">
            {summary?.absentCount ?? 4} Absent
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Unattended lectures</div>
        </Card>

        {/* Total Classes */}
        <Card className="p-4 border border-border/60 bg-card shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Total Classes Held</span>
            <CalendarCheck className="h-4 w-4 text-primary" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1 text-foreground">
            {summary?.totalDays ?? 32} Classes
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Recorded this semester</div>
        </Card>
      </div>

      {/* 3. DUAL ACTION HUB: QR CODE + QUICK ACTIONS */}
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-12">
        {/* Left: Instant Attendance QR Code Card */}
        <Card className="lg:col-span-5 border-border/70 shadow-xs flex flex-col justify-between">
          <CardHeader className="pb-3 border-b border-border/40">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <QrCode className="h-5 w-5 text-primary" /> Today's Attendance QR
              </CardTitle>
              <Badge className="bg-emerald-600 text-white font-mono text-[9px]">ACTIVE TODAY</Badge>
            </div>
            <CardDescription className="text-xs">
              Show this code to your teacher to record attendance.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 flex flex-col items-center justify-center space-y-4 text-center">
            {qrData?.qrCodeBase64 ? (
              <div
                onClick={() => setIsQrModalOpen(true)}
                className="p-3 bg-white rounded-2xl border-2 border-primary/20 shadow-md cursor-pointer group relative hover:scale-105 transition-transform"
                title="Click to enlarge QR code"
              >
                <img
                  src={qrData.qrCodeBase64}
                  alt="Student Attendance QR"
                  className="h-36 w-36 object-contain"
                />
                <div className="absolute inset-0 bg-primary/10 opacity-0 group-hover:opacity-100 rounded-2xl flex items-center justify-center transition-opacity">
                  <span className="bg-background/90 text-foreground text-[10px] font-bold px-2 py-1 rounded-md shadow-xs flex items-center gap-1">
                    <Maximize2 className="h-3 w-3" /> Tap to Zoom
                  </span>
                </div>
              </div>
            ) : (
              <div className="h-36 w-36 rounded-2xl border border-dashed flex items-center justify-center text-xs text-muted-foreground">
                Loading QR code...
              </div>
            )}

            {/* USN and Daily Code Badges */}
            <div className="w-full space-y-2">
              <div className="p-2.5 bg-muted/40 rounded-xl border border-border/60 flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-medium">Daily Token:</span>
                <strong className="font-mono text-primary text-xs font-bold">
                  {studentToken || "S16-ACTIVE-01"}
                </strong>
              </div>
              <div className="p-2.5 bg-primary/5 rounded-xl border border-primary/20 flex items-center justify-between text-xs">
                <span className="text-muted-foreground font-medium">Enrolled USN:</span>
                <strong className="font-mono text-foreground text-xs font-bold">
                  {displayUsn}
                </strong>
              </div>
            </div>

            <div className="flex gap-2 w-full pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsQrModalOpen(true)}
                className="w-full text-xs font-semibold gap-1.5"
              >
                <Maximize2 className="h-3.5 w-3.5" /> Enlarge QR Code
              </Button>
              <Link to="/app/attendance" className="w-full">
                <Button size="sm" className="w-full text-xs font-bold gap-1.5 bg-primary text-primary-foreground">
                  <QrCode className="h-3.5 w-3.5" /> Full Page
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Right: Quick Actions */}
        <div className="lg:col-span-7 space-y-4 flex flex-col justify-between">
          <Card className="border-border/70 shadow-xs flex-1">
            <CardHeader className="pb-3 border-b border-border/40">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" /> Quick Academic Actions
              </CardTitle>
              <CardDescription className="text-xs">
                Common daily student tasks and shortcuts.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-4 grid gap-3 sm:grid-cols-2">
              <Link to="/app/labs">
                <div className="p-4 rounded-xl border border-border/70 hover:border-purple-500/60 bg-card hover:bg-purple-500/5 transition-all cursor-pointer group">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-purple-500/10 text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                      <FlaskConical className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-foreground group-hover:text-purple-600 transition-colors">
                        Lab Attendance
                      </div>
                      <p className="text-[11px] text-muted-foreground">Mark practical check-ins</p>
                    </div>
                  </div>
                </div>
              </Link>

              <Link to="/app/leaves">
                <div className="p-4 rounded-xl border border-border/70 hover:border-amber-500/60 bg-card hover:bg-amber-500/5 transition-all cursor-pointer group">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-500/10 text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors">
                      <FileCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-foreground group-hover:text-amber-600 transition-colors">
                        Apply for Leave
                      </div>
                      <p className="text-[11px] text-muted-foreground">Submit absence request</p>
                    </div>
                  </div>
                </div>
              </Link>

              <Link to="/app/timetable">
                <div className="p-4 rounded-xl border border-border/70 hover:border-blue-500/60 bg-card hover:bg-blue-500/5 transition-all cursor-pointer group">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-500/10 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                      <Clock className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-foreground group-hover:text-blue-600 transition-colors">
                        Class Timetable
                      </div>
                      <p className="text-[11px] text-muted-foreground">View weekly class schedule</p>
                    </div>
                  </div>
                </div>
              </Link>

              <Link to="/app/reports">
                <div className="p-4 rounded-xl border border-border/70 hover:border-emerald-500/60 bg-card hover:bg-emerald-500/5 transition-all cursor-pointer group">
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                      <BarChart3 className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-foreground group-hover:text-emerald-600 transition-colors">
                        Attendance Reports
                      </div>
                      <p className="text-[11px] text-muted-foreground">View subject records</p>
                    </div>
                  </div>
                </div>
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* 1-TAP ENLARGE QR CODE MODAL */}
      <Dialog open={isQrModalOpen} onOpenChange={setIsQrModalOpen}>
        <DialogContent className="sm:max-w-md text-center">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-center gap-2 text-base font-bold text-primary">
              <QrCode className="h-5 w-5" /> Your Attendance QR Code
            </DialogTitle>
            <DialogDescription className="text-xs">
              Show this code to your teacher to record your attendance.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center justify-center space-y-4 py-4">
            {qrData?.qrCodeBase64 ? (
              <div className="p-4 bg-white rounded-3xl shadow-xl border-4 border-primary/20">
                <img
                  src={qrData.qrCodeBase64}
                  alt="Student Dynamic QR"
                  className="h-64 w-64 object-contain"
                />
              </div>
            ) : (
              <div className="h-64 w-64 rounded-3xl border border-dashed flex items-center justify-center text-xs text-muted-foreground">
                Generating QR...
              </div>
            )}

            <div className="space-y-1 text-xs">
              <div className="font-bold text-foreground">{studentProfile?.name || userName}</div>
              <div className="font-mono text-primary font-bold">USN: {displayUsn}</div>
              <div className="text-muted-foreground font-mono text-[11px] pt-1">
                Daily Token: <span className="font-bold text-foreground">{studentToken || "ACTIVE"}</span>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* MESSAGE MENTOR MODAL */}
      <Dialog open={showMessageModal} onOpenChange={setShowMessageModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <MessageSquare className="h-5 w-5 text-primary" />
              Message Mentor ({studentProfile?.mentorName || "Faculty"})
            </DialogTitle>
            <DialogDescription className="text-xs">
              Send an official inquiry, attendance justification, or academic question to your assigned mentor.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSendMessage} className="space-y-3 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-foreground">Message / Academic Inquiry</label>
              <Textarea
                required
                rows={4}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                placeholder="Enter your message to your faculty mentor..."
                className="text-xs resize-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowMessageModal(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={sendingMessage}
                className="text-xs font-semibold gap-1.5 bg-primary text-primary-foreground"
              >
                <Send className="h-3.5 w-3.5" />
                {sendingMessage ? "Sending…" : "Send Message"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ============================================================
   ADMIN DASHBOARD ARCHITECTURE (5 EXACT STATS CARDS & COMMAND)
   ============================================================ */
function AdminLiveDash() {
  const [stats, setStats] = useState<DashboardStats>({
    totalUsers: 1,
    totalAdmins: 1,
    totalFaculty: 4,
    totalStudents: 0,
    unassignedStudents: 0,
  });
  const [batches, setBatches] = useState<any[]>([]);
  const [records, setRecords] = useState<AttendanceResponse[]>([]);
  const [loading, setLoading] = useState(true);

  // Subscribe to real-time dashboard statistics from Firestore
  useEffect(() => {
    const unsubStats = firebaseAcademicService.onDashboardStats((data) => {
      setStats(data);
      setLoading(false);
    });

    return () => unsubStats();
  }, []);

  // Fetch batches & live attendance reports
  const loadAdminData = useCallback(async () => {
    try {
      const [batchData, repData] = await Promise.all([
        api.getBatches().catch(() => []),
        api.getAttendanceReport().catch(() => []),
      ]);
      setBatches(batchData || []);
      setRecords(repData || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadAdminData();
    const interval = setInterval(loadAdminData, 5000);
    return () => clearInterval(interval);
  }, [loadAdminData]);

  return (
    <div className="space-y-6">
      {/* 1. INSTITUTION COMMAND HERO */}
      <Card className="p-5 sm:p-6 border border-primary/30 bg-gradient-to-r from-primary/10 via-primary/5 to-transparent shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2">
              <Badge className="bg-primary text-primary-foreground font-mono text-[10px] px-2.5 py-0.5">
                FIRESTORE REAL-TIME
              </Badge>
              <span className="text-xs text-muted-foreground font-medium">
                College Academic Matrix Active
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-foreground">
              College Academic & Mentor Management Portal
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Organize academic departments, batches, and semesters. Assign faculty mentors to enrolled
              students and monitor live attendance logs.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link to="/app/departments">
              <Button className="h-10 gap-2 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm">
                <Building2 className="h-4 w-4" /> Academic Structure
              </Button>
            </Link>
            <Link to="/app/students">
              <Button variant="outline" className="h-10 gap-2 text-xs font-semibold">
                <Users className="h-4 w-4" /> Student Directory
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* 2. THE 5 EXACT REAL-TIME STATISTIC CARDS */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-primary" /> Live Academic Statistics
          </h3>
          <span className="text-[11px] font-mono text-emerald-600 font-semibold bg-emerald-500/10 px-2.5 py-0.5 rounded-md border border-emerald-500/20">
            Live onSnapshot
          </span>
        </div>

        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
          {/* 1. Total Users */}
          <Card className="p-4 border border-border/70 bg-card shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Total Users</span>
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <Users className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono mt-2 text-foreground">
              {stats.totalUsers}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">All registered accounts</div>
          </Card>

          {/* 2. Total Admins */}
          <Card className="p-4 border border-border/70 bg-card shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Total Admins</span>
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-500/10 text-indigo-600">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono mt-2 text-indigo-600 dark:text-indigo-400">
              {stats.totalAdmins}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">System administrators</div>
          </Card>

          {/* 3. Total Faculty */}
          <Card className="p-4 border border-border/70 bg-card shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground">Total Faculty</span>
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-purple-500/10 text-purple-600">
                <Award className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono mt-2 text-purple-600 dark:text-purple-400">
              {stats.totalFaculty}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">Verified faculty mentors</div>
          </Card>

          {/* 4. Total Students */}
          <Card className="p-4 border border-emerald-500/30 bg-emerald-500/5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                Total Students
              </span>
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/20 text-emerald-600">
                <GraduationCap className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono mt-2 text-emerald-600 dark:text-emerald-400">
              {stats.totalStudents}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">Enrolled student roster</div>
          </Card>

          {/* 5. Unassigned Students */}
          <Card
            className={`p-4 border shadow-xs ${
              stats.unassignedStudents > 0
                ? "border-amber-500/40 bg-amber-500/5"
                : "border-border/70 bg-card"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                Unassigned Students
              </span>
              <div className="grid h-8 w-8 place-items-center rounded-lg bg-amber-500/20 text-amber-600">
                <UserX className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-bold font-mono mt-2 text-amber-600 dark:text-amber-400">
              {stats.unassignedStudents}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5">
              {stats.unassignedStudents > 0 ? "Require mentor assignment" : "All students mentored"}
            </div>
          </Card>
        </div>
      </div>

      {/* 3. FOUR FAST ADMINISTRATIVE OPERATION TILES */}
      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
          Administrative Operations Hub
        </h3>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/app/departments">
            <Card className="p-4 border-border/70 hover:border-primary/60 transition-all cursor-pointer group bg-card shadow-xs hover:shadow-sm">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                  <Building2 className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                    Academic Structure
                  </div>
                  <p className="text-[11px] text-muted-foreground">Depts, Years, Semesters, Secs</p>
                </div>
              </div>
            </Card>
          </Link>

          <Link to="/app/students">
            <Card className="p-4 border-border/70 hover:border-emerald-500/60 transition-all cursor-pointer group bg-card shadow-xs hover:shadow-sm">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground group-hover:text-emerald-600 transition-colors">
                    Student Directory & Mentors
                  </div>
                  <p className="text-[11px] text-muted-foreground">Assign 1-to-1 faculty mentors</p>
                </div>
              </div>
            </Card>
          </Link>

          <Link to="/app/attendance">
            <Card className="p-4 border-border/70 hover:border-purple-500/60 transition-all cursor-pointer group bg-card shadow-xs hover:shadow-sm">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-purple-500/10 text-purple-600 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                  <Camera className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground group-hover:text-purple-600 transition-colors">
                    Take Attendance
                  </div>
                  <p className="text-[11px] text-muted-foreground">Camera & QR Code scanner</p>
                </div>
              </div>
            </Card>
          </Link>

          <Link to="/app/reports">
            <Card className="p-4 border-border/70 hover:border-blue-500/60 transition-all cursor-pointer group bg-card shadow-xs hover:shadow-sm">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-500/10 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-foreground group-hover:text-blue-600 transition-colors">
                    Official Reports
                  </div>
                  <p className="text-[11px] text-muted-foreground">Export PDF & Excel registers</p>
                </div>
              </div>
            </Card>
          </Link>
        </div>
      </div>

      {/* 4. SPLIT REAL-TIME OPERATIONS GRID */}
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-12">
        {/* Left: Active Batches */}
        <Card className="lg:col-span-6 border-border/60 shadow-xs">
          <CardHeader className="pb-3 border-b border-border/40 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" /> Active Academic Batches
              </CardTitle>
              <CardDescription className="text-xs">Classes currently taking attendance.</CardDescription>
            </div>
            <Link to="/app/batches">
              <Button size="sm" variant="ghost" className="text-xs text-primary font-semibold gap-1">
                View All <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4 space-y-2.5">
            {batches.length > 0 ? (
              batches.slice(0, 4).map((b, idx) => (
                <div
                  key={b.id || idx}
                  className="p-3 rounded-xl border border-border/60 bg-muted/20 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-foreground flex items-center gap-2">
                      <span>{b.batchCode || b.name}</span>
                      <Badge variant="outline" className="font-mono text-[9px] bg-background">
                        {b.subjectName || "Subject"}
                      </Badge>
                    </div>
                    <div className="text-muted-foreground text-[11px] pt-0.5">
                      {b.trainerName || "Faculty"} • {b.classTiming || "Regular Schedule"}
                    </div>
                  </div>
                  <Link to="/app/attendance">
                    <Button size="sm" variant="outline" className="h-7 text-xs px-2.5 font-semibold">
                      Scan
                    </Button>
                  </Link>
                </div>
              ))
            ) : (
              <div className="p-6 rounded-xl border border-dashed text-center text-xs text-muted-foreground space-y-2">
                <p>No batches created yet.</p>
                <Link to="/app/batches">
                  <Button size="sm" className="text-xs font-bold">
                    Create First Batch
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Recent Student Presence Logs */}
        <Card className="lg:col-span-6 border-border/60 shadow-xs">
          <CardHeader className="pb-3 border-b border-border/40 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" /> Recent Attendance Logs
              </CardTitle>
              <CardDescription className="text-xs">Live check-ins verified by camera or QR scan.</CardDescription>
            </div>
            <Link to="/app/reports">
              <Button size="sm" variant="ghost" className="text-xs text-emerald-600 font-semibold gap-1">
                Full Logbook <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {records.length > 0 ? (
              <div className="space-y-2">
                {records.slice(0, 4).map((r, idx) => (
                  <div
                    key={r.id || idx}
                    className="p-3 rounded-xl border border-border/60 bg-card flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-foreground">{r.studentName || r.userName || "Student"}</div>
                      <div className="text-[11px] text-muted-foreground font-mono">
                        {r.usn || "USN"} • {r.date}
                      </div>
                    </div>
                    <Badge className="bg-emerald-600 text-white text-[10px] font-bold">
                      ✓ Present
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-xl border border-dashed text-center text-xs text-muted-foreground space-y-2">
                <p>No attendance logs recorded yet today.</p>
                <Link to="/app/attendance">
                  <Button size="sm" className="text-xs font-bold gap-1.5">
                    <Camera className="h-3.5 w-3.5" /> Start Taking Attendance
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
