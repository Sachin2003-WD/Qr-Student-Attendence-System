package com.mentormatrix.service.impl;

import com.mentormatrix.dto.request.AdminProfileUpdateRequest;
import com.mentormatrix.dto.response.AdminResponse;
import com.mentormatrix.dto.response.DashboardResponse;
import com.mentormatrix.dto.response.ReportsAnalyticsResponse;
import com.mentormatrix.entity.Admin;
import com.mentormatrix.enums.AttendanceStatus;
import com.mentormatrix.exception.ResourceNotFoundException;
import com.mentormatrix.repository.AdminRepository;
import com.mentormatrix.repository.AttendanceRepository;
import com.mentormatrix.repository.StudentRepository;
import com.mentormatrix.service.AdminService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@Transactional
@RequiredArgsConstructor
@Slf4j
public class AdminServiceImpl implements AdminService {

    private final AdminRepository adminRepository;
    private final StudentRepository studentRepository;
    private final AttendanceRepository attendanceRepository;
    private final com.mentormatrix.repository.UserRepository userRepository;
    private final ModelMapper modelMapper;

    @Override
    public AdminResponse getAdminByEmail(String email) {
        String cleanEmail = email != null ? email.trim().toLowerCase() : "";
        return adminRepository.findByEmailAndDeletedFalse(cleanEmail)
                .map(admin -> modelMapper.map(admin, AdminResponse.class))
                .orElseGet(() -> userRepository.findByEmailAndDeletedFalse(cleanEmail)
                        .map(u -> {
                            AdminResponse resp = new AdminResponse();
                            resp.setId(u.getId());
                            resp.setName(u.getName());
                            resp.setEmail(u.getEmail());
                            resp.setPhone(u.getPhone());
                            resp.setActive(u.getActive());
                            resp.setCreatedAt(u.getCreatedAt());
                            return resp;
                        })
                        .orElseThrow(() -> new ResourceNotFoundException("Admin not found with email: " + email)));
    }

    @Override
    public List<AdminResponse> getAllAdmins() {
        return adminRepository.findAllByDeletedFalse().stream()
                .map(admin -> modelMapper.map(admin, AdminResponse.class))
                .collect(Collectors.toList());
    }

    @Override
    public AdminResponse updateProfile(String email, AdminProfileUpdateRequest request) {
        Admin admin = adminRepository.findByEmailAndDeletedFalse(email)
                .orElseThrow(() -> new ResourceNotFoundException("Admin not found with email: " + email));
        
        if (request.getName() != null) {
            admin.setName(request.getName());
        }
        if (request.getPhone() != null) {
            admin.setPhone(request.getPhone());
        }
        
        Admin updatedAdmin = adminRepository.save(admin);
        return modelMapper.map(updatedAdmin, AdminResponse.class);
    }

    @Override
    public DashboardResponse getDashboard() {
        long totalStudents = studentRepository.countByDeletedFalse();
        long totalAdmins = adminRepository.countByDeletedFalse();
        LocalDate today = LocalDate.now();

        long presentCount = attendanceRepository.countByDateAndStatus(today, AttendanceStatus.PRESENT);
        long absentCount = attendanceRepository.countByDateAndStatus(today, AttendanceStatus.ABSENT);
        long lateCount = attendanceRepository.countByDateAndStatus(today, AttendanceStatus.LATE);
        long todayTotal = presentCount + absentCount + lateCount;
        
        Map<String, Long> departmentStatistics = new HashMap<>();
        List<String> distinctDepts = studentRepository.findDistinctDepartments();
        for (String dept : distinctDepts) {
            if (dept != null) {
                departmentStatistics.put(dept, studentRepository.countByDepartmentAndDeletedFalse(dept));
            }
        }
        
        return DashboardResponse.builder()
                .totalStudents(totalStudents)
                .totalFaculty(0)
                .totalAdmins(totalAdmins)
                .totalDepartments(distinctDepts.size())
                .todayAttendanceCount(todayTotal)
                .presentCount(presentCount)
                .absentCount(absentCount)
                .lateCount(lateCount)
                .departmentStatistics(departmentStatistics)
                .build();
    }

