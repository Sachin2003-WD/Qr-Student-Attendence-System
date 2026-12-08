package com.mentormatrix.controller;

import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Common application endpoints.
 * Token refresh is handled publicly by /auth/admin/refresh-token and /auth/student/refresh-token.
 */
@RestController
@RequestMapping("/common")
@Tag(name = "Common Controller", description = "Common endpoints for the application")
public class CommonController {
}
