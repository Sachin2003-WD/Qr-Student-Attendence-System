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
  Building2,
  Plus,
  Users,
  CheckCircle2,
  Trash2,
  Edit2,
  Calendar,
  Layers,
  GraduationCap,
  Sparkles,
  Award,
  BookOpen,
  Clock,
  MapPin,
  X,
} from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";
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

export const Route = createFileRoute("/app/departments")({
  head: () => ({
    meta: [
      { title: "Academic Structure & Section Batches — Mentor Matrix" },
      {
        name: "description",
        content:
          "Manage College Academic Hierarchy: Departments, Academic Years, Semesters, Sections, and Section-Wise Batches.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AcademicStructurePage,
});

function AcademicStructurePage() {
  const { role } = useApp();

  // Firebase Realtime State
  const [departments, setDepartments] = useState<DepartmentDoc[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYearDoc[]>([]);
  const [semesters, setSemesters] = useState<SemesterDoc[]>([]);
  const [sections, setSections] = useState<SectionDoc[]>([]);
  const [batches, setBatches] = useState<BatchDoc[]>([]);
  const [students, setStudents] = useState<StudentUserDoc[]>([]);
  const [mentors, setMentors] = useState<FacultyUserDoc[]>([]);
  const [loading, setLoading] = useState(true);

  // Active View Filter
  const [selectedDeptId, setSelectedDeptId] = useState<string>("ALL");

  // Modal 1: Add/Edit Department
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentDoc | null>(null);
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [deptDesc, setDeptDesc] = useState("");

  // Modal 2: Add Academic Year
  const [showYearModal, setShowYearModal] = useState(false);
  const [yearDeptId, setYearDeptId] = useState("");
  const [yearInput, setYearInput] = useState("");

  // Modal 3: Add Semester
  const [showSemModal, setShowSemModal] = useState(false);
  const [semDeptId, setSemDeptId] = useState("");
  const [semYear, setSemYear] = useState("");
  const [semNumber, setSemNumber] = useState<number>(1);

  // Modal 4: Add Section
  const [showSecModal, setShowSecModal] = useState(false);
  const [secDeptId, setSecDeptId] = useState("");
  const [secYear, setSecYear] = useState("");
  const [secSem, setSecSem] = useState<number>(1);
  const [secName, setSecName] = useState("");

  // Modal 5: Add Section-Wise Batch
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [batchDeptId, setBatchDeptId] = useState("");
  const [batchYear, setBatchYear] = useState("");
  const [batchSem, setBatchSem] = useState<number>(1);
  const [batchSecName, setBatchSecName] = useState("A");
  const [batchName, setBatchName] = useState("");
  const [batchCode, setBatchCode] = useState("");
  const [batchSubject, setBatchSubject] = useState("");
  const [batchTrainer, setBatchTrainer] = useState("");
  const [batchTime, setBatchTime] = useState("09:00 AM");
  const [batchLocation, setBatchLocation] = useState("Lab Room 101");

  // Section Detail Modal
  const [selectedSectionForDetail, setSelectedSectionForDetail] = useState<SectionDoc | null>(null);

  // Real-time Firestore Subscriptions
  useEffect(() => {
    setLoading(true);
    const unsubs = [
      firebaseAcademicService.onDepartments((depts) => {
        setDepartments(depts);
        if (depts.length > 0 && selectedDeptId === "ALL") {
          setSelectedDeptId(depts[0].id);
        }
        setLoading(false);
      }),
      firebaseAcademicService.onAcademicYears((years) => setAcademicYears(years)),
      firebaseAcademicService.onSemesters((sems) => setSemesters(sems)),
      firebaseAcademicService.onSections((secs) => setSections(secs)),
      firebaseAcademicService.onBatches((bList) => setBatches(bList)),
      firebaseAcademicService.onStudents((stus) => setStudents(stus)),
      firebaseAcademicService.onMentors((facs) => setMentors(facs)),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, []);

  // ==========================================
  // MODAL ACTION HANDLERS (AUTO-CLOSE WINDOW ON SUBMIT)
  // ==========================================

  // 1. Department CRUD
  const handleOpenAddDept = () => {
    setEditingDept(null);
    setDeptName("");
    setDeptCode("");
    setDeptDesc("");
    setShowDeptModal(true);
  };

  const handleOpenEditDept = (dept: DepartmentDoc) => {
    setEditingDept(dept);
    setDeptName(dept.name);
    setDeptCode(dept.code);
    setDeptDesc(dept.description || "");
    setShowDeptModal(true);
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || !deptCode.trim()) {
      toast.error("Please enter Department Name and Code.");
      return;
    }

    // Automatically close modal window
    setShowDeptModal(false);

    try {
      if (editingDept) {
        await firebaseAcademicService.updateDepartment(editingDept.id, {
          name: deptName.trim(),
          code: deptCode.trim().toUpperCase(),
          description: deptDesc.trim(),
        });
        toast.success(`Department ${deptCode.toUpperCase()} updated successfully.`);
      } else {
        await firebaseAcademicService.addDepartment({
          name: deptName.trim(),
          code: deptCode.trim().toUpperCase(),
          description: deptDesc.trim(),
        });
        toast.success(`Department ${deptCode.toUpperCase()} created successfully.`);
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to save department.");
    }
  };

  const handleDeleteDept = async (dept: DepartmentDoc) => {
    if (
      !confirm(
        `Are you sure you want to delete ${dept.code} (${dept.name})?\nAll years, semesters, sections, and batches under this department will be removed.`,
      )
    ) {
      return;
    }

    try {
      await firebaseAcademicService.deleteDepartment(dept.id);
      toast.success(`Department ${dept.code} deleted.`);
      if (selectedDeptId === dept.id) {
        const remaining = departments.filter((d) => d.id !== dept.id);
        setSelectedDeptId(remaining.length > 0 ? remaining[0].id : "ALL");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to delete department.");
    }
  };

  // 2. Academic Year CRUD
  const handleOpenAddYear = (deptId?: string) => {
    setYearDeptId(deptId || (selectedDeptId !== "ALL" ? selectedDeptId : departments[0]?.id || ""));
    setYearInput("2026-27");
    setShowYearModal(true);
  };

  const handleSaveYear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!yearDeptId || !yearInput.trim()) {
      toast.error("Please specify department and academic year.");
      return;
    }

    // Automatically close modal window
    setShowYearModal(false);

    const matchedDept = departments.find((d) => d.id === yearDeptId);
    try {
      await firebaseAcademicService.addAcademicYear({
        departmentId: yearDeptId,
        departmentCode: matchedDept?.code || "DEPT",
        year: yearInput.trim(),
      });
      toast.success(`Academic Year ${yearInput.trim()} added under ${matchedDept?.code}.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to add academic year.");
    }
  };

  const handleDeleteYear = async (yearDoc: AcademicYearDoc) => {
    if (
      !confirm(
        `Delete Academic Year ${yearDoc.year}? Semesters, sections, and batches under it will also be deleted.`,
      )
    ) {
      return;
    }
    try {
      await firebaseAcademicService.deleteAcademicYear(yearDoc.id);
      toast.success(`Academic Year ${yearDoc.year} removed.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete academic year.");
    }
  };

  // 3. Semester CRUD
  const handleOpenAddSem = (deptId: string, year: string) => {
    setSemDeptId(deptId);
    setSemYear(year);
    setSemNumber(1);
    setShowSemModal(true);
  };

  const handleSaveSem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!semDeptId || !semYear || !semNumber) {
      toast.error("Please fill all semester fields.");
      return;
    }

    // Automatically close modal window
    setShowSemModal(false);

    try {
      await firebaseAcademicService.addSemester({
        departmentId: semDeptId,
        academicYear: semYear,
        semesterNumber: Number(semNumber),
      });
      toast.success(`Semester ${semNumber} added for ${semYear}.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to add semester.");
    }
  };

  const handleDeleteSem = async (semDoc: SemesterDoc) => {
    if (
      !confirm(
        `Delete Semester ${semDoc.semesterNumber} for ${semDoc.academicYear}? Sections and batches under it will be deleted.`,
      )
    ) {
      return;
    }
    try {
      await firebaseAcademicService.deleteSemester(semDoc.id);
      toast.success(`Semester ${semDoc.semesterNumber} removed.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete semester.");
    }
  };

  // 4. Section CRUD
  const handleOpenAddSec = (deptId: string, year: string, semNum: number) => {
    setSecDeptId(deptId);
    setSecYear(year);
    setSecSem(semNum);
    setSecName("A");
    setShowSecModal(true);
  };

  const handleSaveSec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secDeptId || !secYear || !secSem || !secName.trim()) {
      toast.error("Please enter section name.");
      return;
    }

    // Automatically close modal window
    setShowSecModal(false);

    const matchedDept = departments.find((d) => d.id === secDeptId);
    try {
      await firebaseAcademicService.addSection({
        departmentId: secDeptId,
        departmentCode: matchedDept?.code || "DEPT",
        academicYear: secYear,
        semester: Number(secSem),
        name: secName.trim().toUpperCase(),
      });
      toast.success(`Section ${secName.trim().toUpperCase()} added.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to add section.");
    }
  };

  const handleDeleteSec = async (secDoc: SectionDoc) => {
    if (!confirm(`Delete Section ${secDoc.name} and all its batches?`)) return;
    try {
      await firebaseAcademicService.deleteSection(secDoc.id);
      toast.success(`Section ${secDoc.name} deleted.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete section.");
    }
  };

  // 5. Section-Wise Batch CRUD
  const handleOpenAddBatch = (sec: SectionDoc) => {
    setBatchDeptId(sec.departmentId);
    setBatchYear(sec.academicYear);
    setBatchSem(sec.semester);
    setBatchSecName(sec.name);
    setBatchName(`Batch ${sec.name}1`);
    setBatchCode(`${sec.departmentCode || "CSE"}-${sec.semester}-${sec.name}1`);
    setBatchSubject("");
    setBatchTrainer(mentors[0]?.name || "Faculty Lead");
    setBatchTime("09:00 AM");
    setBatchLocation("Lab Block 3");
    setShowBatchModal(true);
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchCode.trim() || !batchName.trim()) {
      toast.error("Please enter Batch Name and Code.");
      return;
    }

    // Automatically close modal window
    setShowBatchModal(false);

    const matchedDept = departments.find((d) => d.id === batchDeptId);
    try {
      await firebaseAcademicService.addBatch({
        departmentId: batchDeptId,
        departmentCode: matchedDept?.code || "DEPT",
        academicYear: batchYear,
        semester: Number(batchSem),
        sectionName: batchSecName.trim().toUpperCase(),
        batchName: batchName.trim(),
        batchCode: batchCode.trim().toUpperCase(),
        subjectName: batchSubject.trim(),
        trainerName: batchTrainer.trim(),
        classTiming: batchTime.trim(),
        location: batchLocation.trim(),
      });
      toast.success(
        `Batch ${batchCode.trim().toUpperCase()} created under Section ${batchSecName}!`,
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to create batch.");
    }
  };

  const handleDeleteBatch = async (batchDoc: BatchDoc) => {
    if (!confirm(`Delete Batch ${batchDoc.batchCode}?`)) return;
    try {
      await firebaseAcademicService.deleteBatch(batchDoc.id);
      toast.success(`Batch ${batchDoc.batchCode} deleted.`);
    } catch (err: any) {
      toast.error(err.message || "Failed to delete batch.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Structure"
        subtitle="Manage departments, academic years, semesters, and sections."
        actions={
          role === "admin" ? (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                className="gap-1.5 text-xs font-semibold bg-primary text-primary-foreground shadow-xs"
                onClick={handleOpenAddDept}
              >
                <Plus className="h-4 w-4" /> Add Department
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 text-xs font-semibold"
                onClick={() => handleOpenAddYear()}
              >
                <Plus className="h-4 w-4" /> Add Academic Year
              </Button>
            </div>
          ) : undefined
        }
      />

      {/* TOP ANALYTICS OVERVIEW CARDS */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Departments</span>
              <div className="text-2xl font-bold text-foreground font-mono">
                {departments.length}
              </div>
              <span className="text-[11px] text-muted-foreground">Academic Branches</span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Building2 className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Academic Years</span>
              <div className="text-2xl font-bold text-purple-600 font-mono">
                {academicYears.length}
              </div>
              <span className="text-[11px] text-muted-foreground">Configured Batches</span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-purple-500/10 text-purple-600">
              <Calendar className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Sections</span>
              <div className="text-2xl font-bold text-emerald-600 font-mono">{sections.length}</div>
              <span className="text-[11px] text-muted-foreground">Across all semesters</span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-600">
              <Layers className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Section Batches</span>
              <div className="text-2xl font-bold text-primary font-mono">{batches.length}</div>
              <span className="text-[11px] text-muted-foreground">Lab & class groups</span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
              <BookOpen className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs font-medium text-muted-foreground">Enrolled Students</span>
              <div className="text-2xl font-bold text-blue-600 font-mono">{students.length}</div>
              <span className="text-[11px] text-muted-foreground">
                {students.filter((s) => s.mentorId).length} Mentored
              </span>
            </div>
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-500/10 text-blue-600">
              <GraduationCap className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* DEPARTMENT SELECTOR & CONTROLS */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-card p-3 rounded-2xl border border-border/80 shadow-xs">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <Button
            size="sm"
            variant={selectedDeptId === "ALL" ? "default" : "outline"}
            onClick={() => setSelectedDeptId("ALL")}
            className="text-xs font-bold shrink-0 rounded-xl"
          >
            All Departments
          </Button>
          {departments.map((d) => (
            <Button
              key={d.id}
              size="sm"
              variant={selectedDeptId === d.id ? "default" : "outline"}
              onClick={() => setSelectedDeptId(d.id)}
              className="text-xs font-semibold shrink-0 rounded-xl font-mono"
            >
              {d.code}
            </Button>
          ))}
        </div>

        {role === "admin" && (
          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="outline"
              onClick={handleOpenAddDept}
              className="text-xs font-semibold gap-1"
            >
              <Plus className="h-3.5 w-3.5" /> Department
            </Button>
          </div>
        )}
      </div>

      {/* HIERARCHICAL TREE EXPLORER WITH SECTION BATCHES */}
      <div className="space-y-6">
        {departments
          .filter((d) => selectedDeptId === "ALL" || d.id === selectedDeptId)
          .map((dept) => {
            const deptYears = academicYears.filter((y) => y.departmentId === dept.id);
            const deptStudents = students.filter(
              (s) => s.departmentId === dept.id || s.departmentName === dept.name,
            );

            return (
              <Card
                key={dept.id}
                className="border border-border/80 shadow-xs overflow-hidden rounded-2xl bg-card"
              >
                {/* Department Header */}
                <div className="p-4 sm:p-5 bg-muted/30 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary font-bold">
                      <Building2 className="h-6 w-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-foreground">{dept.name}</h3>
                        <Badge className="font-mono text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                          {dept.code}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {dept.description || "Academic Branch"} •{" "}
                        <strong className="text-foreground">
                          {deptStudents.length} Students Enrolled
                        </strong>
                      </p>
                    </div>
                  </div>

                  {role === "admin" && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleOpenAddYear(dept.id)}
                        className="h-8 text-xs gap-1 font-semibold text-primary"
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Academic Year
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleOpenEditDept(dept)}
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDeleteDept(dept)}
                        className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                {/* Academic Years & Semesters & Sections Tree Content */}
                <CardContent className="p-4 sm:p-5 space-y-5">
                  {deptYears.length > 0 ? (
                    deptYears.map((yearDoc) => {
                      const yearSemesters = semesters.filter(
                        (s) => s.departmentId === dept.id && s.academicYear === yearDoc.year,
                      );

                      return (
                        <div
                          key={yearDoc.id}
                          className="rounded-xl border border-border/70 p-4 bg-background space-y-4"
                        >
                          {/* Year Header */}
                          <div className="flex items-center justify-between border-b border-border/40 pb-2">
                            <div className="flex items-center gap-2">
                              <Calendar className="h-4 w-4 text-purple-600" />
                              <span className="font-mono text-sm font-bold text-foreground">
                                Academic Year: {yearDoc.year}
                              </span>
                              <Badge variant="outline" className="text-[10px] font-medium">
                                {yearSemesters.length} Semesters
                              </Badge>
                            </div>

                            {role === "admin" && (
                              <div className="flex items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleOpenAddSem(dept.id, yearDoc.year)}
                                  className="h-7 text-xs text-primary hover:text-primary font-semibold px-2"
                                >
                                  + Add Semester
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  onClick={() => handleDeleteYear(yearDoc)}
                                  className="h-7 w-7 text-rose-500 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </div>

                          {/* Semesters Grid */}
                          {yearSemesters.length > 0 ? (
                            <div className="grid gap-4 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
                              {yearSemesters.map((semDoc) => {
                                const semSections = sections.filter(
                                  (sec) =>
                                    sec.departmentId === dept.id &&
                                    sec.academicYear === yearDoc.year &&
                                    sec.semester === semDoc.semesterNumber,
                                );

                                return (
                                  <div
                                    key={semDoc.id}
                                    className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-3"
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-xs text-foreground flex items-center gap-1.5">
                                        <Layers className="h-3.5 w-3.5 text-primary" />
                                        Semester {semDoc.semesterNumber}
                                      </span>
                                      {role === "admin" && (
                                        <div className="flex items-center gap-1">
                                          <Button
                                            size="sm"
                                            variant="ghost"
                                            onClick={() =>
                                              handleOpenAddSec(
                                                dept.id,
                                                yearDoc.year,
                                                semDoc.semesterNumber,
                                              )
                                            }
                                            className="h-6 text-[10px] text-primary font-bold px-1.5"
                                          >
                                            + Section
                                          </Button>
                                          <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={() => handleDeleteSem(semDoc)}
                                            className="h-6 w-6 text-rose-500"
                                          >
                                            <Trash2 className="h-3 w-3" />
                                          </Button>
                                        </div>
                                      )}
                                    </div>

                                    {/* Sections & Different Batches List */}
                                    {semSections.length > 0 ? (
                                      <div className="space-y-2.5 pt-1">
                                        {semSections.map((sec) => {
                                          const secStudents = students.filter(
                                            (st) =>
                                              st.departmentId === dept.id &&
                                              st.academicYear === yearDoc.year &&
                                              st.semester === semDoc.semesterNumber &&
                                              st.section === sec.name,
                                          );
                                          const assignedCount = secStudents.filter(
                                            (st) => st.mentorId,
                                          ).length;

                                          // Distinct Batches under this Section
                                          const secBatches = batches.filter(
                                            (b) =>
                                              b.departmentId === dept.id &&
                                              b.academicYear === yearDoc.year &&
                                              b.semester === semDoc.semesterNumber &&
                                              b.sectionName === sec.name,
                                          );

                                          return (
                                            <div
                                              key={sec.id}
                                              className="p-3 rounded-xl border border-border/70 bg-card space-y-2"
                                            >
                                              <div className="flex items-center justify-between">
                                                <div
                                                  onClick={() => setSelectedSectionForDetail(sec)}
                                                  className="cursor-pointer group flex items-center gap-1.5"
                                                >
                                                  <span className="font-mono font-bold text-xs text-primary group-hover:underline">
                                                    Section {sec.name}
                                                  </span>
                                                  <span className="text-[10px] text-muted-foreground">
                                                    ({secStudents.length} Students)
                                                  </span>
                                                </div>

                                                <div className="flex items-center gap-1">
                                                  {role === "admin" && (
                                                    <Button
                                                      size="sm"
                                                      variant="ghost"
                                                      onClick={() => handleOpenAddBatch(sec)}
                                                      className="h-6 text-[10px] text-purple-600 hover:text-purple-700 font-bold px-1.5"
                                                    >
                                                      + Batch
                                                    </Button>
                                                  )}
                                                  {role === "admin" && (
                                                    <button
                                                      onClick={() => handleDeleteSec(sec)}
                                                      className="text-rose-500 hover:text-rose-700 p-1"
                                                    >
                                                      <Trash2 className="h-3 w-3" />
                                                    </button>
                                                  )}
                                                </div>
                                              </div>

                                              {/* Batches in this Section */}
                                              <div className="space-y-1">
                                                <div className="text-[10px] font-semibold text-muted-foreground flex items-center gap-1">
                                                  <BookOpen className="h-3 w-3 text-purple-600" />{" "}
                                                  Section Batches ({secBatches.length}):
                                                </div>

                                                {secBatches.length > 0 ? (
                                                  <div className="flex flex-wrap gap-1.5">
                                                    {secBatches.map((b) => (
                                                      <div
                                                        key={b.id}
                                                        className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-purple-700 dark:text-purple-300 border border-purple-500/20"
                                                      >
                                                        <span>{b.batchCode}</span>
                                                        {role === "admin" && (
                                                          <button
                                                            onClick={() => handleDeleteBatch(b)}
                                                            className="text-rose-500 hover:text-rose-700 ml-0.5"
                                                          >
                                                            <X className="h-2.5 w-2.5" />
                                                          </button>
                                                        )}
                                                      </div>
                                                    ))}
                                                  </div>
                                                ) : (
                                                  <p className="text-[10px] text-muted-foreground italic">
                                                    No batches added to Section {sec.name} yet.
                                                  </p>
                                                )}
                                              </div>

                                              {/* Mentor Status */}
                                              <div className="pt-1 text-[10px] flex items-center justify-between border-t border-border/40 text-muted-foreground">
                                                <span>Mentoring Status:</span>
                                                <span
                                                  className={`font-semibold ${
                                                    secStudents.length > 0 &&
                                                    assignedCount === secStudents.length
                                                      ? "text-emerald-600"
                                                      : "text-amber-600"
                                                  }`}
                                                >
                                                  {assignedCount}/{secStudents.length} Mentored
                                                </span>
                                              </div>
                                            </div>
                                          );
                                        })}
                                      </div>
                                    ) : (
                                      <div className="p-3 border border-dashed rounded-lg text-center text-[11px] text-muted-foreground">
                                        No sections configured.
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="p-4 border border-dashed rounded-xl text-center text-xs text-muted-foreground">
                              No semesters configured under {yearDoc.year} yet.
                            </div>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <div className="p-6 border border-dashed rounded-xl text-center text-xs text-muted-foreground space-y-2">
                      <Calendar className="h-6 w-6 mx-auto text-muted-foreground/60" />
                      <p>No Academic Years created under {dept.name} yet.</p>
                      {role === "admin" && (
                        <Button
                          size="sm"
                          onClick={() => handleOpenAddYear(dept.id)}
                          className="text-xs font-semibold"
                        >
                          Add Academic Year
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
      </div>

      {/* 1. ADD / EDIT DEPARTMENT MODAL */}
      <Dialog open={showDeptModal} onOpenChange={setShowDeptModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Building2 className="h-5 w-5 text-primary" />
              {editingDept ? "Edit Department" : "Add Academic Department"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Define the academic branch name, unique short code, and description. Window closes
              automatically on save.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveDept} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Department Full Name</Label>
              <Input
                required
                value={deptName}
                onChange={(e) => setDeptName(e.target.value)}
                placeholder="Enter department name (e.g. Computer Science and Engineering)"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Department Code (Short)</Label>
              <Input
                required
                value={deptCode}
                onChange={(e) => setDeptCode(e.target.value)}
                placeholder="Enter department code (e.g. CSE)"
                className="h-9 text-xs font-mono uppercase"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Description (Optional)</Label>
              <Input
                value={deptDesc}
                onChange={(e) => setDeptDesc(e.target.value)}
                placeholder="Enter location or description (e.g. Main Academic Wing)"
                className="h-9 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowDeptModal(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="text-xs font-semibold">
                {editingDept ? "Save Changes" : "Create Department"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* 2. ADD ACADEMIC YEAR MODAL */}
      <Dialog open={showYearModal} onOpenChange={setShowYearModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Calendar className="h-5 w-5 text-primary" /> Add Academic Year
            </DialogTitle>
            <DialogDescription className="text-xs">
              Attach an academic session batch year to a department. Window closes automatically on
              save.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveYear} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Department</Label>
              <Select value={yearDeptId} onValueChange={setYearDeptId}>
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

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Academic Year</Label>
              <Input
                required
                value={yearInput}
                onChange={(e) => setYearInput(e.target.value)}
                placeholder="Enter academic year (e.g. 2026-27 or 2025-26)"
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowYearModal(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="text-xs font-semibold">
                Add Academic Year
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* 3. ADD SEMESTER MODAL */}
      <Dialog open={showSemModal} onOpenChange={setShowSemModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Layers className="h-5 w-5 text-primary" /> Add Semester
            </DialogTitle>
            <DialogDescription className="text-xs">
              Configure semester number under academic year {semYear}. Window closes automatically
              on save.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveSem} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Semester Number (1 - 8)</Label>
              <Select value={String(semNumber)} onValueChange={(val) => setSemNumber(Number(val))}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <SelectItem key={s} value={String(s)}>
                      Semester {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowSemModal(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="text-xs font-semibold">
                Add Semester
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* 4. ADD SECTION MODAL */}
      <Dialog open={showSecModal} onOpenChange={setShowSecModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <GraduationCap className="h-5 w-5 text-primary" /> Add Section
            </DialogTitle>
            <DialogDescription className="text-xs">
              Add section to Semester {secSem} ({secYear}). Window closes automatically on save.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveSec} className="space-y-3 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Section Name</Label>
              <Input
                required
                maxLength={3}
                value={secName}
                onChange={(e) => setSecName(e.target.value)}
                placeholder="Enter section name (e.g. A, B, C)"
                className="h-9 text-xs font-mono uppercase font-bold"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowSecModal(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" className="text-xs font-semibold">
                Add Section
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* 5. ADD BATCH TO SECTION MODAL */}
      <Dialog open={showBatchModal} onOpenChange={setShowBatchModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <BookOpen className="h-5 w-5 text-purple-600" /> Create Batch for Section{" "}
              {batchSecName}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Configure a distinct batch/lab group under Section {batchSecName} (Sem {batchSem},{" "}
              {batchYear}). Window closes automatically on save.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBatch} className="space-y-3 pt-2">
            <div className="grid grid-cols-2 gap-3">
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

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Subject / Lab Course</Label>
              <Input
                value={batchSubject}
                onChange={(e) => setBatchSubject(e.target.value)}
                placeholder="Enter subject / lab course (e.g. Web Technologies Lab)"
                className="h-9 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Class Timing</Label>
                <Input
                  value={batchTime}
                  onChange={(e) => setBatchTime(e.target.value)}
                  placeholder="Enter class timing (e.g. 09:00 AM)"
                  className="h-9 text-xs font-mono"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Lab Room</Label>
                <Input
                  value={batchLocation}
                  onChange={(e) => setBatchLocation(e.target.value)}
                  placeholder="Enter lab room (e.g. Lab Room 301)"
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Faculty Mentor / Trainer</Label>
              <Input
                value={batchTrainer}
                onChange={(e) => setBatchTrainer(e.target.value)}
                placeholder="Enter faculty / mentor name (e.g. Prof. Ananya Iyer)"
                className="h-9 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowBatchModal(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                className="text-xs font-semibold bg-purple-600 hover:bg-purple-700 text-white"
              >
                Save Batch to Section {batchSecName}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* 6. SECTION DETAIL & ROSTER MODAL */}
      <Dialog
        open={Boolean(selectedSectionForDetail)}
        onOpenChange={(open) => !open && setSelectedSectionForDetail(null)}
      >
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold">
              <Users className="h-5 w-5 text-primary" />
              Section {selectedSectionForDetail?.name} Roster — Semester{" "}
              {selectedSectionForDetail?.semester} ({selectedSectionForDetail?.academicYear})
            </DialogTitle>
            <DialogDescription className="text-xs">
              Students enrolled and their assigned faculty mentors.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 pt-2">
            {students.filter(
              (st) =>
                st.departmentId === selectedSectionForDetail?.departmentId &&
                st.academicYear === selectedSectionForDetail?.academicYear &&
                st.semester === selectedSectionForDetail?.semester &&
                st.section === selectedSectionForDetail?.name,
            ).length > 0 ? (
              <div className="overflow-x-auto border rounded-xl">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Student</TableHead>
                      <TableHead className="text-xs">USN</TableHead>
                      <TableHead className="text-xs">Assigned Mentor</TableHead>
                      <TableHead className="text-right text-xs">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students
                      .filter(
                        (st) =>
                          st.departmentId === selectedSectionForDetail?.departmentId &&
                          st.academicYear === selectedSectionForDetail?.academicYear &&
                          st.semester === selectedSectionForDetail?.semester &&
                          st.section === selectedSectionForDetail?.name,
                      )
                      .map((st) => (
                        <TableRow key={st.id}>
                          <TableCell className="text-xs font-semibold">
                            <div>{st.name}</div>
                            <div className="text-[10px] text-muted-foreground font-mono">
                              {st.email}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs font-mono font-bold text-primary">
                            {st.usn}
                          </TableCell>
                          <TableCell className="text-xs">
                            {st.mentorName ? (
                              <span className="font-semibold text-foreground">{st.mentorName}</span>
                            ) : (
                              <span className="text-amber-600 font-medium italic">
                                Not Assigned
                              </span>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Badge
                              className={`text-[9px] font-bold ${
                                st.mentorId
                                  ? "bg-emerald-600 text-white"
                                  : "bg-amber-600 text-white"
                              }`}
                            >
                              {st.mentorId ? "Assigned" : "Unassigned"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="p-8 border border-dashed rounded-xl text-center text-xs text-muted-foreground space-y-1">
                <Users className="h-6 w-6 mx-auto text-muted-foreground/50" />
                <p>No students registered in this section yet.</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
