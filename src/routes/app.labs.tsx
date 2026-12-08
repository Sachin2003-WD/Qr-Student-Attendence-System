import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FlaskConical,
  Plus,
  CheckCircle2,
  Clock,
  User,
  Building2,
  Check,
  FileText,
  ShieldCheck,
  BookOpen,
  Users,
  Search,
  Award,
  Calendar,
  Layers,
  GraduationCap,
  Filter,
} from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  api,
  matchesStudentDepartment,
  type LabItem,
  type LabAttendanceRecord,
} from "@/lib/api-client";
import { useApp } from "@/lib/app-context";
import {
  firebaseAcademicService,
  type DepartmentDoc,
  type AcademicYearDoc,
  type SemesterDoc,
  type SectionDoc,
  type BatchDoc,
  type StudentUserDoc,
  type FacultyUserDoc,
} from "@/lib/firebase-academic-service";

export const Route = createFileRoute("/app/labs")({
  head: () => ({
    meta: [
      { title: "Lab Attendance — Mentor Matrix" },
      {
        name: "description",
        content:
          "Manage Laboratory Attendance by Departments → Academic Years → Semesters → Sections → Section-Specific Batches.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: LabsPage,
});

function LabsPage() {
  const { role } = useApp();

  return <>{role === "admin" ? <AdminHierarchicalLabsView /> : <StudentHierarchicalLabsView />}</>;
}

/* =========================================================================
   ADMINISTRATOR VIEW: LAB ATTENDANCE IN HIERARCHY
   Departments → Academic Years → Semesters → Sections → Section-Specific Batches
   ========================================================================= */
function AdminHierarchicalLabsView() {
  // Firebase Academic Hierarchy
  const [departments, setDepartments] = useState<DepartmentDoc[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYearDoc[]>([]);
  const [semesters, setSemesters] = useState<SemesterDoc[]>([]);
  const [sections, setSections] = useState<SectionDoc[]>([]);
  const [batches, setBatches] = useState<BatchDoc[]>([]);
  const [students, setStudents] = useState<StudentUserDoc[]>([]);
  const [mentors, setMentors] = useState<FacultyUserDoc[]>([]);
  const [records, setRecords] = useState<LabAttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Cascading Hierarchy Filters (Departments → Academic Years → Semesters → Sections → Batches)
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>("ALL");
  const [selectedSemester, setSelectedSemester] = useState<string>("ALL");
  const [selectedSection, setSelectedSection] = useState<string>("ALL");
  const [selectedBatchId, setSelectedBatchId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Create Lab Modal (Auto-closing)
  const [isAddLabOpen, setIsAddLabOpen] = useState(false);
  const [newLabDeptId, setNewLabDeptId] = useState("");
  const [newLabYear, setNewLabYear] = useState("2026-27");
  const [newLabSem, setNewLabSem] = useState<number>(5);
  const [newLabSec, setNewLabSec] = useState("A");
  const [newLabName, setNewLabName] = useState("");
  const [newLabCode, setNewLabCode] = useState("");
  const [newLabRoom, setNewLabRoom] = useState("");
  const [newLabFaculty, setNewLabFaculty] = useState("");
  const [newLabTiming, setNewLabTiming] = useState("02:00 PM - 05:00 PM");
  const [newLabExperiment, setNewLabExperiment] = useState("");

  // Verify Experiment Modal
  const [verifyingRecord, setVerifyingRecord] = useState<LabAttendanceRecord | null>(null);
  const [verifyMarks, setVerifyMarks] = useState<number>(10);
  const [verifyNotes, setVerifyNotes] = useState<string>("Code verified and executed successfully.");

  // Real-time Firestore Subscriptions
  useEffect(() => {
    setLoading(true);
    const unsubs = [
      firebaseAcademicService.onDepartments((depts) => {
        setDepartments(depts);
        if (depts.length > 0 && !selectedDeptId) {
          setSelectedDeptId(depts[0].id);
        }
        setLoading(false);
      }),
      firebaseAcademicService.onAcademicYears((yList) => setAcademicYears(yList)),
      firebaseAcademicService.onSemesters((sList) => setSemesters(sList)),
      firebaseAcademicService.onSections((secList) => setSections(secList)),
      firebaseAcademicService.onBatches((bList) => setBatches(bList)),
      firebaseAcademicService.onStudents((stList) => setStudents(stList)),
      firebaseAcademicService.onMentors((facList) => setMentors(facList)),
    ];

    api.getLabAttendance().then((att) => setRecords(att || [])).catch(() => {});

    return () => unsubs.forEach((u) => u());
  }, []);

  const todayStr = new Date().toISOString().split("T")[0];

  // Available Hierarchy Filter Options based on Parent selection
  const currentDeptYears = academicYears.filter(
    (y) => !selectedDeptId || y.departmentId === selectedDeptId,
  );
  const currentDeptSemesters = semesters.filter(
    (s) =>
      (!selectedDeptId || s.departmentId === selectedDeptId) &&
      (selectedYear === "ALL" || s.academicYear === selectedYear),
  );
  const currentDeptSections = sections.filter(
    (sec) =>
      (!selectedDeptId || sec.departmentId === selectedDeptId) &&
      (selectedYear === "ALL" || sec.academicYear === selectedYear) &&
      (selectedSemester === "ALL" || String(sec.semester) === selectedSemester),
  );
  const currentSectionBatches = batches.filter(
    (b) =>
      (!selectedDeptId || b.departmentId === selectedDeptId) &&
      (selectedYear === "ALL" || b.academicYear === selectedYear) &&
      (selectedSemester === "ALL" || String(b.semester) === selectedSemester) &&
      (selectedSection === "ALL" || b.sectionName.toUpperCase() === selectedSection.toUpperCase()),
  );

  // Students matching the current hierarchy selection
  const filteredStudents = students.filter((st) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      st.name.toLowerCase().includes(q) ||
      st.usn.toLowerCase().includes(q) ||
      st.email.toLowerCase().includes(q);

    const matchesDept = !selectedDeptId || st.departmentId === selectedDeptId;
    const matchesYear = selectedYear === "ALL" || st.academicYear === selectedYear;
    const matchesSem = selectedSemester === "ALL" || String(st.semester) === selectedSemester;
    const matchesSec = selectedSection === "ALL" || st.section.toUpperCase() === selectedSection.toUpperCase();

    return matchesSearch && matchesDept && matchesYear && matchesSem && matchesSec;
  });

  const activeBatch = batches.find((b) => b.id === selectedBatchId) || currentSectionBatches[0] || null;

  // 1-Click Mark Student Attendance
  const handleMarkAttendance = async (student: StudentUserDoc, status: "PRESENT" | "ABSENT") => {
    const labCode = activeBatch?.batchCode || "LAB-01";
    const labName = activeBatch?.batchName || activeBatch?.subjectName || "Practical Lab Session";
    try {
      await api.markLabAttendance({
        labCode,
        labName,
        studentName: student.name,
        studentEmail: student.email,
        usn: student.usn,
        terminalNo: "STATION",
        experimentName: "Practical Experiment Verification",
        status: status,
        date: todayStr,
      });

      if (status === "PRESENT") {
        toast.success(`✓ Marked ${student.name} as PRESENT`);
      } else {
        toast.info(`Marked ${student.name} as ABSENT`);
      }

      const updated = await api.getLabAttendance();
      setRecords(updated || []);
    } catch {
      toast.error("Failed to update attendance.");
    }
  };

  // Mark all students present with 1 click
  const handleMarkAllPresent = async () => {
    if (filteredStudents.length === 0) return;
    const labCode = activeBatch?.batchCode || "LAB-01";
    const labName = activeBatch?.batchName || activeBatch?.subjectName || "Practical Lab Session";
    try {
      await Promise.all(
        filteredStudents.map((s) =>
          api.markLabAttendance({
            labCode,
            labName,
            studentName: s.name,
            studentEmail: s.email,
            usn: s.usn,
            terminalNo: "STATION",
            experimentName: "Core Practical Experiment",
            status: "PRESENT",
            date: todayStr,
          }),
        ),
      );
      toast.success(`✓ Marked all ${filteredStudents.length} students PRESENT!`);
      const updated = await api.getLabAttendance();
      setRecords(updated || []);
    } catch {
      toast.error("Failed to mark all present.");
    }
  };

  // Save practical verification
  const handleSaveVerification = async () => {
    if (!verifyingRecord) return;
    try {
      await api.verifyLabExperiment(
        verifyingRecord.id,
        verifyMarks,
        "COMPLETED",
        verifyNotes,
      );
      toast.success(
        `✓ Signed off practical for ${verifyingRecord.studentName} (${verifyMarks}/10 Marks)!`,
      );
      setVerifyingRecord(null);
      const updated = await api.getLabAttendance();
      setRecords(updated || []);
    } catch {
      toast.error("Failed to sign off practical.");
    }
  };

  // Create Lab under Section (Window closes automatically)
  const handleCreateLab = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabName || !newLabCode) {
      toast.error("Please enter the lab name and lab code.");
      return;
    }

    // Auto-close dialog window
    setIsAddLabOpen(false);

    const matchedDept = departments.find((d) => d.id === newLabDeptId);
    try {
      await firebaseAcademicService.addBatch({
        departmentId: newLabDeptId || departments[0]?.id || "dept_cse",
        departmentCode: matchedDept?.code || "CSE",
        academicYear: newLabYear,
        semester: Number(newLabSem),
        sectionName: newLabSec.toUpperCase(),
        batchName: newLabName.trim(),
        batchCode: newLabCode.trim().toUpperCase(),
        subjectName: newLabExperiment.trim() || newLabName.trim(),
        trainerName: newLabFaculty.trim(),
        classTiming: newLabTiming.trim(),
        location: newLabRoom.trim() || "Lab Room 301",
      });
      toast.success(`Lab ${newLabCode.trim().toUpperCase()} created under Section ${newLabSec}!`);
      setNewLabName("");
      setNewLabCode("");
      setNewLabRoom("");
      setNewLabFaculty("");
      setNewLabExperiment("");
    } catch {
      toast.error("Failed to create lab batch.");
    }
  };

  const presentCount = records.filter(
    (r) => r.status === "PRESENT" || r.status === "COMPLETED",
  ).length;
  const verifiedCount = records.filter((r) => r.facultyVerified).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Lab Attendance System"
        subtitle="Manage practical lab attendance organized strictly by: Departments → Academic Years → Semesters → Sections → Section-Specific Batches."
        actions={
          <Button
            size="sm"
            className="gap-1.5 text-xs font-semibold bg-primary text-primary-foreground shadow-xs"
            onClick={() => {
              setNewLabDeptId(selectedDeptId || departments[0]?.id || "");
              setIsAddLabOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Add Practical Lab
          </Button>
        }
      />

      {/* 1. TOP SUMMARY METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <Card className="p-4 border border-border/60 shadow-xs">
          <div className="text-xs text-muted-foreground font-medium flex items-center gap-1">
            <Building2 className="h-3.5 w-3.5 text-primary" /> Departments
          </div>
          <div className="text-2xl font-bold font-mono text-foreground mt-1">
            {departments.length} Branches
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Active academic units</div>
        </Card>

        <Card className="p-4 border border-purple-500/30 bg-purple-500/5 shadow-xs">
          <div className="text-xs text-purple-600 dark:text-purple-400 font-semibold flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" /> Section Batches
          </div>
          <div className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400 mt-1">
            {batches.length} Batches
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Configured practical groups</div>
        </Card>

        <Card className="p-4 border border-emerald-500/30 bg-emerald-500/5 shadow-xs">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Present in Lab
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            {presentCount} Present
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Verified practical check-ins</div>
        </Card>

        <Card className="p-4 border border-blue-500/30 bg-blue-500/5 shadow-xs">
          <div className="text-xs text-blue-600 dark:text-blue-400 font-semibold flex items-center gap-1">
            <Award className="h-3.5 w-3.5" /> Signed-Off Experiments
          </div>
          <div className="text-2xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1">
            {verifiedCount} Signed Off
          </div>
          <div className="text-[11px] text-muted-foreground mt-0.5">Faculty graded experiments</div>
        </Card>
      </div>

      {/* 2. STRICT 5-LEVEL ACADEMIC HIERARCHY FILTER BAR */}
      <Card className="border-border/80 shadow-xs p-4 space-y-3 bg-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <Filter className="h-4 w-4 text-primary" />
            <span>Academic Hierarchy Filter:</span>
            <span className="text-[11px] text-muted-foreground font-mono font-normal">
              Departments ➔ Academic Years ➔ Semesters ➔ Sections ➔ Section Batches
            </span>
          </div>
          <Badge variant="outline" className="font-mono text-[10px] text-primary">
            Step 1 to Step 5
          </Badge>
        </div>

        <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {/* Level 1: Department */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">1. Department</label>
            <Select value={selectedDeptId} onValueChange={setSelectedDeptId}>
              <SelectTrigger className="h-8.5 text-xs">
                <SelectValue placeholder="Select Department" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.code} — {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Level 2: Academic Year */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">2. Academic Year</label>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="h-8.5 text-xs font-mono">
                <SelectValue placeholder="All Years" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Academic Years</SelectItem>
                {currentDeptYears.map((y) => (
                  <SelectItem key={y.id} value={y.year}>
                    {y.year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Level 3: Semester */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">3. Semester</label>
            <Select value={selectedSemester} onValueChange={setSelectedSemester}>
              <SelectTrigger className="h-8.5 text-xs">
                <SelectValue placeholder="All Semesters" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Semesters</SelectItem>
                {currentDeptSemesters.map((s) => (
                  <SelectItem key={s.id} value={String(s.semesterNumber)}>
                    Semester {s.semesterNumber}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Level 4: Section */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">4. Section</label>
            <Select value={selectedSection} onValueChange={setSelectedSection}>
              <SelectTrigger className="h-8.5 text-xs font-mono font-bold">
                <SelectValue placeholder="All Sections" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Sections</SelectItem>
                {currentDeptSections.map((sec) => (
                  <SelectItem key={sec.id} value={sec.name}>
                    Section {sec.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Level 5: Section-Specific Batch */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">5. Section Batch</label>
            <Select value={selectedBatchId} onValueChange={setSelectedBatchId}>
              <SelectTrigger className="h-8.5 text-xs font-mono">
                <SelectValue placeholder="All Batches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Section Batches</SelectItem>
                {currentSectionBatches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.batchCode} ({b.batchName})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* 3. ACTIVE PRACTICAL LAB SESSION & 1-CLICK ROSTER */}
      <Card className="border-border/60 shadow-xs">
        <CardHeader className="pb-3 border-b border-border/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-primary" /> Practical Lab Attendance Roster
            </CardTitle>
            <CardDescription className="text-xs">
              Showing students enrolled in the selected academic hierarchy. Click to record attendance and sign off grades.
            </CardDescription>
          </div>

          {filteredStudents.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              className="text-xs font-semibold gap-1.5 bg-emerald-500/10 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/20"
              onClick={handleMarkAllPresent}
            >
              <Check className="h-4 w-4" /> Mark All ({filteredStudents.length}) Present
            </Button>
          )}
        </CardHeader>

        <CardContent className="pt-4 space-y-4">
          {/* Active Batch Header Info */}
          {activeBatch && (
            <div className="p-3.5 rounded-xl bg-purple-500/5 border border-purple-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="font-bold text-foreground text-sm flex items-center gap-2">
                  <span>{activeBatch.batchName || activeBatch.subjectName}</span>
                  <Badge variant="outline" className="font-mono text-[10px] bg-background text-purple-700 dark:text-purple-300">
                    {activeBatch.batchCode}
                  </Badge>
                  <Badge className="bg-purple-600 text-white text-[10px]">
                    Section {activeBatch.sectionName}
                  </Badge>
                </div>
                <div className="text-muted-foreground flex flex-wrap items-center gap-3 pt-0.5">
                  <span className="flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-primary" /> {activeBatch.departmentCode} • Sem {activeBatch.semester} ({activeBatch.academicYear})
                  </span>
                  {activeBatch.location && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-primary" /> {activeBatch.location}
                    </span>
                  )}
                  {activeBatch.trainerName && (
                    <span className="flex items-center gap-1">
                      <User className="h-3.5 w-3.5 text-primary" /> {activeBatch.trainerName}
                    </span>
                  )}
                </div>
              </div>

              {activeBatch.classTiming && (
                <div className="px-3 py-1.5 rounded-lg bg-background border border-border shrink-0 font-mono">
                  <span className="text-[10px] text-muted-foreground block font-semibold">Lab Time:</span>
                  <span className="font-semibold text-primary">{activeBatch.classTiming}</span>
                </div>
              )}
            </div>
          )}

          {/* Search bar */}
          <div className="relative max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Enter student name, USN, or email to search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8.5 text-xs pl-8"
            />
          </div>

          {/* Student Roster Cards */}
          {filteredStudents.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-border/80 text-center space-y-2">
              <Users className="mx-auto h-8 w-8 text-muted-foreground/50" />
              <h4 className="text-sm font-bold text-foreground">No Students Found</h4>
              <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                No students matched the selected hierarchy criteria. Try selecting "All Sections" or "All Academic Years".
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filteredStudents.map((student) => {
                const labCode = activeBatch?.batchCode || "LAB-01";
                const studentLog = records.find(
                  (r) =>
                    r.labCode === labCode &&
                    (r.studentEmail?.toLowerCase() === student.email.toLowerCase() ||
                      r.usn?.toLowerCase() === student.usn.toLowerCase()),
                );
                const isPresent =
                  studentLog?.status === "PRESENT" || studentLog?.status === "COMPLETED";
                const isVerified = Boolean(studentLog?.facultyVerified);

                return (
                  <div
                    key={student.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                      isPresent
                        ? "border-emerald-500/40 bg-emerald-500/5"
                        : "border-border/60 bg-card hover:bg-muted/20"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-foreground truncate">
                        {student.name}
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground truncate">
                        {student.usn} • {student.departmentName || "CSE"} • Sec {student.section}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isPresent ? (
                        <>
                          <Badge className="bg-emerald-600 text-white text-[10px] gap-1 py-0.5">
                            <CheckCircle2 className="h-3 w-3" /> Present
                          </Badge>

                          <Button
                            size="sm"
                            variant={isVerified ? "outline" : "default"}
                            className={`h-7 text-xs px-2.5 gap-1 font-semibold ${
                              isVerified
                                ? "border-emerald-500/40 text-emerald-600"
                                : "bg-primary text-primary-foreground"
                            }`}
                            onClick={() => {
                              if (studentLog) {
                                setVerifyingRecord(studentLog);
                                setVerifyMarks(studentLog.marks || 10);
                                setVerifyNotes(
                                  studentLog.feedback || "Code verified and executed successfully.",
                                );
                              }
                            }}
                          >
                            <ShieldCheck className="h-3 w-3" />
                            {isVerified ? "Edit Marks" : "Sign Off"}
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs px-2.5 gap-1 text-emerald-600 border-emerald-500/30 hover:bg-emerald-500/10 font-semibold"
                          onClick={() => handleMarkAttendance(student, "PRESENT")}
                        >
                          <Check className="h-3 w-3" /> Mark Present
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 4. CREATE NEW LAB MODAL (AUTO-CLOSING) */}
      <Dialog open={isAddLabOpen} onOpenChange={setIsAddLabOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <FlaskConical className="h-5 w-5 text-primary" /> Add Practical Lab Batch
            </DialogTitle>
            <DialogDescription className="text-xs">
              Enter lab details organized by Department, Year, Semester, and Section. Window closes automatically on save.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateLab} className="space-y-3 text-xs pt-1">
            {/* Department Selector */}
            <div className="space-y-1">
              <Label className="text-xs font-semibold">1. Department</Label>
              <Select value={newLabDeptId} onValueChange={setNewLabDeptId}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Select Department" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.code} — {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Academic Year, Semester, Section */}
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">2. Academic Year</Label>
                <Input
                  value={newLabYear}
                  onChange={(e) => setNewLabYear(e.target.value)}
                  placeholder="Enter academic year (e.g. 2026-27)"
                  className="h-8.5 text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">3. Semester</Label>
                <Select
                  value={String(newLabSem)}
                  onValueChange={(val) => setNewLabSem(Number(val))}
                >
                  <SelectTrigger className="h-8.5 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                      <SelectItem key={num} value={String(num)}>
                        Sem {num}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">4. Section</Label>
                <Select value={newLabSec} onValueChange={setNewLabSec}>
                  <SelectTrigger className="h-8.5 text-xs font-mono font-bold">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["A", "B", "C", "D"].map((s) => (
                      <SelectItem key={s} value={s}>
                        Section {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Lab Code *</Label>
                <Input
                  placeholder="Enter lab code (e.g. CS501L)"
                  value={newLabCode}
                  onChange={(e) => setNewLabCode(e.target.value)}
                  required
                  className="h-9 text-xs font-mono uppercase"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Lab Name *</Label>
                <Input
                  placeholder="Enter lab name (e.g. Web Dev Lab)"
                  value={newLabName}
                  onChange={(e) => setNewLabName(e.target.value)}
                  required
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Faculty In-Charge</Label>
                <Input
                  placeholder="Enter faculty incharge name"
                  value={newLabFaculty}
                  onChange={(e) => setNewLabFaculty(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Lab Room / Venue</Label>
                <Input
                  placeholder="Enter lab room (e.g. Lab 301)"
                  value={newLabRoom}
                  onChange={(e) => setNewLabRoom(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Class Timing</Label>
              <Input
                placeholder="Enter class timing (e.g. 02:00 PM - 05:00 PM)"
                value={newLabTiming}
                onChange={(e) => setNewLabTiming(e.target.value)}
                className="h-9 text-xs font-mono"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsAddLabOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="font-bold bg-primary text-primary-foreground">
                Save Practical Lab
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* 5. VERIFY / SIGN OFF EXPERIMENT MODAL */}
      <Dialog
        open={Boolean(verifyingRecord)}
        onOpenChange={(open) => !open && setVerifyingRecord(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Award className="h-5 w-5 text-emerald-600" /> Sign Off Practical Experiment
            </DialogTitle>
            <DialogDescription className="text-xs">
              Verify code execution and award marks for {verifyingRecord?.studentName}.
            </DialogDescription>
          </DialogHeader>
          {verifyingRecord && (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-muted/40 border border-border/40 font-mono space-y-1">
                <div>
                  <span className="text-muted-foreground">Student:</span>{" "}
                  <strong>{verifyingRecord.studentName}</strong> ({verifyingRecord.usn})
                </div>
                <div>
                  <span className="text-muted-foreground">Lab Course:</span>{" "}
                  <span className="text-primary font-bold">{verifyingRecord.labCode}</span>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Award Practical Marks (out of 10)</Label>
                <Input
                  type="number"
                  min="0"
                  max="10"
                  value={verifyMarks}
                  onChange={(e) => setVerifyMarks(parseInt(e.target.value) || 0)}
                  placeholder="Enter practical marks"
                  className="h-9 text-xs font-mono font-bold"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Teacher Remarks</Label>
                <Input
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                  placeholder="Enter teacher remarks"
                  className="h-9 text-xs"
                />
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setVerifyingRecord(null)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5"
                  onClick={handleSaveVerification}
                >
                  <Check className="h-4 w-4" /> Save Sign-off
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* =========================================================================
   STUDENT VIEW: LAB ATTENDANCE & PRACTICAL JOURNAL
   ========================================================================= */
function StudentHierarchicalLabsView() {
  const { userEmail, userUsn, userDepartment } = useApp();
  const [batches, setBatches] = useState<BatchDoc[]>([]);
  const [studentProfile, setStudentProfile] = useState<StudentUserDoc | null>(null);
  const [records, setRecords] = useState<LabAttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const lookup = userEmail || userUsn || localStorage.getItem("sa.email") || "";
    const unsubs = [
      firebaseAcademicService.onBatches((bList) => {
        setBatches(bList);
        setLoading(false);
      }),
      firebaseAcademicService.onStudentProfile(lookup, (prof) => {
        if (prof) setStudentProfile(prof);
      }),
    ];

    api.getLabAttendance().then((att) => setRecords(att || [])).catch(() => {});

    return () => unsubs.forEach((u) => u());
  }, [userEmail, userUsn]);

  const fallbackDept = userDepartment || localStorage.getItem("sa.department") || "";

  // Batches matching student's Department, Academic Year, Semester, and Section
  const mySectionBatches = batches.filter((b) => {
    if (!studentProfile) {
      return matchesStudentDepartment(b, fallbackDept);
    }
    return (
      (b.departmentId === studentProfile.departmentId ||
        matchesStudentDepartment(b, studentProfile.departmentName)) &&
      b.academicYear === studentProfile.academicYear &&
      b.semester === studentProfile.semester &&
      b.sectionName === studentProfile.section
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Practical Lab Courses"
        subtitle="View lab batches and attendance records assigned to your section."
      />

      {/* Student Academic Position */}
      <Card className="p-4 border border-border/80 bg-muted/20">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div>
            <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
              Enrolled Academic Hierarchy
            </span>
            <div className="font-bold text-sm text-foreground flex items-center gap-1.5 mt-0.5">
              <span>{studentProfile?.departmentName || "Computer Science"}</span>
              <span>•</span>
              <span className="font-mono">{studentProfile?.academicYear || "2026-27"}</span>
              <span>•</span>
              <span>Semester {studentProfile?.semester || 1}</span>
              <span>•</span>
              <Badge className="bg-purple-600 text-white font-mono text-[10px]">
                Section {studentProfile?.section || "A"}
              </Badge>
            </div>
          </div>

          <Badge variant="outline" className="font-mono text-xs text-primary bg-primary/10">
            {mySectionBatches.length} Section Batches Assigned
          </Badge>
        </div>
      </Card>

      {/* Section Batches Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {mySectionBatches.map((b) => (
          <Card key={b.id} className="border border-border/70 shadow-xs bg-card overflow-hidden">
            <CardHeader className="bg-muted/30 p-4 border-b border-border/40">
              <div className="flex items-center justify-between">
                <Badge
                  variant="outline"
                  className="font-mono text-xs font-bold bg-primary/10 text-primary"
                >
                  {b.batchCode}
                </Badge>
                <Badge className="bg-emerald-600 text-white text-[10px]">ACTIVE</Badge>
              </div>
              <CardTitle className="text-base font-bold mt-2">
                {b.batchName || b.subjectName}
              </CardTitle>
              <CardDescription className="text-xs">
                {b.location} • {b.classTiming}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 text-xs space-y-1 text-muted-foreground">
              <div>Faculty Mentor / Trainer: <strong className="text-foreground">{b.trainerName || "Faculty Incharge"}</strong></div>
              <div>Course: <strong className="text-foreground">{b.subjectName || "Core Lab Practical"}</strong></div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
