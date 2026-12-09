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
        boolean isPostgres = false;
        try {
            String product = jdbcTemplate.execute((java.sql.Connection conn) ->
                    conn.getMetaData().getDatabaseProductName());
            isPostgres = product != null && product.toLowerCase().contains("postgresql");
        } catch (Exception e) {
            log.debug("Could not detect database product name: {}", e.getMessage());
        }

        if (isPostgres) {
            try {
                jdbcTemplate.execute("ALTER TABLE students ALTER COLUMN usn DROP NOT NULL");
                log.info("Ensured legacy 'usn' column on 'students' is nullable.");
            } catch (Exception e) {
                log.debug("Schema fix for students usn column: {}", e.getMessage());
            }

            try {
                jdbcTemplate.execute("ALTER TABLE students ALTER COLUMN department DROP NOT NULL");
                log.info("Ensured legacy 'department' column on 'students' is nullable.");
            } catch (Exception e) {
                log.debug("Schema fix for students department column: {}", e.getMessage());
            }

            try {
                java.util.List<String> legacyNotNullCols = jdbcTemplate.queryForList(
                        "SELECT column_name FROM information_schema.columns " +
                                "WHERE table_schema = 'public' AND table_name = 'students' AND is_nullable = 'NO' " +
                                "AND column_name NOT IN ('id', 'active', 'deleted', 'status')",
                        String.class);
                for (String col : legacyNotNullCols) {
                    jdbcTemplate.execute("ALTER TABLE students ALTER COLUMN \"" + col + "\" DROP NOT NULL");
                    log.info("Dropped legacy NOT NULL constraint on students.{}", col);
                }
            } catch (Exception e) {
                log.debug("Schema fix for legacy NOT NULL columns on students: {}", e.getMessage());
            }

            try {
                java.util.List<String> adminLegacyCols = jdbcTemplate.queryForList(
                        "SELECT column_name FROM information_schema.columns " +
                                "WHERE table_schema = 'public' AND table_name = 'admins' AND is_nullable = 'NO' " +
                                "AND column_name NOT IN ('id', 'active', 'deleted')",
                        String.class);
                for (String col : adminLegacyCols) {
                    jdbcTemplate.execute("ALTER TABLE admins ALTER COLUMN \"" + col + "\" DROP NOT NULL");
                    log.info("Dropped legacy NOT NULL constraint on admins.{}", col);
                }
            } catch (Exception e) {
                log.debug("Schema fix for legacy NOT NULL columns on admins: {}", e.getMessage());
            }
        }

        try {
            jdbcTemplate.execute("ALTER TABLE students ADD COLUMN IF NOT EXISTS name VARCHAR(100)");
            jdbcTemplate.execute("ALTER TABLE students ADD COLUMN IF NOT EXISTS email VARCHAR(100)");
            jdbcTemplate.execute("ALTER TABLE students ADD COLUMN IF NOT EXISTS phone VARCHAR(20)");
            jdbcTemplate.execute("ALTER TABLE students ADD COLUMN IF NOT EXISTS password VARCHAR(255)");
        } catch (Exception e) {
            log.debug("Schema fix for students columns: {}", e.getMessage());
        }

        try {
            jdbcTemplate.execute("ALTER TABLE admins ADD COLUMN IF NOT EXISTS name VARCHAR(100)");
            jdbcTemplate.execute("ALTER TABLE admins ADD COLUMN IF NOT EXISTS email VARCHAR(100)");
            jdbcTemplate.execute("ALTER TABLE admins ADD COLUMN IF NOT EXISTS phone VARCHAR(20)");
            jdbcTemplate.execute("ALTER TABLE admins ADD COLUMN IF NOT EXISTS password VARCHAR(255)");
        } catch (Exception e) {
            log.debug("Schema fix for admins columns: {}", e.getMessage());
        }

        if (isPostgres) {
            String[] baseEntityTables = {
                    "users", "students", "admins", "departments", "courses", "batches",
                    "subjects", "faculty", "attendances", "attendance_sessions",
                    "notifications", "otps", "refresh_tokens", "otp_records", "rate_limit_buckets"
            };
            for (String tbl : baseEntityTables) {
                try {
                    jdbcTemplate.execute("ALTER TABLE " + tbl + " ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE");
                    jdbcTemplate.execute("ALTER TABLE " + tbl + " ADD COLUMN IF NOT EXISTS deleted BOOLEAN NOT NULL DEFAULT FALSE");
                    jdbcTemplate.execute("ALTER TABLE " + tbl + " ADD COLUMN IF NOT EXISTS created_at TIMESTAMP(6)");
                    jdbcTemplate.execute("ALTER TABLE " + tbl + " ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP(6)");
                    jdbcTemplate.execute("ALTER TABLE " + tbl + " ADD COLUMN IF NOT EXISTS created_by VARCHAR(255)");
                    jdbcTemplate.execute("ALTER TABLE " + tbl + " ADD COLUMN IF NOT EXISTS updated_by VARCHAR(255)");
                } catch (Exception e) {
                    log.debug("BaseEntity column sync for {}: {}", tbl, e.getMessage());
                }
            }

            String[] studentColumns = {
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS user_id BIGINT",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS student_id VARCHAR(50)",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS department_id BIGINT",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS course_id BIGINT",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS batch_id BIGINT",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS semester INT",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS section VARCHAR(10)",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS college VARCHAR(100)",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS university VARCHAR(100)",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS year_of_passing INT",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_image VARCHAR(255)",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS address TEXT",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS interests TEXT",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS skills TEXT",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS gender VARCHAR(20)",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS dob DATE",
                    "ALTER TABLE students ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'"
            };
            for (String ddl : studentColumns) {
                try {
                    jdbcTemplate.execute(ddl);
                } catch (Exception e) {
                    log.debug("Student column sync ({}): {}", ddl, e.getMessage());
                }
            }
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
