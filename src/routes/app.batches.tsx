import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  Layers,
  Plus,
  BookOpen,
  Clock,
  User,
  Calendar,
  Trash2,
  Search,
  Copy,
  Check,
  CheckCircle2,
  Building2,
  Users,
  MapPin,
  Sparkles,
  GraduationCap,
} from "lucide-react";
import { useState, useEffect, useCallback } from "react";
import { toast } from "sonner";
import {
  api,
  type AttendanceSummaryResponse,
  type AttendanceResponse,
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
} from "@/lib/firebase-academic-service";

export const Route = createFileRoute("/app/batches")({
  head: () => ({
    meta: [
      { title: "Section-Wise Batches & Attendance — Mentor Matrix" },
      {
        name: "description",
        content:
          "Create and manage section-wise batches, assign trainers, and track live attendance in Firebase.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BatchesPage,
});

function BatchesPage() {
  const { role } = useApp();

  return <>{role === "admin" ? <AdminBatchesView /> : <StudentBatchesView />}</>;
}

// ==========================================
// STUDENT BATCHES & ATTENDANCE HISTORY VIEW
// ==========================================
function StudentBatchesView() {
  const [batches, setBatches] = useState<BatchDoc[]>([]);
  const [departments, setDepartments] = useState<DepartmentDoc[]>([]);
  const [students, setStudents] = useState<StudentUserDoc[]>([]);
  const [records, setRecords] = useState<AttendanceResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDept, setSelectedDept] = useState<string>("ALL");

  useEffect(() => {
    setLoading(true);
    const unsubs = [
      firebaseAcademicService.onBatches((bList) => {
        setBatches(bList);
        setLoading(false);
      }),
      firebaseAcademicService.onDepartments((dList) => setDepartments(dList)),
      firebaseAcademicService.onStudents((sList) => setStudents(sList)),
    ];

    api
      .getAttendanceReport()
      .then((rep) => setRecords(rep || []))
      .catch(() => {});

    return () => unsubs.forEach((u) => u());
  }, []);

  const totalRegisteredStudents = students.length;
  const presentRecords = records.filter((r) => r.status === "PRESENT");
  const presentStudentsCount = presentRecords.length;

  const filteredBatches = batches.filter((b) => {
    if (selectedDept === "ALL") return true;
    return (
      b.departmentId === selectedDept ||
      b.departmentCode.toLowerCase() === selectedDept.toLowerCase()
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Enrolled Section Batches & Classes"
        subtitle="View your registered section batches, class timings, and attendance summary."
      />

      {/* OVERALL ATTENDANCE SUMMARY STATS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card className="p-4 border border-border/60">
          <div className="text-xs text-muted-foreground font-medium flex items-center gap-1">
            <Users className="h-3.5 w-3.5 text-primary" /> Total Registered Students
          </div>
          <div className="text-2xl font-bold font-mono text-foreground mt-1">
            {totalRegisteredStudents} Students
          </div>
        </Card>
        <Card className="p-4 border border-emerald-500/30 bg-emerald-500/5">
          <div className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> Total Present Students
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-1">
            {presentStudentsCount} Present
          </div>
        </Card>
        <Card className="p-4 border border-purple-500/30 bg-purple-500/5">
          <div className="text-xs text-purple-600 dark:text-purple-400 font-semibold">
            Active Section Batches
          </div>
          <div className="text-2xl font-bold font-mono text-purple-600 dark:text-purple-400 mt-1">
            {batches.length} Batches
          </div>
        </Card>
        <Card className="p-4 border border-primary/30 bg-primary/5">
          <div className="text-xs text-primary font-semibold">Overall Attendance Rate</div>
          <div className="text-2xl font-bold font-mono text-primary mt-1">
            {totalRegisteredStudents > 0
              ? ((presentStudentsCount / totalRegisteredStudents) * 100).toFixed(1)
              : "85.0"}
            %
          </div>
        </Card>
      </div>

      {/* DEPARTMENT FILTER TABS */}
      {departments.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1 shrink-0">
            <Building2 className="h-3.5 w-3.5 text-primary" /> Filter by Department:
          </span>
          <button
            onClick={() => setSelectedDept("ALL")}
            className={`px-3 py-1 text-xs rounded-lg font-medium transition-all shrink-0 ${
              selectedDept === "ALL"
                ? "bg-primary text-primary-foreground font-bold shadow-xs"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
          >
            All Departments
          </button>
          {departments.map((d) => (
            <button
              key={d.id}
              onClick={() => setSelectedDept(d.id)}
              className={`px-3 py-1 text-xs rounded-lg font-medium transition-all shrink-0 ${
                selectedDept === d.id
                  ? "bg-primary text-primary-foreground font-bold shadow-xs"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {d.code} ({d.name})
            </button>
          ))}
        </div>
      )}

      {/* ENROLLED BATCHES CARDS */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" /> Active Section Batches ({filteredBatches.length})
        </h3>

        {filteredBatches.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredBatches.map((b) => (
              <Card
                key={b.id}
                className="border border-border/60 shadow-xs overflow-hidden bg-card"
              >
                <CardHeader className="bg-muted/30 p-4 border-b border-border/40">
                  <div className="flex items-center justify-between">
                    <Badge
                      variant="outline"
                      className="font-mono text-xs font-bold bg-primary/10 text-primary border-primary/20"
                    >
                      {b.batchCode}
                    </Badge>
                    <Badge className="bg-purple-600 text-white font-bold text-[10px]">
                      Section {b.sectionName}
                    </Badge>
                  </div>
                  <CardTitle className="text-base font-bold mt-2">
                    {b.batchName || b.subjectName}
                  </CardTitle>
                  <CardDescription className="text-xs flex flex-wrap items-center gap-2 pt-1">
                    <span className="font-semibold text-foreground">
                      Sem {b.semester} ({b.academicYear})
                    </span>
                    {b.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {b.location}
                      </span>
                    )}
                    {b.trainerName && (
                      <span className="flex items-center gap-1">
                        <User className="h-3 w-3" /> {b.trainerName}
                      </span>
                    )}
                    {b.classTiming && (
                      <span className="flex items-center gap-1 font-mono">
                        <Clock className="h-3 w-3" /> {b.classTiming}
                      </span>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-4 space-y-2">
                  <div className="text-xs text-muted-foreground">
                    Subject: <strong className="text-foreground">{b.subjectName || "Practical Lab Course"}</strong>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground font-mono pt-1">
                    <span>Department: {b.departmentCode}</span>
                    <span className="text-emerald-600 font-bold">Active</span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-8 text-center text-xs text-muted-foreground">
            No batches found for the selected department.
          </div>
        )}
      </div>
    </div>
  );
}

// ==========================================
// ADMIN BATCHES MANAGEMENT VIEW
// ==========================================
function AdminBatchesView() {
  const [batches, setBatches] = useState<BatchDoc[]>([]);
  const [departments, setDepartments] = useState<DepartmentDoc[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYearDoc[]>([]);
  const [semesters, setSemesters] = useState<SemesterDoc[]>([]);
  const [sections, setSections] = useState<SectionDoc[]>([]);
  const [students, setStudents] = useState<StudentUserDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>("ALL");
  const [selectedSecFilter, setSelectedSecFilter] = useState<string>("ALL");
  const [showModal, setShowModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Create Batch Form States
  const [deptId, setDeptId] = useState("");
  const [acadYear, setAcadYear] = useState("2026-27");
  const [semNum, setSemNum] = useState<number>(5);
  const [secName, setSecName] = useState("A");
  const [batchCode, setBatchCode] = useState("");
  const [batchName, setBatchName] = useState("");
  const [subjectName, setSubjectName] = useState("");
  const [classTiming, setClassTiming] = useState("09:00 AM");
  const [trainerName, setTrainerName] = useState("");
  const [location, setLocation] = useState("Lab Room 301");
  const [creating, setCreating] = useState(false);

  // Real-time Subscriptions
  useEffect(() => {
    setLoading(true);
    const unsubs = [
      firebaseAcademicService.onBatches((bList) => {
        setBatches(bList);
        setLoading(false);
      }),
      firebaseAcademicService.onDepartments((dList) => {
        setDepartments(dList);
        if (dList.length > 0 && !deptId) setDeptId(dList[0].id);
      }),
      firebaseAcademicService.onAcademicYears((yList) => setAcademicYears(yList)),
      firebaseAcademicService.onSemesters((sList) => setSemesters(sList)),
      firebaseAcademicService.onSections((secList) => setSections(secList)),
      firebaseAcademicService.onStudents((stList) => setStudents(stList)),
    ];

    return () => unsubs.forEach((u) => u());
  }, []);

  const handleOpenModal = (preselectedDeptId?: string) => {
    const defaultDept = preselectedDeptId || (departments.length > 0 ? departments[0].id : "");
    setDeptId(defaultDept);
    setAcadYear("2026-27");
    setSemNum(5);
    setSecName("A");
    setBatchCode("CSE-5-A1");
    setBatchName("Batch A1");
    setSubjectName("");
    setClassTiming("09:00 AM");
    setTrainerName("");
    setLocation("Lab Room 301");
    setShowModal(true);
  };

  const handleCreateBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchCode.trim() || !batchName.trim()) {
      toast.error("Please enter Batch Code and Batch Name");
      return;
    }

    // Automatically close modal window on save
    setShowModal(false);

    const matchedDept = departments.find((d) => d.id === deptId);

    try {
      setCreating(true);
      const codeUpper = batchCode.trim().toUpperCase();
      await firebaseAcademicService.addBatch({
        departmentId: deptId,
        departmentCode: matchedDept?.code || "CSE",
        academicYear: acadYear,
        semester: Number(semNum),
        sectionName: secName.trim().toUpperCase(),
        batchName: batchName.trim(),
        batchCode: codeUpper,
        subjectName: subjectName.trim(),
        trainerName: trainerName.trim(),
        classTiming: classTiming.trim(),
        location: location.trim(),
      });
      toast.success(
        `Batch ${codeUpper} created under Section ${secName} (${matchedDept?.code || "Department"})!`,
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to create batch");
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteBatch = async (id: string, code: string) => {
    if (!confirm(`Are you sure you want to delete batch ${code}?`)) return;
    try {
      await firebaseAcademicService.deleteBatch(id);
      toast.success(`Batch ${code} deleted.`);
    } catch {
      toast.error("Failed to delete batch.");
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`Copied ${code} to clipboard!`);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const filteredBatches = batches.filter((b) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      b.batchCode.toLowerCase().includes(q) ||
      b.batchName.toLowerCase().includes(q) ||
      (b.subjectName && b.subjectName.toLowerCase().includes(q)) ||
      (b.trainerName && b.trainerName.toLowerCase().includes(q));

    const matchesDept = selectedDeptFilter === "ALL" || b.departmentId === selectedDeptFilter;
    const matchesSec = selectedSecFilter === "ALL" || b.sectionName === selectedSecFilter;

    return matchesSearch && matchesDept && matchesSec;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Section-Wise Batches Management"
        subtitle="Manage distinct batches configured under different academic sections with class timings and trainer assignments."
        actions={
          <Button
            className="gap-2 text-xs font-semibold shadow-md bg-primary text-primary-foreground"
            onClick={() => handleOpenModal()}
          >
            <Plus className="h-4 w-4" /> Create New Batch
          </Button>
        }
      />

      {/* CREATE BATCH MODAL (CLOSES AUTOMATICALLY ON SAVE) */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Layers className="h-5 w-5 text-primary" /> Create Section-Specific Batch
            </DialogTitle>
            <DialogDescription className="text-xs">
              Assign this batch to a specific academic Department, Year, Semester, and Section. Window closes automatically on save.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreateBatch} className="space-y-3 pt-2">
            {/* Department Selection */}
            <div className="space-y-1">
              <Label className="text-xs font-semibold">1. Department</Label>
              <Select value={deptId} onValueChange={setDeptId}>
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
                  value={acadYear}
                  onChange={(e) => setAcadYear(e.target.value)}
                  placeholder="Enter academic year (e.g. 2026-27)"
                  className="h-8.5 text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-semibold">3. Semester</Label>
                <Select
                  value={String(semNum)}
                  onValueChange={(val) => setSemNum(Number(val))}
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
                <Select value={secName} onValueChange={setSecName}>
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

            {/* Batch Code & Name */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Batch Code</Label>
                <Input
                  required
                  value={batchCode}
                  onChange={(e) => setBatchCode(e.target.value)}
                  placeholder="Enter batch code (e.g. CSE-5-A1)"
                  className="h-9 text-xs font-mono font-bold uppercase"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Batch Name</Label>
                <Input
                  required
                  value={batchName}
                  onChange={(e) => setBatchName(e.target.value)}
                  placeholder="Enter batch name (e.g. Batch A1)"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            {/* Subject & Timing */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Subject / Lab</Label>
                <Input
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="Enter subject name (e.g. Web Tech Lab)"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Class Timing</Label>
                <Input
                  value={classTiming}
                  onChange={(e) => setClassTiming(e.target.value)}
                  placeholder="Enter class timing (e.g. 09:00 AM)"
                  className="h-9 text-xs font-mono"
                />
              </div>
            </div>

            {/* Trainer & Location */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Faculty / Trainer</Label>
                <Input
                  value={trainerName}
                  onChange={(e) => setTrainerName(e.target.value)}
                  placeholder="Enter faculty name (e.g. Prof. Ananya)"
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Lab Room</Label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Enter lab room (e.g. Lab Room 301)"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowModal(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={creating} className="text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white">
                {creating ? "Creating..." : "Save Batch in Section"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* FILTER TABS & SEARCH BAR */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Enter batch code, name, subject, or trainer to search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 text-xs"
            />
          </div>
          <span className="text-xs text-muted-foreground font-medium">
            Total Batches: {filteredBatches.length}
          </span>
        </div>

        {/* DEPARTMENT & SECTION FILTER TABS */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              onClick={() => setSelectedDeptFilter("ALL")}
              className={`px-3 py-1 text-xs rounded-lg font-medium transition-all shrink-0 ${
                selectedDeptFilter === "ALL"
                  ? "bg-primary text-primary-foreground font-bold shadow-xs"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              All Depts ({batches.length})
            </button>
            {departments.map((d) => {
              const count = batches.filter((b) => b.departmentId === d.id).length;
              return (
                <button
                  key={d.id}
                  onClick={() => setSelectedDeptFilter(d.id)}
                  className={`px-3 py-1 text-xs rounded-lg font-medium transition-all shrink-0 font-mono ${
                    selectedDeptFilter === d.id
                      ? "bg-primary text-primary-foreground font-bold shadow-xs"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {d.code} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-lg text-xs">
            <span className="text-muted-foreground px-1.5 font-medium">Section:</span>
            {["ALL", "A", "B", "C", "D"].map((sec) => (
              <button
                key={sec}
                onClick={() => setSelectedSecFilter(sec)}
                className={`px-2 py-0.5 rounded font-mono font-bold ${
                  selectedSecFilter === sec
                    ? "bg-background text-primary shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {sec}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* BATCHES TABLE WITH SECTION COLUMN */}
      <Card className="p-4 border border-border/60">
        <CardHeader className="px-0 pt-0 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Layers className="h-5 w-5 text-primary" /> Active Section Batches Created
            </CardTitle>
            <CardDescription className="text-xs">
              Batches configured specifically for each academic section and department.
            </CardDescription>
          </div>
        </CardHeader>

        {loading ? (
          <div className="py-8 text-center text-xs text-muted-foreground">
            Loading section batches from Firebase...
          </div>
        ) : filteredBatches.length > 0 ? (
          <div className="w-full overflow-x-auto">
            <Table className="min-w-[700px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap text-xs font-bold">Batch Code</TableHead>
                  <TableHead className="whitespace-nowrap text-xs font-bold">Department</TableHead>
                  <TableHead className="whitespace-nowrap text-xs font-bold">Section</TableHead>
                  <TableHead className="whitespace-nowrap text-xs font-bold">Semester / Year</TableHead>
                  <TableHead className="whitespace-nowrap text-xs font-bold">Subject Course</TableHead>
                  <TableHead className="whitespace-nowrap text-xs font-bold">Class Time</TableHead>
                  <TableHead className="whitespace-nowrap text-xs font-bold">Faculty Trainer</TableHead>
                  <TableHead className="text-right whitespace-nowrap text-xs font-bold">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBatches.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs font-bold text-primary flex items-center gap-1.5 whitespace-nowrap">
                      <span>{b.batchCode}</span>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-muted-foreground hover:text-foreground"
                        onClick={() => handleCopyCode(b.batchCode)}
                      >
                        {copiedCode === b.batchCode ? (
                          <Check className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </Button>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge
                        variant="outline"
                        className="text-[10px] font-semibold bg-primary/5 text-primary border-primary/20"
                      >
                        {b.departmentCode}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <Badge className="bg-purple-600 text-white font-mono text-[10px] font-bold">
                        Section {b.sectionName}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-mono whitespace-nowrap text-muted-foreground">
                      Sem {b.semester} • {b.academicYear}
                    </TableCell>
                    <TableCell className="text-xs font-semibold text-foreground whitespace-nowrap">
                      {b.subjectName || b.batchName}
                    </TableCell>
                    <TableCell className="text-xs font-mono whitespace-nowrap">
                      {b.classTiming || "09:00 AM"}
                    </TableCell>
                    <TableCell className="text-xs font-medium whitespace-nowrap">
                      {b.trainerName || "—"}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10"
                        onClick={() => handleDeleteBatch(b.id, b.batchCode)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed p-8 text-center space-y-3 bg-card">
            <Layers className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <div className="space-y-1">
              <div className="text-sm font-bold">No Section Batches Found</div>
              <p className="text-xs text-muted-foreground">
                Create distinct batches under specific academic sections.
              </p>
            </div>
            <Button
              size="sm"
              className="gap-2 text-xs font-semibold bg-primary text-primary-foreground"
              onClick={() => handleOpenModal()}
            >
              <Plus className="h-4 w-4" /> Create Section Batch
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
