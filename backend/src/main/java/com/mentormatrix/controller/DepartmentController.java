package com.mentormatrix.controller;

import com.mentormatrix.dto.request.DepartmentRequest;
import com.mentormatrix.dto.response.DepartmentAttendanceResponse;
import com.mentormatrix.entity.Department;
import com.mentormatrix.exception.ResourceNotFoundException;
import com.mentormatrix.repository.AttendanceRepository;
import com.mentormatrix.repository.BatchRepository;
import com.mentormatrix.repository.DepartmentRepository;
import com.mentormatrix.response.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/departments")
@Tag(name = "Department Controller", description = "Endpoints for department management and department-wise attendance")
@RequiredArgsConstructor
public class DepartmentController {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(DepartmentController.class);

    private final DepartmentRepository departmentRepository;
    private final AttendanceRepository attendanceRepository;
    private final BatchRepository batchRepository;

    @GetMapping
    @PreAuthorize("hasAnyRole('STUDENT', 'FACULTY', 'ADMIN')")
    public ResponseEntity<ApiResponse<List<Department>>> getAllDepartments() {
        log.info("Fetching all active departments");
        List<Department> departments = departmentRepository.findByDeletedFalse();
        return ResponseEntity.ok(ApiResponse.success("Fetched all active departments", departments));
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('STUDENT', 'FACULTY', 'ADMIN')")
    public ResponseEntity<ApiResponse<Department>> getDepartmentById(@PathVariable Long id) {
        log.info("Fetching department by ID: {}", id);
        Department department = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found with ID: " + id));
        return ResponseEntity.ok(ApiResponse.success("Fetched department details", department));
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Department>> createDepartment(@Valid @RequestBody DepartmentRequest request) {
        log.info("Creating new department: {}", request.getName());
        Department department = Department.builder()
                .name(request.getName().trim())
                .code(request.getCode().trim().toUpperCase())
                .description(request.getDescription())
                .active(true)
                .deleted(false)
                .build();
        Department saved = departmentRepository.save(department);
        return ResponseEntity.ok(ApiResponse.success("Department created successfully", saved));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<ApiResponse<Void>> deleteDepartment(@PathVariable Long id) {
        log.info("Deleting department with ID: {}", id);
        Department department = departmentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Department not found with ID: " + id));
        department.setDeleted(true);
        department.setActive(false);
        departmentRepository.save(department);
        return ResponseEntity.ok(ApiResponse.success("Department deleted successfully", null));
    }

    @GetMapping("/attendance")
    @PreAuthorize("hasAnyRole('STUDENT', 'FACULTY', 'ADMIN')")
    public ResponseEntity<ApiResponse<List<DepartmentAttendanceResponse>>> getDepartmentWiseAttendance(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate) {
        LocalDate end = endDate != null ? endDate : LocalDate.now();
        LocalDate start = startDate != null ? startDate : end.minusDays(30);
        log.info("Generating department-wise attendance statistics from {} to {}", start, end);

        Map<Long, Long> batchCountByDept = new HashMap<>();
        for (Object[] row : batchRepository.countBatchesByDepartmentId()) {
            Long deptId = ((Number) row[0]).longValue();
            long count = ((Number) row[1]).longValue();
            batchCountByDept.put(deptId, count);
        }

        List<Object[]> rows = attendanceRepository.getDepartmentAttendanceAggregates(start, end);
        List<DepartmentAttendanceResponse> responseList = new ArrayList<>(rows.size());

        for (Object[] row : rows) {
            Long deptId = ((Number) row[0]).longValue();
            String deptName = (String) row[1];
            String deptCode = (String) row[2];
            String description = (String) row[3];
            long totalStudents = ((Number) row[4]).longValue();
            long totalLogs = ((Number) row[5]).longValue();
            long presentCount = ((Number) row[6]).longValue();
            long absentCount = ((Number) row[7]).longValue();
            long totalBatches = batchCountByDept.getOrDefault(deptId, 0L);

            double percentage = totalLogs > 0 ? ((double) presentCount / totalLogs) * 100.0 : 0.0;
            percentage = Math.round(percentage * 10.0) / 10.0;

            responseList.add(DepartmentAttendanceResponse.builder()
                    .departmentId(deptId)
                    .departmentName(deptName)
                    .departmentCode(deptCode)
                    .description(description)
                    .totalStudents(totalStudents)
                    .totalBatches(totalBatches)
                    .batches(Collections.emptyList())
                    .totalAttendanceLogs(totalLogs)
                    .presentCount(presentCount)
                    .absentCount(absentCount)
                    .attendancePercentage(percentage)
                    .recentRecords(Collections.emptyList())
                    .build());
        }

        return ResponseEntity.ok(ApiResponse.success("Department-wise attendance calculated successfully", responseList));
    }
}
