import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, decodeJwtPayload, getRoleFromToken, isTokenExpired } from "./api-client";

export type Role = "student" | "admin";

interface AppState {
  role: Role;
  setRole: (r: Role) => void;
  syncFromStorage: () => Role | null;
  theme: "light" | "dark";
  toggleTheme: () => void;
  userName: string;
  userEmail: string;
  userUsn: string;
  userDepartment: string;
  updateUserName: (name: string) => void;
  updateUserUsn: (usn: string) => void;
  updateUserProfile: (data: { name?: string; email?: string; usn?: string; department?: string }) => void;
  logout: () => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [role, setRoleState] = useState<Role>("student");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [userName, setUserName] = useState<string>("");
  const [userEmail, setUserEmail] = useState<string>("");
  const [userUsn, setUserUsn] = useState<string>("");
  const [userDepartment, setUserDepartment] = useState<string>("");

  const syncFromStorage = useCallback(() => {
    const token = api.getToken();
    const decodedRole = getRoleFromToken(token);
    const payload = decodeJwtPayload(token);

    if (!token || !decodedRole || isTokenExpired(token)) {
      setRoleState("student");
      setUserEmail("");
      setUserName("");
      setUserUsn("");
      setUserDepartment("");
      return null;
    }

    const storedEmail = payload?.sub || localStorage.getItem("sa.email") || localStorage.getItem("mm.email") || "";
    const storedName = localStorage.getItem("sa.name") || payload?.name || "";
    const storedUsn = localStorage.getItem("sa.usn") || "";
    const storedDept = localStorage.getItem("sa.department") || "";

    setRoleState(decodedRole);
    setUserEmail(storedEmail);
    setUserUsn(storedUsn);
    setUserDepartment(storedDept);
    if (storedName) {
      setUserName(storedName);
    } else if (storedEmail) {
      setUserName(storedEmail.split("@")[0]);
    }
    return decodedRole;
  }, []);

  useEffect(() => {
    const storedTheme = ((localStorage.getItem("sa.theme") || localStorage.getItem("mm.theme")) as "light" | "dark" | null) ?? "light";
    setTheme(storedTheme);

    const decodedRole = syncFromStorage();
    if (!decodedRole) {
      if (api.getToken()) api.logout();
      return;
    }

    api.validateSession()
      .then((res) => {
        if (!res.valid) {
          setRoleState("student");
          setUserEmail("");
          setUserName("");
          setUserUsn("");
          setUserDepartment("");
          return;
        }
        setRoleState(res.role);
        if (res.profile?.name) setUserName(res.profile.name);
        if (res.profile?.email) setUserEmail(res.profile.email);
        if (res.profile?.usn) setUserUsn(res.profile.usn);
        if (res.profile?.department) {
          const deptStr = typeof res.profile.department === "object"
            ? res.profile.department?.name || res.profile.department?.code
            : res.profile.department;
          if (deptStr) setUserDepartment(String(deptStr));
        }
      })
      .catch(() => {
        // fail closed handled in validateSession
      });
  }, [syncFromStorage]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("sa.theme", theme);
  }, [theme]);

  const setRole = useCallback((r: Role) => {
    const tokenRole = syncFromStorage();
    setRoleState(tokenRole || r);
  }, [syncFromStorage]);

  const toggleTheme = () => setTheme((t) => (t === "light" ? "dark" : "light"));

  const updateUserName = (name: string) => {
    setUserName(name);
    localStorage.setItem("sa.name", name);
  };

  const updateUserUsn = (usn: string) => {
    setUserUsn(usn);
    localStorage.setItem("sa.usn", usn);
  };

  const updateUserProfile = (data: { name?: string; email?: string; usn?: string; department?: string }) => {
    if (data.name) {
      setUserName(data.name);
      localStorage.setItem("sa.name", data.name);
    }
    if (data.email) {
      setUserEmail(data.email);
      localStorage.setItem("sa.email", data.email);
    }
    if (data.usn) {
      setUserUsn(data.usn);
      localStorage.setItem("sa.usn", data.usn);
    }
    if (data.department) {
      setUserDepartment(data.department);
      localStorage.setItem("sa.department", data.department);
    }
  };

  const logout = () => {
    api.logout();
    setRoleState("student");
    setUserName("");
    setUserEmail("");
    setUserUsn("");
    setUserDepartment("");
    window.location.href = "/login";
  };

  return (
    <Ctx.Provider
      value={{
        role,
        setRole,
        syncFromStorage,
        theme,
        toggleTheme,
        userName: userName || (userEmail ? userEmail.split("@")[0] : "") || (role === "admin" ? "Admin" : "Student"),
        userEmail,
        userUsn,
        userDepartment,
        updateUserName,
        updateUserUsn,
        updateUserProfile,
        logout,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useApp() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp must be used within AppProvider");
  return c;
}
