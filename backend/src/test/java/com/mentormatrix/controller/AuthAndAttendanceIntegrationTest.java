package com.mentormatrix.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthAndAttendanceIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void studentRegisterLoginAndFetchProfile_andRetiredMarkEndpointReturns404() throws Exception {
        String registerPayload = """
                {
                  "name": "Integration Student",
                  "usn": "1NT24CS999",
                  "email": "integration.student@example.com",
                  "phone": "9876543211",
                  "password": "Password@123",
                  "confirmPassword": "Password@123",
                  "department": "CS",
                  "semester": 1,
                  "section": "A"
                }
                """;

        mockMvc.perform(post("/auth/student/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());

        String loginPayload = """
                {
                  "email": "integration.student@example.com",
                  "password": "Password@123"
                }
                """;

        MvcResult loginResult = mockMvc.perform(post("/auth/student/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andReturn();

        JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String token = loginJson.path("data").path("accessToken").asText();

        mockMvc.perform(get("/student/profile")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.email").value("integration.student@example.com"));

        // Negative test: legacy /attendance/mark endpoint was retired and must not exist
        mockMvc.perform(post("/attendance/mark")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"qrToken\":\"ANY-TOKEN\"}"))
                .andExpect(status().isNotFound());

        // Student logout
        mockMvc.perform(post("/auth/student/logout")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }

    @Test
    void adminRegisterLoginFetchProfileAndLogout() throws Exception {
        String registerPayload = """
                {
                  "name": "Integration Admin",
                  "email": "integration.admin@example.com",
                  "phone": "9876543212",
                  "password": "Password@123",
                  "confirmPassword": "Password@123"
                }
                """;

        mockMvc.perform(post("/auth/admin/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.accessToken").isNotEmpty());

        String loginPayload = """
                {
                  "email": "integration.admin@example.com",
                  "password": "Password@123"
                }
                """;

        MvcResult loginResult = mockMvc.perform(post("/auth/admin/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(loginPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andReturn();

        JsonNode loginJson = objectMapper.readTree(loginResult.getResponse().getContentAsString());
        String token = loginJson.path("data").path("accessToken").asText();

        mockMvc.perform(get("/admin/profile")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.email").value("integration.admin@example.com"));

        mockMvc.perform(post("/auth/admin/logout")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true));
    }
}