    @Override
    @Transactional(readOnly = true)
    public ReportsAnalyticsResponse getAnalytics() {
        int currentYear = LocalDate.now().getYear();
        int startYear = currentYear - 3;

        // 1. Yearly Sessions (single grouped query across the whole 4-year range)
        LocalDate rangeStart = LocalDate.of(startYear, 1, 1);
        LocalDate rangeEnd = LocalDate.of(currentYear, 12, 31);
        Map<Integer, long[]> yearlyMap = new HashMap<>();
        for (Object[] row : attendanceRepository.getYearlyAttendanceCounts(rangeStart, rangeEnd)) {
            if (row[0] != null) {
                int yr = ((Number) row[0]).intValue();
                long total = ((Number) row[1]).longValue();
                long completed = ((Number) row[2]).longValue();
                yearlyMap.put(yr, new long[]{total, completed});
            }
        }

        List<ReportsAnalyticsResponse.YearlySessionData> yearlySessions = new ArrayList<>();
        for (int y = startYear; y <= currentYear; y++) {
            long[] counts = yearlyMap.getOrDefault(y, new long[]{0L, 0L});
            yearlySessions.add(new ReportsAnalyticsResponse.YearlySessionData(String.valueOf(y), counts[0], counts[1]));
        }

        List<ReportsAnalyticsResponse.MonthlySessionData> monthlySessions = yearlySessions.stream()
                .map(ys -> new ReportsAnalyticsResponse.MonthlySessionData(ys.getYear(), ys.getSessions(), ys.getCompleted()))
                .collect(Collectors.toList());

        // 2. Sessions by Department (single GROUP BY query)
        List<ReportsAnalyticsResponse.DeptDistributionData> deptDistribution = new ArrayList<>();
        for (Object[] row : studentRepository.countStudentsByDepartment()) {
            String deptName = (String) row[0];
            long count = ((Number) row[1]).longValue();
            if (deptName != null && !deptName.isBlank()) {
                deptDistribution.add(new ReportsAnalyticsResponse.DeptDistributionData(deptName, count));
            }
        }

        // 3. Volume Trend (computed from yearly sessions)
        List<ReportsAnalyticsResponse.VolumeTrendData> volumeTrend = yearlySessions.stream()
                .map(ys -> new ReportsAnalyticsResponse.VolumeTrendData(ys.getYear(), ys.getSessions()))
                .collect(Collectors.toList());

        // 4. Top Mentors (from Admin repository in MySQL)
        List<Admin> admins = adminRepository.findAllByDeletedFalse();
        List<ReportsAnalyticsResponse.TopMentorData> topMentors = admins.stream().map(a -> {
            String mentorName = a.getName() != null && !a.getName().isBlank() ? a.getName() : (a.getEmail() != null ? a.getEmail().split("@")[0] : "Admin Mentor");
            return new ReportsAnalyticsResponse.TopMentorData(
                    a.getId(),
                    mentorName,
                    "Academic Dept",
                    0.0,
                    0
            );
        }).collect(Collectors.toList());

        // 5. Most Active Students (single aggregate GROUP BY query, zero N+1)
        List<Object[]> studentRows = attendanceRepository.getStudentActivityStats(PageRequest.of(0, 50));
        List<ReportsAnalyticsResponse.ActiveStudentData> activeStudents = new ArrayList<>(studentRows.size());
        for (Object[] row : studentRows) {
            Long id = ((Number) row[0]).longValue();
            String rawName = (String) row[1];
            String email = (String) row[2];
            String deptName = row[3] != null ? (String) row[3] : "General";
            long totalAtt = ((Number) row[4]).longValue();
            long presentAtt = ((Number) row[5]).longValue();

            String studentName = (rawName != null && !rawName.isBlank())
                    ? rawName
                    : (email != null ? email.split("@")[0] : "Student #" + id);
            int progress = totalAtt > 0 ? (int) Math.round(((double) presentAtt / totalAtt) * 100) : 0;

            activeStudents.add(new ReportsAnalyticsResponse.ActiveStudentData(id, studentName, deptName, progress));
        }

        return ReportsAnalyticsResponse.builder()
                .yearlySessions(yearlySessions)
                .monthlySessions(monthlySessions)
                .deptDistribution(deptDistribution)
                .ratingTrend(Collections.emptyList())
                .volumeTrend(volumeTrend)
                .topMentors(topMentors)
                .activeStudents(activeStudents)
                .build();
    }

    @Override
    public void deactivateAccount(String email) {
        Admin admin = adminRepository.findByEmailAndDeletedFalse(email)
                .orElseThrow(() -> new ResourceNotFoundException("Admin not found with email: " + email));
        admin.setActive(false);
        adminRepository.save(admin);
    }

    @Override
    public void deleteAccount(String email) {
        Admin admin = adminRepository.findByEmailAndDeletedFalse(email)
                .orElseThrow(() -> new ResourceNotFoundException("Admin not found with email: " + email));
        admin.setDeleted(true);
        admin.setActive(false);
        adminRepository.save(admin);
    }
}
