/**
 * Firebase Academic Structure & Mentor Matrix Service
 * Source of truth for College Academic Hierarchy, Section-Wise Batches & Mentor Assignments
 */
import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";

export interface DepartmentDoc {
  id: string;
  name: string;
  code: string;
  description?: string;
  createdAt?: any;
}

export interface AcademicYearDoc {
  id: string;
  departmentId: string;
  departmentCode: string;
  year: string; // e.g. "2026-27"
  createdAt?: any;
}

export interface SemesterDoc {
  id: string;
  departmentId: string;
  academicYear: string;
  semesterNumber: number; // e.g. 1, 3, 5, 7
  createdAt?: any;
}

export interface SectionDoc {
  id: string;
  departmentId: string;
  departmentCode: string;
  academicYear: string;
  semester: number;
  name: string; // e.g. "A", "B", "C"
  createdAt?: any;
}

export interface BatchDoc {
  id: string;
  departmentId: string;
  departmentCode: string;
  academicYear: string;
  semester: number;
  sectionName: string; // e.g. "A", "B", "C"
  batchName: string; // e.g. "Batch A1", "Batch A2", "Web Dev Lab 1"
  batchCode: string; // e.g. "CSE-5-A1"
  subjectName?: string;
  trainerName?: string;
  classTiming?: string;
  location?: string;
  createdAt?: any;
}

export interface StudentUserDoc {
  id: string;
  name: string;
  email: string;
  phone: string;
  usn: string;
  role: "student";
  departmentId: string;
  departmentName: string;
  academicYear: string;
  semester: number;
  section: string;
  mentorId: string | null;
  mentorName: string | null;
  profilePic?: string | null;
  attendancePercentage?: number;
  createdAt?: any;
}

export interface FacultyUserDoc {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "faculty";
  departmentId: string;
  departmentName: string;
  designation: string;
  profilePic?: string | null;
  createdAt?: any;
}

export interface AssignmentDoc {
  id: string;
  studentId: string;
  studentName: string;
  studentUsn: string;
  mentorId: string;
  mentorName: string;
  departmentId: string;
  academicYear: string;
  semester: number;
  section: string;
  assignedAt: any;
  assignedBy: string;
}

export interface DashboardStats {
  totalUsers: number;
  totalAdmins: number;
  totalFaculty: number;
  totalStudents: number;
  unassignedStudents: number;
}

// Initial Default Academic Structure for instant bootstrap if Firestore is empty
const INITIAL_DEPARTMENTS = [
  { id: "dept_cse", code: "CSE", name: "Computer Science and Engineering" },
  { id: "dept_aiml", code: "AIML", name: "Artificial Intelligence & Machine Learning" },
  { id: "dept_ece", code: "ECE", name: "Electronics & Communication Engineering" },
  { id: "dept_ise", code: "ISE", name: "Information Science & Engineering" },
];

const INITIAL_YEARS = [
  { id: "year_cse_2026_27", departmentId: "dept_cse", departmentCode: "CSE", year: "2026-27" },
  { id: "year_cse_2025_26", departmentId: "dept_cse", departmentCode: "CSE", year: "2025-26" },
  { id: "year_aiml_2026_27", departmentId: "dept_aiml", departmentCode: "AIML", year: "2026-27" },
  { id: "year_ece_2026_27", departmentId: "dept_ece", departmentCode: "ECE", year: "2026-27" },
];

const INITIAL_SEMESTERS = [
  { id: "sem_cse_2026_1", departmentId: "dept_cse", academicYear: "2026-27", semesterNumber: 1 },
  { id: "sem_cse_2026_3", departmentId: "dept_cse", academicYear: "2026-27", semesterNumber: 3 },
  { id: "sem_cse_2026_5", departmentId: "dept_cse", academicYear: "2026-27", semesterNumber: 5 },
  { id: "sem_cse_2026_7", departmentId: "dept_cse", academicYear: "2026-27", semesterNumber: 7 },
  { id: "sem_aiml_2026_1", departmentId: "dept_aiml", academicYear: "2026-27", semesterNumber: 1 },
  { id: "sem_aiml_2026_5", departmentId: "dept_aiml", academicYear: "2026-27", semesterNumber: 5 },
  { id: "sem_ece_2026_1", departmentId: "dept_ece", academicYear: "2026-27", semesterNumber: 1 },
  { id: "sem_ece_2026_5", departmentId: "dept_ece", academicYear: "2026-27", semesterNumber: 5 },
];

