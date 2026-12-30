package com.mentormatrix.config;

import com.mentormatrix.entity.Batch;
import com.mentormatrix.entity.Course;
import com.mentormatrix.entity.Department;
import com.mentormatrix.repository.BatchRepository;
import com.mentormatrix.repository.CourseRepository;
import com.mentormatrix.repository.DepartmentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.time.LocalDate;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final JdbcTemplate jdbcTemplate;
    private final DepartmentRepository departmentRepository;
    private final CourseRepository courseRepository;
    private final BatchRepository batchRepository;

    public DataInitializer(JdbcTemplate jdbcTemplate,
                           DepartmentRepository departmentRepository,
                           CourseRepository courseRepository,
                           BatchRepository batchRepository) {
        this.jdbcTemplate = jdbcTemplate;
        this.departmentRepository = departmentRepository;
        this.courseRepository = courseRepository;
        this.batchRepository = batchRepository;
    }

    @Override
    public void run(String... args) {
        fixDatabaseSchema();
        seedDepartments();
        seedCoursesAndBatches();
    }

    private void fixDatabaseSchema() {
        boolean isMySql = false;
        try {
            String product = jdbcTemplate.execute((java.sql.Connection conn) ->
                    conn.getMetaData().getDatabaseProductName());
            isMySql = product != null && product.toLowerCase().contains("mysql");
        } catch (Exception e) {
            log.debug("Could not detect database product name: {}", e.getMessage());
        }

        if (!isMySql) {
            return;
        }

        try {
            jdbcTemplate.execute("ALTER TABLE students MODIFY COLUMN usn VARCHAR(255) NULL");
            log.info("Ensured legacy 'usn' column on 'students' is nullable.");
        } catch (Exception e) {
            log.debug("Schema fix for students usn column: {}", e.getMessage());
        }

        try {
            jdbcTemplate.execute("ALTER TABLE students MODIFY COLUMN department VARCHAR(255) NULL");
            log.info("Ensured legacy 'department' column on 'students' is nullable.");
        } catch (Exception e) {
            log.debug("Schema fix for students department column: {}", e.getMessage());
        }

        ensureColumnIfMissing("students", "name", "VARCHAR(100)");
        ensureColumnIfMissing("students", "email", "VARCHAR(100)");
        ensureColumnIfMissing("students", "phone", "VARCHAR(20)");
        ensureColumnIfMissing("students", "password", "VARCHAR(255)");

        ensureColumnIfMissing("admins", "name", "VARCHAR(100)");
        ensureColumnIfMissing("admins", "email", "VARCHAR(100)");
        ensureColumnIfMissing("admins", "phone", "VARCHAR(20)");
        ensureColumnIfMissing("admins", "password", "VARCHAR(255)");
    }

    private void ensureColumnIfMissing(String tableName, String columnName, String columnType) {
        try {
            Integer count = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM information_schema.columns " +
                            "WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?",
                    Integer.class, tableName, columnName);
            if (count != null && count == 0) {
                jdbcTemplate.execute("ALTER TABLE " + tableName + " ADD COLUMN " + columnName + " " + columnType);
            }
        } catch (Exception e) {
            log.debug("Schema fix for {}.{}: {}", tableName, columnName, e.getMessage());
        }
    }

    private void seedDepartments() {
        if (departmentRepository.count() == 0) {
            log.info("Seeding default departments...");
            createDept("Computer Science", "CS", "Department of Computer Science & Engineering");
            createDept("Information Technology", "IT", "Department of Information Technology");
            createDept("Electronics & Comm", "ECE", "Department of Electronics & Communication");
            createDept("Mechanical Eng", "ME", "Department of Mechanical Engineering");
            createDept("AIML", "AIML", "Department of Artificial Intelligence & Machine Learning");
            createDept("Civil Eng", "CIVIL", "Department of Civil Engineering");
        }
    }

    private void createDept(String name, String code, String desc) {
        Department dept = Department.builder()
                .name(name)
                .code(code)
                .description(desc)
                .active(true)
                .deleted(false)
                .build();
        departmentRepository.save(dept);
    }

    private void seedCoursesAndBatches() {
        if (courseRepository.count() == 0) {
            Department csDept = departmentRepository.findByCodeAndDeletedFalse("CS").orElse(null);
            if (csDept != null) {
                Course course = Course.builder()
                        .name("B.Tech Computer Science")
                        .code("CSE-BTECH")
                        .department(csDept)
                        .duration("4 Years")
                        .description("Bachelor of Technology in Computer Science")
                        .active(true)
                        .deleted(false)
                        .build();
                course = courseRepository.save(course);

                if (batchRepository.count() == 0) {
                    Batch batch = Batch.builder()
                            .name("CS-2026-Batch-A")
                            .batchCode("CS-2026-A")
                            .department(csDept)
                            .departmentName(csDept.getName())
                            .departmentCode(csDept.getCode())
                            .course(course)
                            .startYear(2022)
                            .endYear(2026)
                            .semester(6)
                            .section("A")
                            .branch("Main Campus")
                            .subjectName("Data Structures & Algorithms")
                            .trainerName("Faculty Lead")
                            .classTiming("09:00 AM")
                            .startDate(LocalDate.now())
                            .active(true)
                            .deleted(false)
                            .build();
                    batchRepository.save(batch);
                }
            }
        }
    }
}
