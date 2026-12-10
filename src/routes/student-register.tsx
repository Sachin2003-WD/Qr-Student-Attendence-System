import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useApp } from "@/lib/app-context";
import { toast } from "sonner";
import { GraduationCap, UserPlus, Sparkles, ArrowLeft, Eye, EyeOff, Building2 } from "lucide-react";
import { api } from "@/lib/api-client";
import {
  firebaseAcademicService,
  type DepartmentDoc,
  type AcademicYearDoc,
  type SemesterDoc,
  type SectionDoc,
} from "@/lib/firebase-academic-service";

export const Route = createFileRoute("/student-register")({
  head: () => ({
    meta: [
      { title: "Student Registration — Smart Attendance System" },
      { name: "description", content: "Dedicated student registration form with dynamic college academic structure." },
    ],
  }),
  component: StudentRegisterPage,
});

function StudentRegisterPage() {
  const nav = useNavigate();
  const { setRole, syncFromStorage } = useApp();

  // Academic Hierarchy Lists from Firebase
  const [departments, setDepartments] = useState<DepartmentDoc[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYearDoc[]>([]);
  const [semesters, setSemesters] = useState<SemesterDoc[]>([]);
  const [sections, setSections] = useState<SectionDoc[]>([]);

  // Selected Academic Hierarchy
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");
  const [selectedDeptName, setSelectedDeptName] = useState<string>("");
  const [selectedDeptCode, setSelectedDeptCode] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>("");
  const [selectedSemester, setSelectedSemester] = useState<number>(1);
  const [selectedSection, setSelectedSection] = useState<string>("A");

  // Form input data
  const [formData, setFormData] = useState({
    name: "",
    usn: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    gender: "MALE",
    dob: "2003-05-15",
    address: "Campus Residence, College Road",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // 1. Subscribe to Departments from Firestore with Spring Boot / default fallback
  useEffect(() => {
    const defaultDepts: DepartmentDoc[] = [
      { id: "cs", name: "Computer Science", code: "CS" },
      { id: "it", name: "Information Technology", code: "IT" },
      { id: "ece", name: "Electronics & Comm", code: "ECE" },
      { id: "me", name: "Mechanical Eng", code: "ME" },
      { id: "aiml", name: "AIML", code: "AIML" },
      { id: "civil", name: "Civil Eng", code: "CIVIL" },
    ];

    const applyDepts = (list: DepartmentDoc[]) => {
      const usable = list.length > 0 ? list : defaultDepts;
      setDepartments(usable);
      setSelectedDeptId((cur) => cur || usable[0].id);
      setSelectedDeptName((cur) => cur || usable[0].name);
      setSelectedDeptCode((cur) => cur || usable[0].code);
    };

    const unsub = firebaseAcademicService.onDepartments((depts) => {
      if (depts.length > 0) {
        applyDepts(depts);
      } else {
        api
          .getDepartments()
          .then((apiDepts) => {
            const mapped: DepartmentDoc[] = (apiDepts || []).map((d: any) => ({
              id: String(d.id || d.code || d.name),
              name: d.name,
              code: d.code || d.name,
            }));
            applyDepts(mapped);
          })
          .catch(() => applyDepts(defaultDepts));
      }
    });
    return () => unsub();
  }, []);

  // 2. Subscribe to Academic Years for the selected Department
  useEffect(() => {
    if (!selectedDeptId) return;
    const unsub = firebaseAcademicService.onAcademicYears((years) => {
      setAcademicYears(years);
      if (years.length > 0) {
        setSelectedYear(years[0].year);
      } else {
        setSelectedYear("2026-27");
      }
    }, selectedDeptId);
    return () => unsub();
  }, [selectedDeptId]);

  // 3. Subscribe to Semesters for the selected Dept & Year
  useEffect(() => {
    if (!selectedDeptId || !selectedYear) return;
    const unsub = firebaseAcademicService.onSemesters(
      (sems) => {
        setSemesters(sems);
        if (sems.length > 0) {
          setSelectedSemester(sems[0].semesterNumber);
        } else {
          setSelectedSemester(1);
        }
      },
      selectedDeptId,
      selectedYear,
    );
    return () => unsub();
  }, [selectedDeptId, selectedYear]);

  // 4. Subscribe to Sections for the selected Dept, Year & Semester
  useEffect(() => {
    if (!selectedDeptId || !selectedYear || !selectedSemester) return;
    const unsub = firebaseAcademicService.onSections(
      (secs) => {
        setSections(secs);
        if (secs.length > 0) {
          setSelectedSection(secs[0].name);
        } else {
          setSelectedSection("A");
        }
      },
      selectedDeptId,
      selectedYear,
      selectedSemester,
    );
    return () => unsub();
  }, [selectedDeptId, selectedYear, selectedSemester]);

  const handleDepartmentChange = (deptId: string) => {
    const matched = departments.find((d) => d.id === deptId);
    setSelectedDeptId(deptId);
    if (matched) {
      setSelectedDeptName(matched.name);
      setSelectedDeptCode(matched.code);
    }
  };

  const updateField = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Please enter your full student name.");
      return;
    }

    if (!formData.usn.trim()) {
      toast.error("Please enter your official USN / Student ID.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      toast.error("Please enter a valid student email address.");
      return;
    }

    const phoneRegex = /^[6-9]\d{9}$/;
    if (!phoneRegex.test(formData.phone.trim())) {
      toast.error("Phone number must be a valid 10-digit Indian mobile number (e.g. 9876543210).");
      return;
    }

    const passRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;
    if (!passRegex.test(formData.password)) {
      toast.error(
        "Password must be at least 8 characters with 1 uppercase, 1 lowercase, 1 digit, and 1 special character (e.g. Password@123).",
      );
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      toast.error("Password and Confirm Password do not match!");
      return;
    }

    if (!selectedDeptId || !selectedDeptName) {
      toast.error("Please select an academic department.");
      return;
    }

    setLoading(true);
    try {
      const cleanUsn = formData.usn.trim().toUpperCase();
      const cleanEmail = formData.email.trim().toLowerCase();
      const cleanName = formData.name.trim();

      // 1. Register with Spring Boot backend (Supabase PostgreSQL database)
      const springPayload = {
        name: cleanName,
        usn: cleanUsn,
        email: cleanEmail,
        phone: formData.phone.trim(),
        password: formData.password,
        confirmPassword: formData.confirmPassword,
        department: selectedDeptCode || selectedDeptName || "CSE",
        semester: Number(selectedSemester) || 1,
        section: (selectedSection || "A").toUpperCase(),
        gender: formData.gender || "MALE",
        dob: formData.dob || "2003-05-15",
        address: formData.address || "Campus Residence, College Road",
      };

      const authRes = await api.registerStudent(springPayload);

      // 2. Also sync to Firebase Firestore for mentor assignments & real-time structure (never store plaintext password)
      try {
        await firebaseAcademicService.registerStudent({
          name: cleanName,
          email: cleanEmail,
          phone: formData.phone.trim(),
          usn: cleanUsn,
          departmentId: selectedDeptId,
          departmentName: selectedDeptName,
          academicYear: selectedYear || "2026-27",
          semester: Number(selectedSemester) || 1,
          section: (selectedSection || "A").toUpperCase(),
        });
      } catch (fbErr: any) {
        console.warn("Firebase Firestore student sync notice:", fbErr?.message);
      }

      // 3. Update App Context from validated JWT
      localStorage.setItem("sa.department", selectedDeptName || selectedDeptCode || "Computer Science");

      setRole("student");
      syncFromStorage();
      toast.success(`Registration successful! Welcome ${cleanName}!`);
      nav({ to: "/app/dashboard" });
    } catch (err: any) {
      toast.error(err.message || "Failed to register student account. Please check details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Left Banner - Emerald Student Theme */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-900 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <Link to="/" className="flex items-center gap-2 text-white">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/20 backdrop-blur">
            <GraduationCap className="h-6 w-6 text-white" />
          </div>
          <span className="text-xl font-bold">Smart Student Portal</span>
        </Link>

        <div className="max-w-md space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur border border-white/20">
            <Sparkles className="h-3.5 w-3.5" /> Enrolled Student Registration
          </div>
          <h2 className="text-4xl font-extrabold leading-tight">Create Your Student Profile</h2>
          <p className="text-emerald-100/90 text-sm leading-relaxed">
            Fill in your official USN, academic department, batch year, semester, and section to register
            dynamically in the college academic hierarchy.
          </p>
        </div>

        <div className="text-xs text-emerald-200/70">
          © {new Date().getFullYear()} Smart Attendance Management System • Student Portal
        </div>
      </div>

      {/* Right Form - Dedicated Student Registration */}
      <div className="flex flex-col justify-center px-6 py-8 sm:px-10 lg:px-12 overflow-y-auto max-h-screen">
        <div className="mx-auto w-full max-w-lg space-y-4">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-4 w-4" /> Back to Home
            </Link>
            <span className="rounded-full bg-emerald-500/10 px-3 py-1 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
              STUDENT REGISTRATION
            </span>
          </div>

          <Card className="border-emerald-500/20 shadow-lg">
            <CardHeader className="space-y-1 pb-3">
              <div className="flex items-center gap-2">
                <div className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <CardTitle className="text-xl font-bold">Register Student Account</CardTitle>
              </div>
              <CardDescription className="text-xs">
                All fields are dynamically linked to college academic structure.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-3 text-left">
                {/* 1. Personal Details */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="sr-name" className="text-xs font-semibold">
                      Full Name
                    </Label>
                    <Input
                      id="sr-name"
                      required
                      value={formData.name}
                      onChange={(e) => updateField("name", e.target.value)}
                      placeholder="Enter your full name"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="sr-usn" className="text-xs font-semibold">
                      USN / Roll No.
                    </Label>
                    <Input
                      id="sr-usn"
                      required
                      value={formData.usn}
                      onChange={(e) => updateField("usn", e.target.value)}
                      placeholder="Enter your USN (e.g. 1MS21CS001)"
                      className="h-9 text-xs font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="sr-email" className="text-xs font-semibold">
                      Email Address
                    </Label>
                    <Input
                      id="sr-email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      placeholder="Enter your college email (e.g. student@college.edu)"
                      className="h-9 text-xs"
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="sr-phone" className="text-xs font-semibold">
                      Mobile Phone (10 digits)
                    </Label>
                    <Input
                      id="sr-phone"
                      required
                      maxLength={10}
                      value={formData.phone}
                      onChange={(e) => updateField("phone", e.target.value)}
                      placeholder="Enter 10-digit mobile number"
                      className="h-9 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* 2. DYNAMIC ACADEMIC HIERARCHY SELECTORS */}
                <div className="rounded-xl border border-border/80 bg-muted/20 p-3 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                    <Building2 className="h-4 w-4 text-primary" /> Academic Structure
                  </div>

                  {/* Level 1: Department */}
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold text-muted-foreground">
                      1. Department / Branch
                    </Label>
                    <Select value={selectedDeptId} onValueChange={handleDepartmentChange}>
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

                  {/* Level 2, 3, 4: Academic Year, Semester, Section */}
                  <div className="grid gap-2 grid-cols-3">
                    {/* Level 2: Academic Year */}
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold text-muted-foreground">
                        2. Academic Year
                      </Label>
                      <Select value={selectedYear} onValueChange={setSelectedYear}>
                        <SelectTrigger className="h-9 text-xs font-mono">
                          <SelectValue placeholder="Year" />
                        </SelectTrigger>
                        <SelectContent>
                          {academicYears.length > 0 ? (
                            academicYears.map((y) => (
                              <SelectItem key={y.id} value={y.year}>
                                {y.year}
                              </SelectItem>
                            ))
                          ) : (
                            <SelectItem value="2026-27">2026-27</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Level 3: Semester */}
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold text-muted-foreground">
                        3. Semester
                      </Label>
                      <Select
                        value={String(selectedSemester)}
                        onValueChange={(val) => setSelectedSemester(Number(val))}
                      >
                        <SelectTrigger className="h-9 text-xs">
                          <SelectValue placeholder="Semester" />
                        </SelectTrigger>
                        <SelectContent>
                          {semesters.length > 0 ? (
                            semesters.map((s) => (
                              <SelectItem key={s.id} value={String(s.semesterNumber)}>
                                Sem {s.semesterNumber}
                              </SelectItem>
                            ))
                          ) : (
                            [1, 2, 3, 4, 5, 6, 7, 8].map((num) => (
                              <SelectItem key={num} value={String(num)}>
                                Sem {num}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Level 4: Section */}
                    <div className="space-y-1">
                      <Label className="text-[11px] font-semibold text-muted-foreground">
                        4. Section
                      </Label>
                      <Select value={selectedSection} onValueChange={setSelectedSection}>
                        <SelectTrigger className="h-9 text-xs font-mono font-bold">
                          <SelectValue placeholder="Section" />
                        </SelectTrigger>
                        <SelectContent>
                          {sections.length > 0 ? (
                            sections.map((sec) => (
                              <SelectItem key={sec.id} value={sec.name}>
                                Section {sec.name}
                              </SelectItem>
                            ))
                          ) : (
                            ["A", "B", "C", "D"].map((secName) => (
                              <SelectItem key={secName} value={secName}>
                                Section {secName}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* 3. Gender & Date of Birth */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs font-semibold">Gender</Label>
                    <Select
                      value={formData.gender}
                      onValueChange={(val) => updateField("gender", val)}
                    >
                      <SelectTrigger className="h-9 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MALE">Male</SelectItem>
                        <SelectItem value="FEMALE">Female</SelectItem>
                        <SelectItem value="OTHER">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="sr-dob" className="text-xs font-semibold">
                      Date of Birth
                    </Label>
                    <Input
                      id="sr-dob"
                      type="date"
                      required
                      value={formData.dob}
                      onChange={(e) => updateField("dob", e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>

                {/* 4. Passwords */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor="sr-pass" className="text-xs font-semibold">
                      Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="sr-pass"
                        type={showPassword ? "text" : "password"}
                        required
                        value={formData.password}
                        onChange={(e) => updateField("password", e.target.value)}
                        placeholder="Enter password"
                        className="h-9 text-xs pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="sr-cpass" className="text-xs font-semibold">
                      Confirm Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="sr-cpass"
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        value={formData.confirmPassword}
                        onChange={(e) => updateField("confirmPassword", e.target.value)}
                        placeholder="Enter password again to confirm"
                        className="h-9 text-xs pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus:outline-none"
                        tabIndex={-1}
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                      </button>
                    </div>
                  </div>
                </div>

                <Button
                  type="submit"
                  className="w-full h-10 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-2 mt-2 cursor-pointer shadow-sm"
                  disabled={loading}
                >
                  <UserPlus className="h-4 w-4" />
                  {loading ? "Registering in Firebase…" : "Complete Student Registration"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="text-center text-xs text-muted-foreground">
            Already registered?{" "}
            <Link
              to="/student-login"
              className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
            >
              Sign In to Student Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