const INITIAL_SECTIONS = [
  { id: "sec_cse_2026_5_A", departmentId: "dept_cse", departmentCode: "CSE", academicYear: "2026-27", semester: 5, name: "A" },
  { id: "sec_cse_2026_5_B", departmentId: "dept_cse", departmentCode: "CSE", academicYear: "2026-27", semester: 5, name: "B" },
  { id: "sec_cse_2026_5_C", departmentId: "dept_cse", departmentCode: "CSE", academicYear: "2026-27", semester: 5, name: "C" },
  { id: "sec_cse_2026_3_A", departmentId: "dept_cse", departmentCode: "CSE", academicYear: "2026-27", semester: 3, name: "A" },
  { id: "sec_cse_2026_3_B", departmentId: "dept_cse", departmentCode: "CSE", academicYear: "2026-27", semester: 3, name: "B" },
  { id: "sec_cse_2026_1_A", departmentId: "dept_cse", departmentCode: "CSE", academicYear: "2026-27", semester: 1, name: "A" },
  { id: "sec_aiml_2026_5_A", departmentId: "dept_aiml", departmentCode: "AIML", academicYear: "2026-27", semester: 5, name: "A" },
  { id: "sec_aiml_2026_5_B", departmentId: "dept_aiml", departmentCode: "AIML", academicYear: "2026-27", semester: 5, name: "B" },
  { id: "sec_aiml_2026_1_A", departmentId: "dept_aiml", departmentCode: "AIML", academicYear: "2026-27", semester: 1, name: "A" },
  { id: "sec_ece_2026_5_A", departmentId: "dept_ece", departmentCode: "ECE", academicYear: "2026-27", semester: 5, name: "A" },
  { id: "sec_ece_2026_1_A", departmentId: "dept_ece", departmentCode: "ECE", academicYear: "2026-27", semester: 1, name: "A" },
];

const INITIAL_BATCHES: BatchDoc[] = [
  {
    id: "batch_cse_5_a1",
    departmentId: "dept_cse",
    departmentCode: "CSE",
    academicYear: "2026-27",
    semester: 5,
    sectionName: "A",
    batchName: "Batch A1",
    batchCode: "CSE-5-A1",
    subjectName: "Advanced Web Technologies Lab",
    trainerName: "Prof. Ananya Iyer",
    classTiming: "09:00 AM",
    location: "Lab Block 3 - Lab 301",
  },
  {
    id: "batch_cse_5_a2",
    departmentId: "dept_cse",
    departmentCode: "CSE",
    academicYear: "2026-27",
    semester: 5,
    sectionName: "A",
    batchName: "Batch A2",
    batchCode: "CSE-5-A2",
    subjectName: "Operating Systems & Networking Lab",
    trainerName: "Dr. Rajesh Sharma",
    classTiming: "11:15 AM",
    location: "Lab Block 3 - Lab 302",
  },
  {
    id: "batch_cse_5_b1",
    departmentId: "dept_cse",
    departmentCode: "CSE",
    academicYear: "2026-27",
    semester: 5,
    sectionName: "B",
    batchName: "Batch B1",
    batchCode: "CSE-5-B1",
    subjectName: "Database Management Systems Lab",
    trainerName: "Prof. Ananya Iyer",
    classTiming: "09:00 AM",
    location: "Lab Block 3 - Lab 303",
  },
  {
    id: "batch_cse_5_b2",
    departmentId: "dept_cse",
    departmentCode: "CSE",
    academicYear: "2026-27",
    semester: 5,
    sectionName: "B",
    batchName: "Batch B2",
    batchCode: "CSE-5-B2",
    subjectName: "Compiler Design Lab",
    trainerName: "Dr. Rajesh Sharma",
    classTiming: "02:00 PM",
    location: "Lab Block 3 - Lab 304",
  },
  {
    id: "batch_aiml_5_a1",
    departmentId: "dept_aiml",
    departmentCode: "AIML",
    academicYear: "2026-27",
    semester: 5,
    sectionName: "A",
    batchName: "Batch A1",
    batchCode: "AIML-5-A1",
    subjectName: "Deep Learning & Computer Vision Lab",
    trainerName: "Dr. Vikram Patil",
    classTiming: "10:00 AM",
    location: "AI Research Center",
  },
];

