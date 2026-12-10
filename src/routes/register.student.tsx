import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { AuthShell } from "@/components/auth-shell";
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
import { useApp } from "@/lib/app-context";
import { toast } from "sonner";
import { GraduationCap, UserPlus, Building2, Eye, EyeOff } from "lucide-react";
import { api } from "@/lib/api-client";
import {
  firebaseAcademicService,
  type DepartmentDoc,
  type AcademicYearDoc,
  type SemesterDoc,
  type SectionDoc,
} from "@/lib/firebase-academic-service";

export const Route = createFileRoute("/register/student")({
  head: () => ({
    meta: [
      { title: "Student Registration — Smart Attendance System" },
      { name: "description", content: "Create your Student Attendance account." },
    ],
  }),
  component: StudentRegister,
});

function StudentRegister() {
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
      toast.error("Please enter your full name.");
      return;
    }

    if (!formData.usn.trim()) {
      toast.error("Please enter your official USN / Student ID.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      toast.error("Please enter a valid email address.");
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
        "Password must be at least 8 characters, with 1 uppercase, 1 lowercase, 1 digit, and 1 special character (e.g. Password@123).",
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
      toast.error(err.message || "Failed to register student. Please check input details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create Student Account"
      subtitle="Register with dynamic college academic structure."
      footer={
        <div className="space-y-2">
          <div>
            Already have a student account?{" "}
            <Link to="/login/student" className="font-semibold text-primary hover:underline">
              Sign In as Student
            </Link>
          </div>
          <div className="pt-2 text-xs border-t">
            Registering as Administrator?{" "}
            <Link to="/register/admin" className="font-semibold text-primary hover:underline">
              Switch to Admin Registration
            </Link>
          </div>
        </div>
      }
    >
      <div className="mb-4 flex items-center justify-between rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs">
        <div className="flex items-center gap-2 font-medium">
          <GraduationCap className="h-4 w-4 text-primary" />
          <span>Student Account Portal</span>
        </div>
        <span className="rounded-md bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary">
          STUDENT
        </span>
      </div>

      <form className="space-y-3 text-left" onSubmit={handleSubmit}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="name" className="text-xs font-semibold">
              Full Name
            </Label>
            <Input
              id="name"
              required
              value={formData.name}
              onChange={(e) => updateField("name", e.target.value)}
              placeholder="Enter your full name"
              className="h-9 text-xs"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="usn" className="text-xs font-semibold">
              USN / Roll No.
            </Label>
            <Input
              id="usn"
              required
              value={formData.usn}
              onChange={(e) => updateField("usn", e.target.value)}
              placeholder="Enter your USN (e.g. 1MS21CS001)"
              className="h-9 text-xs font-mono uppercase"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="email" className="text-xs font-semibold">
              Email Address
            </Label>
            <Input
              id="email"
              type="email"
              required
              value={formData.email}
              onChange={(e) => updateField("email", e.target.value)}
              placeholder="Enter your college email (e.g. student@college.edu)"
              className="h-9 text-xs"
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="phone" className="text-xs font-semibold">
              Mobile Phone (10 digits)
            </Label>
            <Input
              id="phone"
              required
              maxLength={10}
              value={formData.phone}
              onChange={(e) => updateField("phone", e.target.value)}
              placeholder="Enter 10-digit mobile number"
              className="h-9 text-xs font-mono"
            />
          </div>
        </div>

        {/* Dynamic Academic Hierarchy Selection */}
        <div className="rounded-xl border border-border/80 bg-muted/20 p-3 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
            <Building2 className="h-3.5 w-3.5 text-primary" /> Academic Organization
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold text-muted-foreground">Department / Branch</Label>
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

          <div className="grid gap-2 grid-cols-3">
            <div className="grid gap-1">
              <Label className="text-[10px] font-semibold text-muted-foreground">Academic Year</Label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="h-8.5 text-xs font-mono">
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

            <div className="grid gap-1">
              <Label className="text-[10px] font-semibold text-muted-foreground">Semester</Label>
              <Select
                value={String(selectedSemester)}
                onValueChange={(val) => setSelectedSemester(Number(val))}
              >
                <SelectTrigger className="h-8.5 text-xs">
                  <SelectValue placeholder="Sem" />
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

            <div className="grid gap-1">
              <Label className="text-[10px] font-semibold text-muted-foreground">Section</Label>
              <Select value={selectedSection} onValueChange={setSelectedSection}>
                <SelectTrigger className="h-8.5 text-xs font-mono font-bold">
                  <SelectValue placeholder="Sec" />
                </SelectTrigger>
                <SelectContent>
                  {sections.length > 0 ? (
                    sections.map((sec) => (
                      <SelectItem key={sec.id} value={sec.name}>
                        Sec {sec.name}
                      </SelectItem>
                    ))
                  ) : (
                    ["A", "B", "C", "D"].map((secName) => (
                      <SelectItem key={secName} value={secName}>
                        Sec {secName}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label className="text-xs font-semibold">Gender</Label>
            <Select value={formData.gender} onValueChange={(val) => updateField("gender", val)}>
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

          <div className="grid gap-1.5">
            <Label htmlFor="dob" className="text-xs font-semibold">
              Date of Birth
            </Label>
            <Input
              id="dob"
              type="date"
              required
              value={formData.dob}
              onChange={(e) => updateField("dob", e.target.value)}
              className="h-9 text-xs"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="pass" className="text-xs font-semibold">
              Password
            </Label>
            <div className="relative">
              <Input
                id="pass"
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

          <div className="grid gap-1.5">
            <Label htmlFor="cpass" className="text-xs font-semibold">
              Confirm Password
            </Label>
            <div className="relative">
              <Input
                id="cpass"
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
          className="w-full text-xs font-semibold h-10 gap-2 mt-3 cursor-pointer"
          disabled={loading}
        >
          <UserPlus className="h-4 w-4" />
          {loading ? "Creating Account…" : "Register Student Account"}
        </Button>
      </form>
    </AuthShell>
  );
}
