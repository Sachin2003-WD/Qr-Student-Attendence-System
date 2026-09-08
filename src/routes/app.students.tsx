import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useApp } from "@/lib/app-context";
import { useState, useEffect } from "react";
import {
  Search,
  Users,
  UserCheck,
  UserX,
  UserPlus,
  Building2,
  Calendar,
  Layers,
  GraduationCap,
  Sparkles,
  Filter,
  Check,
  Award,
} from "lucide-react";
import { toast } from "sonner";
import {
  firebaseAcademicService,
  type StudentUserDoc,
  type FacultyUserDoc,
  type DepartmentDoc,
  type AcademicYearDoc,
} from "@/lib/firebase-academic-service";

export const Route = createFileRoute("/app/students")({
  head: () => ({
    meta: [
      { title: "Student Directory & Mentor Assignment — Mentor Matrix" },
      {
        name: "description",
        content:
          "Manage student records, filter by academic hierarchy, and assign faculty mentors.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StudentDirectoryPage,
});

function StudentDirectoryPage() {
  const { role, userName } = useApp();

  // Firebase Real-time State
  const [students, setStudents] = useState<StudentUserDoc[]>([]);
  const [mentors, setMentors] = useState<FacultyUserDoc[]>([]);
  const [departments, setDepartments] = useState<DepartmentDoc[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYearDoc[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [yearFilter, setYearFilter] = useState("ALL");
  const [semFilter, setSemFilter] = useState("ALL");
  const [secFilter, setSecFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | ASSIGNED | UNASSIGNED

  // Mentor Assignment Modal State (Strict 1-to-1 Selection)
  const [selectedStudentForAssignment, setSelectedStudentForAssignment] =
    useState<StudentUserDoc | null>(null);
  const [selectedMentorId, setSelectedMentorId] = useState<string | null>(null);
  const [assigningLoading, setAssigningLoading] = useState(false);

  // Subscribe to Firestore Real-time Listeners
  useEffect(() => {
    setLoading(true);
    const unsubs = [
      firebaseAcademicService.onStudents((data) => {
        setStudents(data);
        setLoading(false);
      }),
      firebaseAcademicService.onMentors((data) => setMentors(data)),
      firebaseAcademicService.onDepartments((data) => setDepartments(data)),
      firebaseAcademicService.onAcademicYears((data) => setAcademicYears(data)),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, []);

  // Filtered Students Calculation
  const filteredStudents = students.filter((s) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.usn.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q);

    const matchesDept =
      deptFilter === "ALL" ||
      s.departmentId === deptFilter ||
      s.departmentName?.toLowerCase().includes(deptFilter.toLowerCase());

    const matchesYear = yearFilter === "ALL" || s.academicYear === yearFilter;

    const matchesSem = semFilter === "ALL" || String(s.semester) === semFilter;

    const matchesSec = secFilter === "ALL" || s.section.toUpperCase() === secFilter.toUpperCase();

    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "ASSIGNED" && Boolean(s.mentorId)) ||
      (statusFilter === "UNASSIGNED" && !s.mentorId);

    return matchesSearch && matchesDept && matchesYear && matchesSem && matchesSec && matchesStatus;
  });

  // Metrics
  const totalStudents = students.length;
  const assignedCount = students.filter((s) => Boolean(s.mentorId)).length;
  const unassignedCount = totalStudents - assignedCount;

  // Open Assign Modal for Specific Student
  const handleOpenAssignModal = (student: StudentUserDoc) => {
    setSelectedStudentForAssignment(student);
    // If student already has a mentor, pre-select it; otherwise null
    setSelectedMentorId(student.mentorId || (mentors.length > 0 ? mentors[0].id : null));
  };

  // Submit Mentor Assignment
  const handleConfirmAssignment = async () => {
    if (!selectedStudentForAssignment || !selectedMentorId) {
      toast.error("Please select a faculty mentor to assign.");
      return;
    }

    try {
      setAssigningLoading(true);
      const res = await firebaseAcademicService.assignMentor(
        selectedStudentForAssignment.id,
        selectedMentorId,
        userName || "Admin",
      );
      toast.success(
        `Assigned ${res.mentorName} as mentor for ${res.studentName} successfully!`,
      );
      setSelectedStudentForAssignment(null);
      setSelectedMentorId(null);
    } catch (err: any) {
      toast.error(err.message || "Failed to assign mentor. Please try again.");
    } finally {
      setAssigningLoading(false);
    }
  };

  // Unassign Mentor
  const handleUnassignMentor = async (student: StudentUserDoc) => {
    if (!confirm(`Unassign mentor for ${student.name}?`)) return;
    try {
      await firebaseAcademicService.unassignMentor(student.id);
      toast.success(`Mentor removed for ${student.name}.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to unassign mentor.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Directory & Mentor Assignment"
        subtitle="Manage enrolled students, filter by academic structure, and assign faculty mentors."
      />

      {/* TOP SUMMARY STATS */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Total Students</span>
              <div className="text-2xl font-bold font-mono text-foreground">{totalStudents}</div>
              <span className="text-[11px] text-muted-foreground">Enrolled in Firestore</span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Users className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-emerald-500/30 bg-emerald-500/5 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                Assigned Students
              </span>
              <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                {assignedCount}
              </div>
              <span className="text-[11px] text-muted-foreground">With active mentor</span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600">
              <UserCheck className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-amber-500/30 bg-amber-500/5 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-amber-600 dark:text-amber-400">
                Unassigned Students
              </span>
              <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
                {unassignedCount}
              </div>
              <span className="text-[11px] text-amber-600 font-medium">Require mentor assignment</span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-500/10 text-amber-600">
              <UserX className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* FILTER HUB */}
      <Card className="border-border/80 shadow-xs p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-foreground">
          <Filter className="h-4 w-4 text-primary" /> Filter Students by Academic Hierarchy
        </div>

        <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6">
          {/* 1. Search */}
          <div className="space-y-1 sm:col-span-2">
            <label className="text-[11px] font-semibold text-muted-foreground">Search</label>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Enter student name, USN, or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8.5 text-xs pl-8"
              />
            </div>
          </div>

          {/* 2. Department */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">Department</label>
            <Select value={deptFilter} onValueChange={setDeptFilter}>
              <SelectTrigger className="h-8.5 text-xs">
                <SelectValue placeholder="All Depts" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 3. Academic Year */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">Academic Year</label>
            <Select value={yearFilter} onValueChange={setYearFilter}>
              <SelectTrigger className="h-8.5 text-xs font-mono">
                <SelectValue placeholder="All Years" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Years</SelectItem>
                {academicYears.map((y) => (
                  <SelectItem key={y.id} value={y.year}>
                    {y.year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 4. Semester */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">Semester</label>
            <Select value={semFilter} onValueChange={setSemFilter}>
              <SelectTrigger className="h-8.5 text-xs">
                <SelectValue placeholder="All Semesters" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Semesters</SelectItem>
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <SelectItem key={s} value={String(s)}>
                    Sem {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* 5. Mentor Status */}
          <div className="space-y-1">
            <label className="text-[11px] font-semibold text-muted-foreground">Mentor Status</label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-8.5 text-xs">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Students</SelectItem>
                <SelectItem value="ASSIGNED">Assigned Only</SelectItem>
                <SelectItem value="UNASSIGNED">Unassigned Only</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* STUDENT DIRECTORY ROSTER TABLE */}
      <Card className="border-border/80 shadow-xs overflow-hidden">
        <CardHeader className="pb-3 border-b border-border/40 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" /> Enrolled Students Roster
            </CardTitle>
            <CardDescription className="text-xs">
              Showing {filteredStudents.length} of {totalStudents} registered students.
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className="font-mono text-xs text-emerald-600 bg-emerald-500/10 border-emerald-500/20"
          >
            Live Firestore Sync
          </Badge>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="p-10 text-center text-xs text-muted-foreground animate-pulse">
              Loading student directory from Firebase...
            </div>
          ) : filteredStudents.length > 0 ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs font-bold">Student Name & Email</TableHead>
                    <TableHead className="text-xs font-bold">USN / Roll No</TableHead>
                    <TableHead className="text-xs font-bold">Department</TableHead>
                    <TableHead className="text-xs font-bold">Year / Sem / Sec</TableHead>
                    <TableHead className="text-xs font-bold">Assigned Mentor</TableHead>
                    <TableHead className="text-right text-xs font-bold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.map((student) => {
                    const isAssigned = Boolean(student.mentorId);

                    return (
                      <TableRow key={student.id} className="hover:bg-muted/30">
                        {/* Student Name */}
                        <TableCell className="text-xs font-semibold">
                          <div className="flex items-center gap-2.5">
                            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary font-bold">
                              {student.name.charAt(0)}
                            </div>
                            <div>
                              <div className="text-foreground">{student.name}</div>
                              <div className="text-[11px] text-muted-foreground font-mono">
                                {student.email}
                              </div>
                            </div>
                          </div>
                        </TableCell>

                        {/* USN */}
                        <TableCell className="text-xs font-mono font-bold text-primary">
                          {student.usn}
                        </TableCell>

                        {/* Department */}
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="font-mono text-[10px] bg-muted/50 border-border"
                          >
                            {student.departmentName || "Engineering"}
                          </Badge>
                        </TableCell>

                        {/* Academic Hierarchy */}
                        <TableCell className="text-xs font-mono">
                          <span className="text-muted-foreground">{student.academicYear}</span>
                          <span className="mx-1">•</span>
                          <span className="font-bold text-foreground">Sem {student.semester}</span>
                          <span className="mx-1">•</span>
                          <span className="font-bold text-primary">Sec {student.section}</span>
                        </TableCell>

                        {/* Assigned Mentor */}
                        <TableCell>
                          {isAssigned ? (
                            <div className="space-y-0.5">
                              <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-semibold gap-1">
                                <Award className="h-3 w-3" />
                                {student.mentorName || "Faculty Mentor"}
                              </Badge>
                            </div>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-[10px] font-semibold text-amber-600 bg-amber-500/10 border-amber-500/30"
                            >
                              Not Assigned Yet
                            </Badge>
                          )}
                        </TableCell>

                        {/* Actions */}
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant={isAssigned ? "outline" : "default"}
                              className={`h-7 text-xs font-semibold px-2.5 ${
                                !isAssigned
                                  ? "bg-primary hover:bg-primary/90 text-primary-foreground"
                                  : ""
                              }`}
                              onClick={() => handleOpenAssignModal(student)}
                            >
                              <UserPlus className="h-3 w-3 mr-1" />
                              {isAssigned ? "Change Mentor" : "Assign Mentor"}
                            </Button>

                            {isAssigned && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 px-2"
                                onClick={() => handleUnassignMentor(student)}
                              >
                                Unassign
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="p-10 border border-dashed rounded-xl text-center text-xs text-muted-foreground space-y-2">
              <Users className="h-8 w-8 mx-auto text-muted-foreground/50" />
              <div className="text-sm font-medium">No Students Found</div>
              <p className="text-muted-foreground max-w-sm mx-auto">
                No registered students matched your current filter criteria.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ASSIGN MENTOR MODAL (1-TO-1 SELECTION - BUG-FREE) */}
      <Dialog
        open={Boolean(selectedStudentForAssignment)}
        onOpenChange={(open) => !open && setSelectedStudentForAssignment(null)}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <UserPlus className="h-5 w-5 text-primary" /> Assign Faculty Mentor
            </DialogTitle>
            <DialogDescription className="text-xs">
              Assign a verified faculty mentor for student academic tracking.
            </DialogDescription>
          </DialogHeader>

          {selectedStudentForAssignment && (
            <div className="space-y-4 pt-2">
              {/* Selected Student Info Banner */}
              <div className="p-3 rounded-xl border border-primary/20 bg-primary/5 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground">
                    {selectedStudentForAssignment.name}
                  </span>
                  <span className="font-mono font-bold text-primary">
                    {selectedStudentForAssignment.usn}
                  </span>
                </div>
                <div className="text-muted-foreground font-mono text-[11px]">
                  {selectedStudentForAssignment.departmentName} •{" "}
                  {selectedStudentForAssignment.academicYear} • Sem{" "}
                  {selectedStudentForAssignment.semester} • Sec{" "}
                  {selectedStudentForAssignment.section}
                </div>
              </div>

              {/* Mentors Radio List */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground">
                  Select Faculty Mentor (1 Mentor):
                </label>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {mentors.map((m) => {
                    const isSelected = selectedMentorId === m.id;

                    return (
                      <div
                        key={m.id}
                        onClick={() => setSelectedMentorId(m.id)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                          isSelected
                            ? "border-primary bg-primary/10 ring-2 ring-primary/40 shadow-xs"
                            : "border-border/70 hover:border-primary/40 bg-card"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl font-bold text-xs ${
                              isSelected
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            {m.name.charAt(0)}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                              <span>{m.name}</span>
                              <Badge variant="outline" className="text-[9px] font-mono">
                                {m.departmentName || "Faculty"}
                              </Badge>
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {m.designation || "Faculty Mentor"} • {m.email}
                            </div>
                          </div>
                        </div>

                        <div
                          className={`h-5 w-5 shrink-0 rounded-full border flex items-center justify-center ${
                            isSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/40"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedStudentForAssignment(null)}
                  className="text-xs"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={!selectedMentorId || assigningLoading}
                  onClick={handleConfirmAssignment}
                  className="text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground"
                >
                  {assigningLoading ? "Assigning in Firebase…" : "Confirm Mentor Assignment"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