const INITIAL_FACULTY: FacultyUserDoc[] = [
  {
    id: "fac_dr_sharma",
    name: "Dr. Rajesh Sharma",
    email: "rajesh.sharma@college.edu",
    phone: "9876543210",
    role: "faculty",
    departmentId: "dept_cse",
    departmentName: "Computer Science and Engineering",
    designation: "Professor & HOD",
  },
  {
    id: "fac_prof_ananya",
    name: "Prof. Ananya Iyer",
    email: "ananya.iyer@college.edu",
    phone: "9845012345",
    role: "faculty",
    departmentId: "dept_cse",
    departmentName: "Computer Science and Engineering",
    designation: "Associate Professor",
  },
  {
    id: "fac_prof_vikram",
    name: "Dr. Vikram Patil",
    email: "vikram.patil@college.edu",
    phone: "9912345678",
    role: "faculty",
    departmentId: "dept_aiml",
    departmentName: "Artificial Intelligence & Machine Learning",
    designation: "Associate Professor",
  },
  {
    id: "fac_prof_meera",
    name: "Prof. Meera Kulkarni",
    email: "meera.k@college.edu",
    phone: "9731234567",
    role: "faculty",
    departmentId: "dept_ece",
    departmentName: "Electronics & Communication Engineering",
    designation: "Assistant Professor",
  },
];

class FirebaseAcademicService {
  private seeded = false;

  // ==========================================
  // SEED INITIAL DATA IF EMPTY
  // ==========================================
  public async seedAcademicStructureIfEmpty(): Promise<void> {
    if (this.seeded) return;
    try {
      const deptSnap = await getDocs(collection(db, "departments"));
      if (deptSnap.empty) {
        console.log("Seeding initial academic hierarchy to Firestore...");
        // Seed departments
        for (const d of INITIAL_DEPARTMENTS) {
          await setDoc(doc(db, "departments", d.id), {
            name: d.name,
            code: d.code,
            createdAt: serverTimestamp(),
          });
        }
        // Seed academic years
        for (const y of INITIAL_YEARS) {
          await setDoc(doc(db, "academicYears", y.id), {
            departmentId: y.departmentId,
            departmentCode: y.departmentCode,
            year: y.year,
            createdAt: serverTimestamp(),
          });
        }
        // Seed semesters
        for (const s of INITIAL_SEMESTERS) {
          await setDoc(doc(db, "semesters", s.id), {
            departmentId: s.departmentId,
            academicYear: s.academicYear,
            semesterNumber: s.semesterNumber,
            createdAt: serverTimestamp(),
          });
        }
        // Seed sections
        for (const sec of INITIAL_SECTIONS) {
          await setDoc(doc(db, "sections", sec.id), {
            departmentId: sec.departmentId,
            departmentCode: sec.departmentCode,
            academicYear: sec.academicYear,
            semester: sec.semester,
            name: sec.name,
            createdAt: serverTimestamp(),
          });
        }
        // Seed section-wise batches
        for (const b of INITIAL_BATCHES) {
          await setDoc(doc(db, "batches", b.id), {
            ...b,
            createdAt: serverTimestamp(),
          });
        }
        // Seed faculty mentors
        for (const fac of INITIAL_FACULTY) {
          await setDoc(doc(db, "users", fac.id), {
            ...fac,
            createdAt: serverTimestamp(),
          });
        }
        console.log("Initial academic structure seeded successfully!");
      }
      this.seeded = true;
    } catch (err) {
      console.warn("Firestore seed check:", err);
    }
  }

  // ==========================================
  // REAL-TIME LISTENERS
  // ==========================================

