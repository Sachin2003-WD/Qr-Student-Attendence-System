package com.mentormatrix.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mentormatrix.dto.request.LoginRequest;
import com.mentormatrix.dto.request.QrScanRequest;
import com.mentormatrix.dto.request.ResetPasswordRequest;
import com.mentormatrix.dto.request.StudentRegistrationRequest;
import com.mentormatrix.entity.*;
import com.mentormatrix.enums.AttendanceSessionStatus;
import com.mentormatrix.enums.Gender;
import com.mentormatrix.repository.*;
import com.mentormatrix.service.OtpService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private AttendanceRepository attendanceRepository;
    @Autowired private AttendanceSessionRepository sessionRepository;
    @Autowired private StudentRepository studentRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private DepartmentRepository departmentRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private BatchRepository batchRepository;
    @Autowired private SubjectRepository subjectRepository;
    @Autowired private FacultyRepository facultyRepository;
    @Autowired private OtpService otpService;

    private String uniqueSuffix;

    @BeforeEach
    void setup() {
        uniqueSuffix = String.valueOf(System.nanoTime());
    }

    private StudentRegistrationRequest buildStudentReq(String email, String usn, String phone) {
        return StudentRegistrationRequest.builder()
                .name("Test Student")
                .usn(usn)
                .email(email)
                .phone(phone)
                .password("Secure@2026")
                .confirmPassword("Secure@2026")
                .department("CSE")
                .semester(4)
                .section("A")
                .gender(Gender.MALE)
                .dob(LocalDate.of(2004, 5, 10))
                .address("123 Campus Road")
                .build();
    }

    @Test
    void registerLoginAndProtectedRouteFlow() throws Exception {
        String email = "stu-" + uniqueSuffix + "@test.edu";
        String usn = "1MS22CS" + uniqueSuffix.substring(uniqueSuffix.length() - 3);
        String phone = "98765" + uniqueSuffix.substring(uniqueSuffix.length() - 5);

        // 1. Register
        mockMvc.perform(post("/auth/student/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildStudentReq(email, usn, phone))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.token").isNotEmpty());

        // 2. Login
        LoginRequest loginReq = new LoginRequest();
        loginReq.setEmail(email);
        loginReq.setPassword("Secure@2026");

        MvcResult loginResult = mockMvc.perform(post("/auth/student/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.token").isNotEmpty())
                .andReturn();

        JsonNode root = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String token = root.path("data").path("token").asText();

        // 3. Access protected student endpoint
        mockMvc.perform(get("/student/profile")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.email").value(email));

        // 4. Student token calling admin endpoint MUST return 403
        mockMvc.perform(get("/admin/dashboard")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());

        // 5. Unauthenticated call MUST return 401
        mockMvc.perform(get("/student/profile"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void duplicateEmailAndUsnAreRejected() throws Exception {
        String email = "dup-" + uniqueSuffix + "@test.edu";
        String usn = "1MS22DP" + uniqueSuffix.substring(uniqueSuffix.length() - 3);
        String phone1 = "91234" + uniqueSuffix.substring(uniqueSuffix.length() - 5);
        String phone2 = "92345" + uniqueSuffix.substring(uniqueSuffix.length() - 5);

        mockMvc.perform(post("/auth/student/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildStudentReq(email, usn, phone1))))
                .andExpect(status().isOk());

        // Duplicate email
        mockMvc.perform(post("/auth/student/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildStudentReq(email, usn + "X", phone2))))
                .andExpect(status().isConflict());

        // Duplicate USN
        mockMvc.perform(post("/auth/student/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildStudentReq("other-" + email, usn, phone2))))
                .andExpect(status().isConflict());
    }

    @Test
    void forgotPasswordOtpIsSingleUse() throws Exception {
        String email = "otp-" + uniqueSuffix + "@test.edu";
        String usn = "1MS22OT" + uniqueSuffix.substring(uniqueSuffix.length() - 3);
        String phone = "93456" + uniqueSuffix.substring(uniqueSuffix.length() - 5);

        mockMvc.perform(post("/auth/student/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(buildStudentReq(email, usn, phone))))
                .andExpect(status().isOk());

        String otp = otpService.generateOtp(email);

        ResetPasswordRequest resetReq = new ResetPasswordRequest();
        resetReq.setEmail(email);
        resetReq.setOtp(otp);
        resetReq.setNewPassword("NewPass@2026");
        resetReq.setConfirmPassword("NewPass@2026");

        // First use succeeds
        mockMvc.perform(post("/auth/student/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(resetReq)))
                .andExpect(status().isOk());

        // Second use of same OTP MUST fail (single-use)
        mockMvc.perform(post("/auth/student/reset-password")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(resetReq)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void qrScanWritesExactlyOneAttendanceRowOnDoubleSubmit() throws Exception {
        Department dept = departmentRepository.save(Department.builder()
                .name("Dept-" + uniqueSuffix)
                .code("D" + uniqueSuffix.substring(uniqueSuffix.length() - 4))
                .build());
        Course course = courseRepository.save(Course.builder()
                .name("B.E")
                .code("BE-" + uniqueSuffix.substring(uniqueSuffix.length() - 4))
                .department(dept)
                .build());
        Batch batch = batchRepository.save(Batch.builder()
                .name("Batch-" + uniqueSuffix)
                .department(dept)
                .course(course)
                .build());
        Subject subject = subjectRepository.save(Subject.builder()
                .name("Testing")
                .code("CS" + uniqueSuffix.substring(uniqueSuffix.length() - 4))
                .credits(4)
                .course(course)
                .build());

        User facUser = userRepository.save(User.builder()
                .name("Prof X")
                .email("fac-" + uniqueSuffix + "@test.edu")
                .phone("94567" + uniqueSuffix.substring(uniqueSuffix.length() - 5))
                .password("encoded")
                .role(com.mentormatrix.enums.UserRole.FACULTY)
                .active(true)
                .deleted(false)
                .build());
        Faculty faculty = facultyRepository.save(Faculty.builder()
                .facultyId("FAC-" + uniqueSuffix.substring(uniqueSuffix.length() - 4))
                .user(facUser)
                .department(dept)
                .build());

        String stuEmail = "qr-" + uniqueSuffix + "@test.edu";
        String usn = "1MS22QR" + uniqueSuffix.substring(uniqueSuffix.length() - 3);
        mockMvc.perform(post("/auth/student/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                buildStudentReq(stuEmail, usn, "95678" + uniqueSuffix.substring(uniqueSuffix.length() - 5)))))
                .andExpect(status().isOk());

        Student student = studentRepository.findByEmailAndDeletedFalse(stuEmail).orElseThrow();
        student.setBatch(batch);
        studentRepository.save(student);

        String qrToken = "QR-TEST-" + uniqueSuffix;
        AttendanceSession session = sessionRepository.save(AttendanceSession.builder()
                .batch(batch)
                .subject(subject)
                .faculty(faculty)
                .sessionDate(LocalDate.now())
                .startTime(LocalTime.now().minusMinutes(5))
                .endTime(LocalTime.now().plusMinutes(55))
                .qrToken(qrToken)
                .qrExpiresAt(LocalDateTime.now().plusMinutes(15))
                .status(AttendanceSessionStatus.ACTIVE)
                .build());

        // Login as faculty/admin? Let's login as student for /attendance/mark or create an admin token for /attendance/scan
        // Using student token for /attendance/mark or admin for /attendance/scan
        LoginRequest loginReq = new LoginRequest();
        loginReq.setEmail(stuEmail);
        loginReq.setPassword("Secure@2026");
        MvcResult loginResult = mockMvc.perform(post("/auth/student/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(loginReq)))
                .andReturn();
        String studentToken = objectMapper.readTree(loginResult.getResponse().getContentAsString())
                .path("data").path("token").asText();

        long countBefore = attendanceRepository.count();

        // Double-submit attendance mark
        String markBody = "{\"qrToken\":\"" + qrToken + "\",\"sessionId\":" + session.getId() + "}";
        mockMvc.perform(post("/attendance/mark")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(markBody))
                .andExpect(status().isOk());

        // Second submit should not create a second row
        mockMvc.perform(post("/attendance/mark")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(markBody))
                .andExpect(status().is4xxClientError());

        assertThat(attendanceRepository.count()).isEqualTo(countBefore + 1);
    }
}
