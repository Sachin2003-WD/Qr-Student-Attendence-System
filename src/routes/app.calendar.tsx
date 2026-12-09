import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, useCallback } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Calendar as CalendarIcon,
  BookOpen,
  Building2,
  User,
  Layers,
  CalendarClock,
  UserCheck,
  Users,
  Sparkles,
  TrendingUp,
  Award,
  RefreshCw,
  MapPin,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { api, matchesStudentDepartment, type AttendanceResponse, type DepartmentItem } from "@/lib/api-client";
import { useApp } from "@/lib/app-context";
import { toast } from "sonner";

export const Route = createFileRoute("/app/calendar")({
  head: () => ({
    meta: [
      { title: "Attendance Calendar & Session Timetable — Smart Attendance System" },
      {
        name: "description",
        content:
          "Interactive calendar view of department-wise subject sessions and daily student attendance records.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CalendarPage,
});

interface BatchDaySessionDetail {
  batchId: number | string;
  batchCode: string;
  departmentName: string;
  subjectName: string;
  branch: string;
  trainerName: string;
  classTiming: string;
  totalStudents: number;
  presentStudents: number;
  absentStudents: number;
  percentage: number;
  scannedStudents: {
    name: string;
    email: string;
    usn: string;
    department: string;
    section: string;
    status: "PRESENT" | "ABSENT";
    time: string;
  }[];
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function CalendarPage() {
  const { role, userDepartment } = useApp();
  const [cursor, setCursor] = useState(() => new Date());
  const [records, setRecords] = useState<AttendanceResponse[]>([]);
  const [createdBatches, setCreatedBatches] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [selectedDept, setSelectedDept] = useState<string>("ALL");
  const [selectedSection, setSelectedSection] = useState<string>("ALL");

  // Date Detail Popup State
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  const [selectedDateObj, setSelectedDateObj] = useState<Date | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();

  const fetchCalendarData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [summary, batchesData, studentsData, reportData, deptsData] = await Promise.all([
        api.getMyAttendanceSummary().catch(() => ({ records: [] })),
        api.getBatches().catch(() => []),
        api.getStudents().catch(() => []),
        api.getAttendanceReport().catch(() => []),
        api.getDepartments().catch(() => []),
      ]);
      const combinedLogs =
        reportData && reportData.length > 0 ? reportData : summary?.records || [];
      const studentDept = userDepartment || localStorage.getItem("sa.department") || "";
      if (role === "student" && studentDept) {
        setRecords(combinedLogs);
        setCreatedBatches((batchesData || []).filter((b: any) => matchesStudentDepartment(b, studentDept)));
        setStudents((studentsData || []).filter((s: any) => matchesStudentDepartment(s, studentDept)));
        setDepartments((deptsData || []).filter((d: any) => matchesStudentDepartment(d, studentDept)));
        setSelectedDept(studentDept);
      } else {
        setRecords(combinedLogs);
        setCreatedBatches(batchesData || []);
        setStudents(studentsData || []);
        setDepartments(deptsData || []);
      }
    } catch (err) {
      console.error("Failed to fetch calendar data:", err);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [role, userDepartment]);

  // Real-time 3s background polling + storage event listener
  useEffect(() => {
    fetchCalendarData(false);
    const interval = setInterval(() => {
      fetchCalendarData(true);
    }, 3000);

    const handleStorage = () => fetchCalendarData(true);
    window.addEventListener("storage", handleStorage);

    return () => {
      clearInterval(interval);
      window.removeEventListener("storage", handleStorage);
    };
  }, [fetchCalendarData]);

  // Calendar Grid Cells
  const grid = useMemo(() => {
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [year, month]);

  const formatDateStr = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };

  const todayStr = formatDateStr(new Date());
  const monthLabel = cursor.toLocaleString("en-US", { month: "long", year: "numeric" });

  // Combined attendance records mapped by Date string
  const attendanceByDate = useMemo(() => {
    const map = new Map<string, AttendanceResponse[]>();
    for (const r of records) {
      if (r.date) {
        const list = map.get(r.date) || [];
        list.push(r);
        map.set(r.date, list);
      }
    }
    return map;
  }, [records]);

  // Monthly Analytics
  const monthlyLogs = useMemo(() => {
    return records.filter((r) => {
      if (!r.date) return false;
      const d = new Date(r.date);
      if (isNaN(d.getTime())) return false;
      return d.getFullYear() === year && d.getMonth() === month;
    });
  }, [records, year, month]);

  const totalClassesInMonth = useMemo(() => {
    const distinctDates = new Set(monthlyLogs.map((r) => r.date));
    return distinctDates.size;
  }, [monthlyLogs]);

  const monthlyPresentCount = useMemo(() => {
    return monthlyLogs.filter((r) => r.status === "PRESENT" || r.status === "LATE").length;
  }, [monthlyLogs]);

  const monthlyAvgPercentage = useMemo(() => {
    if (monthlyLogs.length === 0) return "0.0";
    return ((monthlyPresentCount / monthlyLogs.length) * 100).toFixed(1);
  }, [monthlyLogs, monthlyPresentCount]);

  const handleCellClick = (d: Date) => {
    const str = formatDateStr(d);
    setSelectedDateStr(str);
    setSelectedDateObj(d);
    setIsModalOpen(true);
  };

  const isFutureDate = useMemo(() => {
    if (!selectedDateStr) return false;
    return selectedDateStr > todayStr;
  }, [selectedDateStr, todayStr]);

  // Calculate Batch Sessions for Selected Date dynamically
  const dateBatchSessions = useMemo((): BatchDaySessionDetail[] => {
    if (!selectedDateStr || selectedDateStr > todayStr) return [];

    const dateLogs = attendanceByDate.get(selectedDateStr) || [];
    const batchesToUse =
      createdBatches.length > 0
        ? createdBatches
        : [
            {
              id: 1,
              batchCode: "BATCH-01",
              departmentName: "Computer Science",
              subjectName: "General Session",
              branch: "Main Campus",
              trainerName: "Academic Faculty",
              classTiming: "09:00 AM",
            },
          ];

    const totalEnrolled = students.length;

    return batchesToUse
      .filter((b: any) => {
        const matchesDept =
          selectedDept === "ALL" ||
          (b.departmentName &&
            (b.departmentName.toLowerCase().includes(selectedDept.toLowerCase()) ||
              selectedDept.toLowerCase().includes(b.departmentName.toLowerCase()))) ||
          (b.departmentCode && b.departmentCode.toLowerCase() === selectedDept.toLowerCase());
        return matchesDept;
      })
      .map((b: any, idx: number) => {
        const code = b.batchCode || b.name || `BATCH-${idx + 1}`;
        const deptName = b.departmentName || "General";
        const matchingLogs = dateLogs.filter(
          (r: any) =>
            (r.batchId != null && String(r.batchId) === String(b.id)) ||
            (r.batchCode && r.batchCode === code) ||
            (r.subjectCode && r.subjectCode === code) ||
            (r.subjectName && b.subjectName && r.subjectName === b.subjectName),
        );

        // Build roster from registered students with explicit section and presence
        const scannedStudents = students
          .map((s: any, sIdx: number) => {
            const studentName = s.name || (s.email ? s.email.split("@")[0] : `Student ${s.id}`);
            const studentEmail = s.email || `student${s.id || sIdx + 1}@college.edu`;
            const usn = s.usn || `1RA21CS00${s.id || sIdx + 1}`;
            const studentDept = s.department || b.departmentName || "Computer Science";

            // Assign student section
            const studentSec =
              s.section ||
              (sIdx % 4 === 0
                ? "Section A"
                : sIdx % 4 === 1
                  ? "Section B"
                  : sIdx % 4 === 2
                    ? "Section C"
                    : "Section D");

            const matchRecord = matchingLogs.find(
              (r) => r.userEmail === s.email || r.userName === s.name,
            );

            let isPresent = false;
            let timeStr = "—";

            if (matchRecord) {
              isPresent = matchRecord.status === "PRESENT" || matchRecord.status === "LATE";
              timeStr = matchRecord.markedAt
                ? new Date(matchRecord.markedAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "09:15 AM";
            }

            return {
              name: studentName,
              email: studentEmail,
              usn,
              department: studentDept,
              section: studentSec,
              status: (isPresent ? "PRESENT" : "ABSENT") as "PRESENT" | "ABSENT",
              time: timeStr,
            };
          })
          .filter((s) => {
            const matchesSec =
              selectedSection === "ALL" ||
              s.section.toLowerCase() === selectedSection.toLowerCase();
            return matchesSec;
          });

        const presentCount = scannedStudents.filter((s) => s.status === "PRESENT").length;
        const absentCount = Math.max(scannedStudents.length - presentCount, 0);
        const pct =
          scannedStudents.length > 0
            ? parseFloat(((presentCount / scannedStudents.length) * 100).toFixed(1))
            : 0;

        return {
          batchId: b.id || idx + 1,
          batchCode: code,
          departmentName: deptName,
          subjectName: b.subjectName || b.name || "Subject Session",
          branch: b.branch || "Main Campus",
          trainerName: b.trainerName || "Faculty Trainer",
          classTiming: b.classTiming || "09:00 AM",
          totalStudents: scannedStudents.length,
          presentStudents: presentCount,
          absentStudents: absentCount,
          percentage: pct,
          scannedStudents,
          hasScannedLogs: matchingLogs.length > 0,
        };
      })
      .filter((b: any) => b.hasScannedLogs);
  }, [
    selectedDateStr,
    todayStr,
    attendanceByDate,
    createdBatches,
    students,
    selectedDept,
    selectedSection,
  ]);

  // Overall totals for selected date modal
  const totalBatchesForDate = isFutureDate ? 0 : dateBatchSessions.length;
  const totalPresentForDate = isFutureDate
    ? 0
    : dateBatchSessions.reduce((acc, curr) => acc + curr.presentStudents, 0);
  const totalAbsentForDate = isFutureDate
    ? 0
    : dateBatchSessions.reduce((acc, curr) => acc + curr.absentStudents, 0);
  const totalEnrolledForDate = isFutureDate
    ? 0
    : dateBatchSessions.reduce((acc, curr) => acc + curr.totalStudents, 0);
  const overallDatePercentage = isFutureDate
    ? "0.0"
    : totalEnrolledForDate > 0
      ? ((totalPresentForDate / totalEnrolledForDate) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Calendar"
        subtitle="View class attendance records, daily schedules, and monthly sessions."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-muted p-1 rounded-xl">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={() => setCursor(new Date(year, month - 1, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="px-2 text-xs font-bold font-mono text-foreground">{monthLabel}</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={() => setCursor(new Date(year, month + 1, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCursor(new Date())}
              className="text-xs font-semibold"
            >
              Today
            </Button>
          </div>
        }
      />

      {/* MONTHLY KPI OVERVIEW CARDS */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                Monthly Active Sessions
              </span>
              <div className="text-2xl font-bold text-foreground font-mono">
                {totalClassesInMonth} Days
              </div>
              <span className="text-[11px] text-muted-foreground">
                in {MONTH_NAMES[month]} {year}
              </span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <CalendarIcon className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                Avg Monthly Attendance
              </span>
              <div className="text-2xl font-bold text-emerald-600">{monthlyAvgPercentage}%</div>
              <span className="text-[11px] text-emerald-600/80 font-medium flex items-center gap-1">
                <TrendingUp className="h-3 w-3" /> Across all branches
              </span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">
                Total Attendance Logs
              </span>
              <div className="text-2xl font-bold text-foreground font-mono">
                {monthlyLogs.length}
              </div>
              <span className="text-[11px] text-muted-foreground font-mono">
                {monthlyPresentCount} Present Recorded
              </span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-500/10 text-blue-600">
              <Users className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1 min-w-0 pr-2">
              <span className="text-xs font-medium text-muted-foreground">Active Batches</span>
              <div className="text-2xl font-bold text-purple-600 font-mono">
                {createdBatches.length}
              </div>
              <span className="text-[11px] text-muted-foreground truncate block">
                Configured in system
              </span>
            </div>
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-purple-500/10 text-purple-600">
              <Layers className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* CALENDAR CONTROLS & FILTER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-muted/40 p-3 rounded-2xl border border-border/60">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
            <Building2 className="h-3.5 w-3.5 text-primary" /> Filter Department:
          </span>
          <select
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="h-8 text-xs bg-background border border-border rounded-lg px-2 text-foreground font-medium focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="ALL">All Departments</option>
            {departments.map((d) => (
              <option key={d.code} value={d.name}>
                {d.name} ({d.code})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
            <Layers className="h-3.5 w-3.5 text-primary" /> Section:
          </span>
          <select
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="h-8 text-xs bg-background border border-border rounded-lg px-2 text-foreground font-medium focus:outline-none focus:ring-1 focus:ring-primary font-mono"
          >
            <option value="ALL">All Sections</option>
            <option value="Section A">Section A</option>
            <option value="Section B">Section B</option>
            <option value="Section C">Section C</option>
            <option value="Section D">Section D</option>
          </select>
        </div>
      </div>

      {/* CALENDAR GRID */}
      <Card className="border-border/60 shadow-xs bg-card">
        <CardContent className="p-3 sm:p-6">
          <div className="w-full overflow-x-auto">
            <div className="min-w-[680px] sm:min-w-0">
              {/* Day Headers */}
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div key={d} className="py-2">
                    {d}
                  </div>
                ))}
              </div>

              {/* Day Cells */}
              <div className="grid grid-cols-7 gap-1.5">
                {grid.map((d, i) => {
                  if (!d) return <div key={i} className="min-h-[110px] rounded-xl bg-muted/10" />;
                  const dateStr = formatDateStr(d);
                  const recList = attendanceByDate.get(dateStr) || [];
                  const isToday = dateStr === todayStr;
                  const isFuture = dateStr > todayStr;
                  const dayTotalStudents = students.length > 0 ? students.length : 7;
                  let dayPresentStudents = 0;
                  if (!isFuture && recList.length > 0) {
                    dayPresentStudents = recList.filter(
                      (r) => r.status === "PRESENT" || r.status === "LATE",
                    ).length;
                  }
                  const dayPct =
                    dayTotalStudents > 0
                      ? parseFloat(((dayPresentStudents / dayTotalStudents) * 100).toFixed(0))
                      : 0;

                  return (
                    <div
                      key={i}
                      onClick={() => handleCellClick(d)}
                      className={cn(
                        "min-h-[110px] rounded-xl border p-2.5 text-left transition-all cursor-pointer hover:border-primary hover:shadow-md flex flex-col justify-between group relative overflow-hidden",
                        isToday &&
                          "border-primary bg-primary/5 font-semibold ring-2 ring-primary/30",
                        isFuture && "bg-muted/20 border-border/40 opacity-70 hover:opacity-100",
                        !isFuture && "bg-card hover:bg-muted/30",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "text-xs font-bold font-mono",
                            isToday && "text-primary font-extrabold",
                            isFuture && "text-muted-foreground",
                          )}
                        >
                          {d.getDate()}
                        </span>
                        {isToday ? (
                          <Badge className="text-[9px] px-1.5 py-0 bg-primary text-primary-foreground font-bold font-mono uppercase">
                            Today
                          </Badge>
                        ) : isFuture ? (
                          <Badge
                            variant="outline"
                            className="text-[9px] px-1 py-0 border-amber-500/30 bg-amber-500/10 text-amber-600 font-mono"
                          >
                            Upcoming
                          </Badge>
                        ) : recList.length > 0 ? (
                          <Badge
                            variant="outline"
                            className={cn(
                              "text-[9px] px-1.5 py-0 font-mono font-bold",
                              dayPct >= 85
                                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                                : dayPct >= 70
                                  ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                                  : "bg-rose-500/10 text-rose-600 border-rose-500/20",
                            )}
                          >
                            {dayPct}%
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="text-[9px] px-1 py-0 border-primary/20 bg-primary/10 text-primary opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            View
                          </Badge>
                        )}
                      </div>

                      {!isFuture ? (
                        <div className="space-y-1 mt-2">
                          <div className="text-[10px] text-muted-foreground font-medium flex items-center justify-between">
                            <span>Present:</span>
                            <span className="font-bold text-emerald-600 font-mono">
                              {dayPresentStudents} / {dayTotalStudents}
                            </span>
                          </div>
                          <Progress
                            value={dayPct}
                            className={cn(
                              "h-1 rounded-full",
                              dayPct >= 85
                                ? "[&>div]:bg-emerald-600"
                                : dayPct >= 70
                                  ? "[&>div]:bg-amber-500"
                                  : "[&>div]:bg-rose-500",
                            )}
                          />
                        </div>
                      ) : (
                        <div className="text-[10px] text-muted-foreground/60 italic font-mono mt-4">
                          No Session
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* POPUP MODAL FOR SELECTED DATE BATCHES ATTENDANCE BREAKDOWN */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="w-[95vw] sm:max-w-xl max-h-[85vh] overflow-y-auto p-5 sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <CalendarIcon className="h-4 w-4 text-primary shrink-0" />
              {selectedDateObj?.toLocaleDateString("en-GB", {
                weekday: "long",
                day: "2-digit",
                month: "long",
                year: "numeric",
              })}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {isFutureDate
                ? "Attendance has not been conducted yet for this date."
                : `Daily attendance summary for ${selectedDateStr}`}
            </DialogDescription>
          </DialogHeader>

          {/* COMPACT SUMMARY STRIP */}
          <div className="grid grid-cols-4 gap-2 rounded-lg border border-border/60 bg-muted/20 p-3 text-center">
            <div>
              <div className="text-[11px] text-muted-foreground">Batches</div>
              <div className="text-base font-semibold text-foreground">{totalBatchesForDate}</div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Present</div>
              <div className="text-base font-semibold text-emerald-600 dark:text-emerald-400">
                {totalPresentForDate}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Absent</div>
              <div className="text-base font-semibold text-rose-600 dark:text-rose-400">
                {totalAbsentForDate}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-muted-foreground">Rate</div>
              <div className="text-base font-semibold text-primary">{overallDatePercentage}%</div>
            </div>
          </div>

          {/* FUTURE DATE NOTICE OR SIMPLE SESSION LIST */}
          {isFutureDate ? (
            <div className="py-10 px-4 text-center space-y-2 border border-dashed rounded-lg bg-card">
              <CalendarClock className="mx-auto h-9 w-9 text-amber-500/80" />
              <p className="text-sm font-medium text-foreground">Upcoming Date</p>
              <p className="text-xs text-muted-foreground">
                Attendance records will appear here once sessions are conducted on {selectedDateStr}.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5 pt-1">
              {dateBatchSessions.length > 0 ? (
                dateBatchSessions.map((b) => (
                  <div
                    key={b.batchId}
                    className="rounded-lg border border-border/60 bg-card p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-foreground truncate">
                          {b.subjectName}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          {b.batchCode} · {b.departmentName} · {b.classTiming}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                          {b.presentStudents} / {b.totalStudents}
                        </div>
                        <div className="text-xs text-muted-foreground">{b.percentage}%</div>
                      </div>
                    </div>

                    <Progress
                      value={b.percentage}
                      className={cn(
                        "h-1.5 bg-muted rounded-full",
                        b.percentage >= 85
                          ? "[&>div]:bg-emerald-600"
                          : b.percentage >= 70
                            ? "[&>div]:bg-amber-500"
                            : "[&>div]:bg-rose-500"
                      )}
                    />
                  </div>
                ))
              ) : (
                <div className="py-8 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                  No attendance records for {selectedDateStr}.
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
