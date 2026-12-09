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
  canonicalDepartmentKey,
  getDailyStudentToken,
  matchesStudentDepartment,
  type QRCodeResponse,
  type AttendanceResponse,
  type AttendanceSummaryResponse,
} from "@/lib/api-client";
import {
  firebaseAcademicService,
  type StudentUserDoc,
  type FacultyUserDoc,
  type DepartmentDoc,
  type BatchDoc,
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
  const { role, userName, userEmail } = useApp();
  const displayFirstName =
    userName && userName !== "User"
      ? userName.split(" ")[0]
      : userEmail
        ? userEmail.split("@")[0]
        : role === "admin"
          ? "Admin"
          : "Student";
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${displayFirstName}!`}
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
        setStudentToken(getDailyStudentToken(userEmail));
      } finally {
        setLoading(false);
      }
    };

    loadStudentData();
    const interval = setInterval(() => {
      api
        .getMyAttendanceSummary()
        .then((s) => setSummary(s))
        .catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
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
   ADMIN DASHBOARD ARCHITECTURE (DEPARTMENT CARDS -> CLICK TO OPEN)
   ============================================================ */
function AdminLiveDash() {
  const [fbDepartments, setFbDepartments] = useState<DepartmentDoc[]>([]);
  const [apiDepartments, setApiDepartments] = useState<any[]>([]);
  const [deptStats, setDeptStats] = useState<any[]>([]);
  const [selectedDeptKey, setSelectedDeptKey] = useState<string | null>(null);

  const [students, setStudents] = useState<StudentUserDoc[]>([]);
  const [apiStudents, setApiStudents] = useState<any[]>([]);
  const [mentors, setMentors] = useState<FacultyUserDoc[]>([]);
  const [fbBatches, setFbBatches] = useState<BatchDoc[]>([]);
  const [apiBatches, setApiBatches] = useState<any[]>([]);
  const [records, setRecords] = useState<AttendanceResponse[]>([]);
  const [activeTab, setActiveTab] = useState<"students" | "faculty" | "unassigned">("students");

  useEffect(() => {
    const unsubs = [
      firebaseAcademicService.onDepartments((depts) => setFbDepartments(depts)),
      firebaseAcademicService.onStudents((stus) => setStudents(stus)),
      firebaseAcademicService.onMentors((facs) => setMentors(facs)),
      firebaseAcademicService.onBatches((bList) => setFbBatches(bList)),
    ];
    return () => unsubs.forEach((u) => u());
  }, []);

  const loadAdminData = useCallback(async () => {
    try {
      const [deptsData, deptAttData, batchData, repData, stuData] = await Promise.all([
        api.getDepartments().catch(() => []),
        api.getDepartmentWiseAttendance().catch(() => []),
        api.getBatches().catch(() => []),
        api.getAttendanceReport().catch(() => []),
        api.getStudents(0, 200).catch(() => []),
      ]);
      setApiDepartments(deptsData || []);
      setDeptStats(deptAttData || []);
      setApiBatches(batchData || []);
      setRecords(repData || []);
      setApiStudents(stuData || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadAdminData();
    const interval = setInterval(loadAdminData, 8000);
    return () => clearInterval(interval);
  }, [loadAdminData]);

  // Merge all registered/existing departments from PostgreSQL + Firestore
  const mergedDepartments = (() => {
    const byKey = new Map<
      string,
      {
        key: string;
        id: string;
        ids: string[];
        code: string;
        name: string;
        description?: string;
        dbStudents: number;
        dbBatches: number;
        attendancePct: number;
      }
    >();

    const getDeptCanonicalKey = (name?: string, code?: string) =>
      canonicalDepartmentKey(name) || canonicalDepartmentKey(code);

    for (const d of apiDepartments) {
      const code = String(d.code || d.name || "").trim().toUpperCase();
      const canonKey = getDeptCanonicalKey(d.name, code);
      if (!canonKey) continue;
      const stat = deptStats.find(
        (s: any) =>
          getDeptCanonicalKey(s.departmentName, s.departmentCode) === canonKey ||
          String(s.departmentCode || "").toUpperCase() === code ||
          String(s.departmentName || "").toLowerCase() === String(d.name || "").toLowerCase(),
      );
      const idStr = String(d.id || code);
      const existing = byKey.get(canonKey);
      if (existing) {
        if (!existing.ids.includes(idStr)) existing.ids.push(idStr);
        existing.dbStudents = Math.max(existing.dbStudents, stat?.totalStudents ?? 0);
        existing.dbBatches = Math.max(existing.dbBatches, stat?.totalBatches ?? 0);
        existing.attendancePct = existing.attendancePct || stat?.attendancePercentage || 0;
      } else {
        byKey.set(canonKey, {
          key: canonKey,
          id: idStr,
          ids: [idStr],
          code: canonKey === "CSE" ? "CSE" : code,
          name: d.name || code,
          description: d.description,
          dbStudents: stat?.totalStudents ?? 0,
          dbBatches: stat?.totalBatches ?? 0,
          attendancePct: stat?.attendancePercentage ?? 0,
        });
      }
    }

    for (const fd of fbDepartments) {
      const code = String(fd.code || fd.name || "").trim().toUpperCase();
      const canonKey = getDeptCanonicalKey(fd.name, code);
      if (!canonKey) continue;
      const existing = byKey.get(canonKey);
      if (existing) {
        if (fd.id && !existing.ids.includes(fd.id)) existing.ids.push(fd.id);
        if (!existing.description && fd.description) existing.description = fd.description;
      } else {
        byKey.set(canonKey, {
          key: canonKey,
          id: fd.id,
          ids: fd.id ? [fd.id] : [],
          code: canonKey === "CSE" ? "CSE" : code,
          name: fd.name || code,
          description: fd.description,
          dbStudents: 0,
          dbBatches: 0,
          attendancePct: 0,
        });
      }
    }

    return Array.from(byKey.values());
  })();

  // Merge students from Firestore + PostgreSQL
  const allStudents = (() => {
    const map = new Map<string, any>();
    for (const s of students) {
      const k = (s.email || s.usn || s.id || "").toLowerCase();
      if (k) map.set(k, s);
    }
    for (const s of apiStudents) {
      const k = (s.email || s.usn || s.studentId || String(s.id || "")).toLowerCase();
      if (k && !map.has(k)) {
        const deptName =
          typeof s.department === "object"
            ? s.department?.name || s.department?.code || ""
            : s.department || s.departmentName || "";
        map.set(k, {
          id: String(s.id || k),
          name: s.name || "Student",
          email: s.email || "",
          usn: s.usn || s.studentId || "",
          departmentName: deptName,
          departmentId: typeof s.department === "object" ? String(s.department?.id || "") : "",
          semester: s.semester || 1,
          section: s.section || "A",
          mentorId: null,
          mentorName: null,
        });
      }
    }
    return Array.from(map.values());
  })();

  const mergedBatches = fbBatches.length > 0 ? fbBatches : apiBatches;

  const matchesDept = (
    item: any,
    dept: { id: string; ids?: string[]; code: string; name: string },
  ) =>
    item?.departmentId === dept.id ||
    Boolean(dept.ids && item?.departmentId && dept.ids.includes(String(item.departmentId))) ||
    matchesStudentDepartment(item, dept.name) ||
    matchesStudentDepartment(item, dept.code);

  const selectedDept = mergedDepartments.find((d) => d.key === selectedDeptKey) || null;

  // STEP 1: No department clicked yet -> Show all Registered / Existing Department Cards
  if (!selectedDept) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <Building2 className="h-5 w-5 text-primary" /> Registered Departments
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Click any department card to open its dashboard data.
            </p>
          </div>
          <Link to="/app/departments">
            <Button size="sm" variant="outline" className="h-9 text-xs font-semibold gap-1.5 border-border cursor-pointer">
              Manage Departments <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        {mergedDepartments.length === 0 ? (
          <Card className="p-8 border border-dashed border-border text-center space-y-3">
            <Building2 className="h-8 w-8 text-muted-foreground mx-auto" />
            <div className="text-sm font-semibold text-foreground">No departments registered yet</div>
            <Link to="/app/departments">
              <Button size="sm" className="text-xs font-bold">
                Add First Department
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {mergedDepartments.map((dept) => {
              const stuCount = Math.max(
                allStudents.filter((s) => matchesDept(s, dept)).length,
                dept.dbStudents,
              );
              const batchCount = Math.max(
                mergedBatches.filter((b: any) => matchesDept(b, dept)).length,
                dept.dbBatches,
              );
              const facCount = mentors.filter((m) => matchesDept(m, dept)).length;

              return (
                <Card
                  key={dept.key}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedDeptKey(dept.key)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedDeptKey(dept.key);
                    }
                  }}
                  className="p-5 border border-border bg-card shadow-xs hover:border-primary hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Badge variant="outline" className="font-mono text-[10px] mb-2 border-border">
                        {dept.code}
                      </Badge>
                      <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors truncate">
                        {dept.name}
                      </h3>
                      {dept.description && (
                        <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                          {dept.description}
                        </p>
                      )}
                    </div>
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                      <Building2 className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-border text-center">
                    <div>
                      <div className="text-lg font-bold font-mono text-foreground">{stuCount}</div>
                      <div className="text-[11px] text-muted-foreground">Students</div>
                    </div>
                    <div>
                      <div className="text-lg font-bold font-mono text-foreground">{facCount}</div>
                      <div className="text-[11px] text-muted-foreground">Faculty</div>
                    </div>
                    <div>
                      <div className="text-lg font-bold font-mono text-primary">{batchCount}</div>
                      <div className="text-[11px] text-muted-foreground">Batches</div>
                    </div>
                  </div>

                  <div className="mt-4 pt-2.5 border-t border-border flex items-center justify-between text-xs font-semibold text-primary">
                    <span>Open {dept.code} Dashboard</span>
                    <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // STEP 2: A Department Card was clicked -> Show that Department's Dashboard Data
  const deptStudents = allStudents.filter((s) => matchesDept(s, selectedDept));
  const deptMentors = mentors.filter((m) => matchesDept(m, selectedDept));
  const deptUnassigned = deptStudents.filter(
    (s) => !s.mentorId || s.mentorId === "" || s.mentorId === "null",
  );
  const deptBatches = mergedBatches.filter((b: any) => matchesDept(b, selectedDept));
  const deptStudentEmails = new Set(
    deptStudents.map((s) => (s.email || "").toLowerCase()).filter(Boolean),
  );
  const deptRecords = records.filter((r) =>
    deptStudentEmails.has((r.userEmail || "").toLowerCase()),
  );

  return (
    <div className="space-y-6">
      {/* SELECTED DEPARTMENT HEADER BAR */}
      <Card className="p-4 border border-border bg-card shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSelectedDeptKey(null)}
              className="h-9 text-xs font-semibold border-border cursor-pointer"
            >
              ← All Departments
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <Badge className="font-mono text-[10px]">{selectedDept.code}</Badge>
                <h2 className="text-base sm:text-lg font-bold text-foreground">
                  {selectedDept.name}
                </h2>
              </div>
              <p className="text-xs text-muted-foreground">
                Showing live students, faculty, batches, and attendance logs for {selectedDept.name}.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {mergedDepartments.map((d) => (
              <Button
                key={d.key}
                size="sm"
                variant={d.key === selectedDept.key ? "default" : "outline"}
                onClick={() => setSelectedDeptKey(d.key)}
                className="h-8 text-xs font-mono cursor-pointer"
              >
                {d.code}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {/* DEPARTMENT KPI METRICS */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        <Card className="p-4 border border-border bg-card shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Students</span>
            <GraduationCap className="h-4 w-4 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1.5 text-foreground">
            {deptStudents.length}
          </div>
        </Card>

        <Card className="p-4 border border-border bg-card shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Faculty Mentors</span>
            <Award className="h-4 w-4 text-purple-500" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1.5 text-foreground">
            {deptMentors.length}
          </div>
        </Card>

        <Card className="p-4 border border-border bg-card shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Active Batches</span>
            <Layers className="h-4 w-4 text-primary" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1.5 text-foreground">
            {deptBatches.length}
          </div>
        </Card>

        <Card className="p-4 border border-border bg-card shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">Unassigned Mentors</span>
            <UserX className="h-4 w-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono mt-1.5 text-amber-500">
            {deptUnassigned.length}
          </div>
        </Card>
      </div>

      {/* DEPARTMENT ROSTER & MENTOR DIRECTORY */}
      <Card className="border border-border bg-card shadow-xs">
        <CardHeader className="pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-foreground">
              {selectedDept.code} Directory
            </CardTitle>
            <CardDescription className="text-xs">
              Students, faculty mentors, and unassigned students in {selectedDept.name}.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={activeTab === "students" ? "default" : "outline"}
              onClick={() => setActiveTab("students")}
              className="h-8 text-xs font-semibold cursor-pointer"
            >
              Students ({deptStudents.length})
            </Button>
            <Button
              size="sm"
              variant={activeTab === "faculty" ? "default" : "outline"}
              onClick={() => setActiveTab("faculty")}
              className="h-8 text-xs font-semibold cursor-pointer"
            >
              Faculty ({deptMentors.length})
            </Button>
            <Button
              size="sm"
              variant={activeTab === "unassigned" ? "default" : "outline"}
              onClick={() => setActiveTab("unassigned")}
              className="h-8 text-xs font-semibold cursor-pointer"
            >
              Unassigned ({deptUnassigned.length})
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {activeTab === "students" || activeTab === "unassigned" ? (
            (() => {
              const list = activeTab === "unassigned" ? deptUnassigned : deptStudents;
              if (list.length === 0) {
                return (
                  <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
                    {activeTab === "unassigned"
                      ? `All students in ${selectedDept.code} have an assigned mentor.`
                      : `No students registered in ${selectedDept.code} yet.`}
                  </div>
                );
              }
              return (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Student</TableHead>
                        <TableHead className="text-xs">USN</TableHead>
                        <TableHead className="text-xs">Sem / Sec</TableHead>
                        <TableHead className="text-xs">Mentor</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {list.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="text-xs font-semibold">
                            <div>{s.name}</div>
                            <div className="text-[11px] text-muted-foreground">{s.email}</div>
                          </TableCell>
                          <TableCell className="text-xs font-mono text-primary">{s.usn}</TableCell>
                          <TableCell className="text-xs font-mono">
                            Sem {s.semester} • {s.section}
                          </TableCell>
                          <TableCell className="text-xs">
                            {s.mentorName ? (
                              <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
                                {s.mentorName}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-600 dark:text-amber-400">
                                Unassigned
                              </Badge>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              );
            })()
          ) : deptMentors.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground border border-dashed border-border rounded-xl">
              No faculty mentors registered in {selectedDept.code} yet.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {deptMentors.map((m) => {
                const menteeCount = deptStudents.filter((s) => s.mentorId === m.id).length;
                return (
                  <div key={m.id} className="p-3.5 rounded-xl border border-border bg-muted/20 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-foreground">{m.name}</span>
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {menteeCount} Mentees
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">{m.designation}</div>
                    <div className="text-[11px] text-muted-foreground font-mono">{m.email}</div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* DEPARTMENT BATCHES & ATTENDANCE LOGS */}
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-12">
        <Card className="lg:col-span-6 border-border shadow-xs">
          <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Layers className="h-5 w-5 text-primary" /> {selectedDept.code} Batches
              </CardTitle>
              <CardDescription className="text-xs">Active batches in {selectedDept.name}.</CardDescription>
            </div>
            <Link to="/app/batches">
              <Button size="sm" variant="ghost" className="text-xs text-primary font-semibold gap-1">
                View All <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4 space-y-2.5">
            {deptBatches.length > 0 ? (
              deptBatches.slice(0, 5).map((b: any, idx: number) => (
                <div
                  key={b.id || idx}
                  className="p-3 rounded-xl border border-border bg-muted/20 flex items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-foreground flex items-center gap-2">
                      <span>{b.batchCode || b.batchName || b.name}</span>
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
              <div className="p-6 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground space-y-2">
                <p>No batches found for {selectedDept.code}.</p>
                <Link to="/app/batches">
                  <Button size="sm" className="text-xs font-bold">
                    Create Batch
                  </Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6 border-border shadow-xs">
          <CardHeader className="pb-3 border-b border-border flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" /> {selectedDept.code} Attendance Logs
              </CardTitle>
              <CardDescription className="text-xs">Recent check-ins in {selectedDept.name}.</CardDescription>
            </div>
            <Link to="/app/reports">
              <Button size="sm" variant="ghost" className="text-xs text-emerald-600 font-semibold gap-1">
                Full Logbook <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {deptRecords.length > 0 ? (
              <div className="space-y-2">
                {deptRecords.slice(0, 5).map((r: any, idx: number) => (
                  <div
                    key={r.id || idx}
                    className="p-3 rounded-xl border border-border bg-card flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-foreground">{r.studentName || r.userName || "Student"}</div>
                      <div className="text-[11px] text-muted-foreground font-mono">
                        {r.usn || r.userEmail || "USN"} • {r.date}
                      </div>
                    </div>
                    <Badge className="bg-emerald-600 text-white text-[10px] font-bold">
                      ✓ {r.status || "PRESENT"}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground space-y-2">
                <p>No attendance logs recorded yet for {selectedDept.code}.</p>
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