  /**
   * Listen to all departments in real-time
   */
  public onDepartments(callback: (depts: DepartmentDoc[]) => void): Unsubscribe {
    this.seedAcademicStructureIfEmpty();
    const colRef = collection(db, "departments");
    return onSnapshot(
      colRef,
      (snapshot) => {
        const list: DepartmentDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            id: docSnap.id,
            name: data.name || "",
            code: data.code || "",
            description: data.description,
            createdAt: data.createdAt,
          });
        });
        list.sort((a, b) => a.code.localeCompare(b.code));
        callback(list);
      },
      (error) => {
        console.error("Error listening to departments:", error);
      },
    );
  }

  /**
   * Listen to academic years in real-time
   */
  public onAcademicYears(
    callback: (years: AcademicYearDoc[]) => void,
    departmentId?: string,
  ): Unsubscribe {
    const colRef = collection(db, "academicYears");
    return onSnapshot(
      colRef,
      (snapshot) => {
        let list: AcademicYearDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            id: docSnap.id,
            departmentId: data.departmentId || "",
            departmentCode: data.departmentCode || "",
            year: data.year || "",
            createdAt: data.createdAt,
          });
        });
        if (departmentId && departmentId !== "ALL") {
          list = list.filter((y) => y.departmentId === departmentId);
        }
        list.sort((a, b) => b.year.localeCompare(a.year));
        callback(list);
      },
      (error) => console.error("Error listening to academicYears:", error),
    );
  }

  /**
   * Listen to semesters in real-time
   */
  public onSemesters(
    callback: (sems: SemesterDoc[]) => void,
    departmentId?: string,
    academicYear?: string,
  ): Unsubscribe {
    const colRef = collection(db, "semesters");
    return onSnapshot(
      colRef,
      (snapshot) => {
        let list: SemesterDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            id: docSnap.id,
            departmentId: data.departmentId || "",
            academicYear: data.academicYear || "",
            semesterNumber: Number(data.semesterNumber) || 1,
            createdAt: data.createdAt,
          });
        });
        if (departmentId && departmentId !== "ALL") {
          list = list.filter((s) => s.departmentId === departmentId);
        }
        if (academicYear && academicYear !== "ALL") {
          list = list.filter((s) => s.academicYear === academicYear);
        }
        list.sort((a, b) => a.semesterNumber - b.semesterNumber);
        callback(list);
      },
      (error) => console.error("Error listening to semesters:", error),
    );
  }

  /**
   * Listen to sections in real-time
   */
  public onSections(
    callback: (sections: SectionDoc[]) => void,
    departmentId?: string,
    academicYear?: string,
    semester?: number,
  ): Unsubscribe {
    const colRef = collection(db, "sections");
    return onSnapshot(
      colRef,
      (snapshot) => {
        let list: SectionDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            id: docSnap.id,
            departmentId: data.departmentId || "",
            departmentCode: data.departmentCode || "",
            academicYear: data.academicYear || "",
            semester: Number(data.semester) || 1,
            name: data.name || "",
            createdAt: data.createdAt,
          });
        });
        if (departmentId && departmentId !== "ALL") {
          list = list.filter((s) => s.departmentId === departmentId);
        }
        if (academicYear && academicYear !== "ALL") {
          list = list.filter((s) => s.academicYear === academicYear);
        }
        if (semester && semester !== 0) {
          list = list.filter((s) => s.semester === semester);
        }
        list.sort((a, b) => a.name.localeCompare(b.name));
        callback(list);
      },
      (error) => console.error("Error listening to sections:", error),
    );
  }

  /**
   * Listen to section-wise batches in real-time
   */
  public onBatches(
    callback: (batches: BatchDoc[]) => void,
    departmentId?: string,
    academicYear?: string,
    semester?: number,
    sectionName?: string,
  ): Unsubscribe {
    const colRef = collection(db, "batches");
    return onSnapshot(
      colRef,
      (snapshot) => {
        let list: BatchDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            id: docSnap.id,
            departmentId: data.departmentId || "",
            departmentCode: data.departmentCode || "",
            academicYear: data.academicYear || "",
            semester: Number(data.semester) || 1,
            sectionName: data.sectionName || "A",
            batchName: data.batchName || "Batch",
            batchCode: data.batchCode || docSnap.id,
            subjectName: data.subjectName || "",
            trainerName: data.trainerName || "",
            classTiming: data.classTiming || "",
            location: data.location || "",
            createdAt: data.createdAt,
          });
        });
        if (departmentId && departmentId !== "ALL") {
          list = list.filter((b) => b.departmentId === departmentId);
        }
        if (academicYear && academicYear !== "ALL") {
          list = list.filter((b) => b.academicYear === academicYear);
        }
        if (semester && semester !== 0) {
          list = list.filter((b) => b.semester === semester);
        }
        if (sectionName && sectionName !== "ALL") {
          list = list.filter((b) => b.sectionName.toUpperCase() === sectionName.toUpperCase());
        }
        list.sort((a, b) => a.batchCode.localeCompare(b.batchCode));
        callback(list);
      },
      (error) => console.error("Error listening to batches:", error),
    );
  }

  /**
   * Listen to all students in real-time
   */
  public onStudents(callback: (students: StudentUserDoc[]) => void): Unsubscribe {
    const colRef = collection(db, "users");
    const q = query(colRef, where("role", "==", "student"));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: StudentUserDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            id: docSnap.id,
            name: data.name || "",
            email: data.email || "",
            phone: data.phone || "",
            usn: data.usn || "",
            role: "student",
            departmentId: data.departmentId || "",
            departmentName: data.departmentName || "",
            academicYear: data.academicYear || "",
            semester: Number(data.semester) || 1,
            section: data.section || "A",
            mentorId: data.mentorId || null,
            mentorName: data.mentorName || null,
            profilePic: data.profilePic || null,
            attendancePercentage: data.attendancePercentage ?? 85,
            createdAt: data.createdAt,
          });
        });
        list.sort((a, b) => a.name.localeCompare(b.name));
        callback(list);
      },
      (error) => console.error("Error listening to students:", error),
    );
  }

  /**
   * Listen to all mentors/faculty in real-time
   */
  public onMentors(callback: (mentors: FacultyUserDoc[]) => void): Unsubscribe {
    const colRef = collection(db, "users");
    const q = query(colRef, where("role", "==", "faculty"));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: FacultyUserDoc[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          list.push({
            id: docSnap.id,
            name: data.name || "",
            email: data.email || "",
            phone: data.phone || "",
            role: "faculty",
            departmentId: data.departmentId || "",
            departmentName: data.departmentName || "",
            designation: data.designation || "Faculty Mentor",
            profilePic: data.profilePic || null,
            createdAt: data.createdAt,
          });
        });
        list.sort((a, b) => a.name.localeCompare(b.name));
        callback(list);
      },
      (error) => console.error("Error listening to faculty:", error),
    );
  }

  /**
   * Real-time Dashboard Statistics
   */
  public onDashboardStats(callback: (stats: DashboardStats) => void): Unsubscribe {
    const colRef = collection(db, "users");
    return onSnapshot(
      colRef,
      (snapshot) => {
        let totalUsers = 0;
        let totalAdmins = 0;
        let totalFaculty = 0;
        let totalStudents = 0;
        let unassignedStudents = 0;

        snapshot.forEach((docSnap) => {
          totalUsers++;
          const d = docSnap.data();
          if (d.role === "admin") {
            totalAdmins++;
          } else if (d.role === "faculty") {
            totalFaculty++;
          } else if (d.role === "student") {
            totalStudents++;
            if (!d.mentorId || d.mentorId === "" || d.mentorId === "null") {
              unassignedStudents++;
            }
          }
        });

        if (totalAdmins === 0) totalAdmins = 1;
        if (totalUsers === 0) totalUsers = 1;

        callback({
          totalUsers,
          totalAdmins,
          totalFaculty,
          totalStudents,
          unassignedStudents,
        });
      },
      (error) => console.error("Error listening to dashboard stats:", error),
    );
  }

  /**
   * Real-time listener for a specific student's profile & mentor assignment
   */
  public onStudentProfile(
    identifier: string,
    callback: (student: StudentUserDoc | null) => void,
  ): Unsubscribe {
    const colRef = collection(db, "users");
    const cleanId = identifier.trim().toLowerCase();

    return onSnapshot(colRef, (snapshot) => {
      let matched: StudentUserDoc | null = null;
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        if (
          d.role === "student" &&
          (docSnap.id === identifier ||
            d.email?.toLowerCase() === cleanId ||
            d.usn?.toLowerCase() === cleanId)
        ) {
          matched = {
            id: docSnap.id,
            name: d.name || "",
            email: d.email || "",
            phone: d.phone || "",
            usn: d.usn || "",
            role: "student",
            departmentId: d.departmentId || "",
            departmentName: d.departmentName || "",
            academicYear: d.academicYear || "",
            semester: Number(d.semester) || 1,
            section: d.section || "A",
            mentorId: d.mentorId || null,
            mentorName: d.mentorName || null,
            profilePic: d.profilePic || null,
            attendancePercentage: d.attendancePercentage ?? 85,
            createdAt: d.createdAt,
          };
        }
      });
      callback(matched);
    });
  }

  // ==========================================
  // ACADEMIC STRUCTURE CRUD METHODS
  // ==========================================

  public async addDepartment(data: { name: string; code: string; description?: string }): Promise<string> {
    const cleanCode = data.code.trim().toUpperCase();
    const docId = `dept_${cleanCode.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
    await setDoc(doc(db, "departments", docId), {
      name: data.name.trim(),
      code: cleanCode,
      description: data.description?.trim() || "",
      createdAt: serverTimestamp(),
    });
    return docId;
  }

  public async updateDepartment(
    id: string,
    data: Partial<{ name: string; code: string; description: string }>,
  ): Promise<void> {
    const docRef = doc(db, "departments", id);
    const updateData: any = {};
    if (data.name) updateData.name = data.name.trim();
    if (data.code) updateData.code = data.code.trim().toUpperCase();
    if (data.description !== undefined) updateData.description = data.description.trim();
    await updateDoc(docRef, updateData);
  }

  public async deleteDepartment(id: string): Promise<void> {
    await deleteDoc(doc(db, "departments", id));
    // Cascade delete associated years, semesters, sections, batches
    const years = await getDocs(query(collection(db, "academicYears"), where("departmentId", "==", id)));
    for (const y of years.docs) await deleteDoc(doc(db, "academicYears", y.id));

    const sems = await getDocs(query(collection(db, "semesters"), where("departmentId", "==", id)));
    for (const s of sems.docs) await deleteDoc(doc(db, "semesters", s.id));

    const secs = await getDocs(query(collection(db, "sections"), where("departmentId", "==", id)));
    for (const sec of secs.docs) await deleteDoc(doc(db, "sections", sec.id));

    const batches = await getDocs(query(collection(db, "batches"), where("departmentId", "==", id)));
    for (const b of batches.docs) await deleteDoc(doc(db, "batches", b.id));
  }

  public async addAcademicYear(data: {
    departmentId: string;
    departmentCode: string;
    year: string;
  }): Promise<string> {
    const cleanYear = data.year.trim();
    const docId = `year_${data.departmentCode.toLowerCase()}_${cleanYear.replace(/[^a-z0-9]/gi, "_")}`;
    await setDoc(doc(db, "academicYears", docId), {
      departmentId: data.departmentId,
      departmentCode: data.departmentCode,
      year: cleanYear,
      createdAt: serverTimestamp(),
    });
    return docId;
  }

  public async deleteAcademicYear(id: string): Promise<void> {
    const yearDoc = await getDoc(doc(db, "academicYears", id));
    if (yearDoc.exists()) {
      const { departmentId, year } = yearDoc.data();
      await deleteDoc(doc(db, "academicYears", id));
      // Cascade delete semesters, sections, batches
      const sems = await getDocs(
        query(
          collection(db, "semesters"),
          where("departmentId", "==", departmentId),
          where("academicYear", "==", year),
        ),
      );
      for (const s of sems.docs) await deleteDoc(doc(db, "semesters", s.id));

      const secs = await getDocs(
        query(
          collection(db, "sections"),
          where("departmentId", "==", departmentId),
          where("academicYear", "==", year),
        ),
      );
      for (const sec of secs.docs) await deleteDoc(doc(db, "sections", sec.id));

      const batches = await getDocs(
        query(
          collection(db, "batches"),
          where("departmentId", "==", departmentId),
          where("academicYear", "==", year),
        ),
      );
      for (const b of batches.docs) await deleteDoc(doc(db, "batches", b.id));
    }
  }

  public async addSemester(data: {
    departmentId: string;
    academicYear: string;
    semesterNumber: number;
  }): Promise<string> {
    const docId = `sem_${data.departmentId}_${data.academicYear.replace(/[^a-z0-9]/gi, "_")}_${data.semesterNumber}`;
    await setDoc(doc(db, "semesters", docId), {
      departmentId: data.departmentId,
      academicYear: data.academicYear,
      semesterNumber: Number(data.semesterNumber),
      createdAt: serverTimestamp(),
    });
    return docId;
  }

  public async deleteSemester(id: string): Promise<void> {
    const semDoc = await getDoc(doc(db, "semesters", id));
    if (semDoc.exists()) {
      const { departmentId, academicYear, semesterNumber } = semDoc.data();
      await deleteDoc(doc(db, "semesters", id));
      // Cascade delete sections and batches
      const secs = await getDocs(
        query(
          collection(db, "sections"),
          where("departmentId", "==", departmentId),
          where("academicYear", "==", academicYear),
          where("semester", "==", semesterNumber),
        ),
      );
      for (const sec of secs.docs) await deleteDoc(doc(db, "sections", sec.id));

      const batches = await getDocs(
        query(
          collection(db, "batches"),
          where("departmentId", "==", departmentId),
          where("academicYear", "==", academicYear),
          where("semester", "==", semesterNumber),
        ),
      );
      for (const b of batches.docs) await deleteDoc(doc(db, "batches", b.id));
    }
  }

  public async addSection(data: {
    departmentId: string;
    departmentCode: string;
    academicYear: string;
    semester: number;
    name: string;
  }): Promise<string> {
    const cleanName = data.name.trim().toUpperCase();
    const docId = `sec_${data.departmentCode.toLowerCase()}_${data.academicYear.replace(/[^a-z0-9]/gi, "_")}_${data.semester}_${cleanName}`;
    await setDoc(doc(db, "sections", docId), {
      departmentId: data.departmentId,
      departmentCode: data.departmentCode,
      academicYear: data.academicYear,
      semester: Number(data.semester),
      name: cleanName,
      createdAt: serverTimestamp(),
    });
    return docId;
  }

  public async updateSection(id: string, data: { name: string }): Promise<void> {
    await updateDoc(doc(db, "sections", id), {
      name: data.name.trim().toUpperCase(),
    });
  }

  public async deleteSection(id: string): Promise<void> {
    const secDoc = await getDoc(doc(db, "sections", id));
    if (secDoc.exists()) {
      const { departmentId, academicYear, semester, name } = secDoc.data();
      await deleteDoc(doc(db, "sections", id));
      // Cascade delete batches for this section
      const batches = await getDocs(
        query(
          collection(db, "batches"),
          where("departmentId", "==", departmentId),
          where("academicYear", "==", academicYear),
          where("semester", "==", semester),
          where("sectionName", "==", name),
        ),
      );
      for (const b of batches.docs) await deleteDoc(doc(db, "batches", b.id));
    } else {
      await deleteDoc(doc(db, "sections", id));
    }
  }

  // ==========================================
  // SECTION-WISE BATCHES CRUD METHODS
  // ==========================================

  public async addBatch(data: {
    departmentId: string;
    departmentCode: string;
    academicYear: string;
    semester: number;
    sectionName: string;
    batchName: string;
    batchCode: string;
    subjectName?: string;
    trainerName?: string;
    classTiming?: string;
    location?: string;
  }): Promise<string> {
    const cleanCode = data.batchCode.trim().toUpperCase();
    const docId = `batch_${cleanCode.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
    await setDoc(doc(db, "batches", docId), {
      departmentId: data.departmentId,
      departmentCode: data.departmentCode,
      academicYear: data.academicYear,
      semester: Number(data.semester),
      sectionName: data.sectionName.trim().toUpperCase(),
      batchName: data.batchName.trim(),
      batchCode: cleanCode,
      subjectName: data.subjectName?.trim() || "",
      trainerName: data.trainerName?.trim() || "",
      classTiming: data.classTiming?.trim() || "09:00 AM",
      location: data.location?.trim() || "Main Campus Lab",
      createdAt: serverTimestamp(),
    });
    return docId;
  }

  public async deleteBatch(id: string): Promise<void> {
    await deleteDoc(doc(db, "batches", id));
  }

  // ==========================================
  // STUDENT REGISTRATION & MENTOR ASSIGNMENT
  // ==========================================

  public async registerStudent(payload: {
    name: string;
    email: string;
    phone: string;
    usn: string;
    departmentId: string;
    departmentName: string;
    academicYear: string;
    semester: number;
    section: string;
    password?: string;
  }): Promise<StudentUserDoc> {
    const cleanUsn = payload.usn.trim().toUpperCase();
    const cleanEmail = payload.email.trim().toLowerCase();

    // Check USN uniqueness
    const usnQuery = await getDocs(
      query(collection(db, "users"), where("usn", "==", cleanUsn)),
    );
    if (!usnQuery.empty) {
      throw new Error(`Student with USN "${cleanUsn}" is already registered.`);
    }

    // Check Email uniqueness
    const emailQuery = await getDocs(
      query(collection(db, "users"), where("email", "==", cleanEmail)),
    );
    if (!emailQuery.empty) {
      throw new Error(`An account with email "${cleanEmail}" already exists.`);
    }

    const docId = `stu_${cleanUsn.toLowerCase().replace(/[^a-z0-9]/g, "_")}`;
    const studentData: StudentUserDoc = {
      id: docId,
      name: payload.name.trim(),
      email: cleanEmail,
      phone: payload.phone.trim(),
      usn: cleanUsn,
      role: "student",
      departmentId: payload.departmentId,
      departmentName: payload.departmentName,
      academicYear: payload.academicYear,
      semester: Number(payload.semester),
      section: payload.section.trim().toUpperCase(),
      mentorId: null,
      mentorName: null,
      profilePic: null,
      attendancePercentage: 85.0,
      createdAt: serverTimestamp(),
    };

    await setDoc(doc(db, "users", docId), studentData);
    return studentData;
  }

  public async assignMentor(
    studentId: string,
    mentorId: string,
    assignedBy = "Admin",
  ): Promise<{ success: boolean; studentName: string; mentorName: string }> {
    const studentRef = doc(db, "users", studentId);
    const studentSnap = await getDoc(studentRef);
    if (!studentSnap.exists()) {
      throw new Error("Student document not found in Firebase.");
    }
    const studentData = studentSnap.data();

    const mentorRef = doc(db, "users", mentorId);
    const mentorSnap = await getDoc(mentorRef);
    if (!mentorSnap.exists()) {
      throw new Error("Mentor document not found in Firebase.");
    }
    const mentorData = mentorSnap.data();

    await updateDoc(studentRef, {
      mentorId: mentorId,
      mentorName: mentorData.name || "Faculty Mentor",
      updatedAt: serverTimestamp(),
    });

    const assignmentRef = collection(db, "assignments");
    await addDoc(assignmentRef, {
      studentId: studentId,
      studentName: studentData.name || "Student",
      studentUsn: studentData.usn || "",
      mentorId: mentorId,
      mentorName: mentorData.name || "Faculty Mentor",
      departmentId: studentData.departmentId || "",
      academicYear: studentData.academicYear || "",
      semester: studentData.semester || 1,
      section: studentData.section || "A",
      assignedAt: serverTimestamp(),
      assignedBy: assignedBy,
    });

    return {
      success: true,
      studentName: studentData.name,
      mentorName: mentorData.name,
    };
  }

  public async unassignMentor(studentId: string): Promise<void> {
    const studentRef = doc(db, "users", studentId);
    await updateDoc(studentRef, {
      mentorId: null,
      mentorName: null,
      updatedAt: serverTimestamp(),
    });
  }
}

export const firebaseAcademicService = new FirebaseAcademicService();
