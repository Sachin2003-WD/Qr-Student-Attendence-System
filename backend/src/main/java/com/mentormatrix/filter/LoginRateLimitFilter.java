package com.mentormatrix.filter;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.mentormatrix.entity.RateLimitBucket;
import com.mentormatrix.repository.RateLimitBucketRepository;
import com.mentormatrix.response.ApiResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.time.LocalDateTime;

@Component
public class LoginRateLimitFilter extends OncePerRequestFilter {

    private static final int LOGIN_MAX_REQUESTS = 10;
    private static final int OTP_MAX_REQUESTS = 5;
    private static final Duration WINDOW_DURATION = Duration.ofMinutes(1);

    private final RateLimitBucketRepository rateLimitBucketRepository;
    private final TransactionTemplate transactionTemplate;
    private final ObjectMapper objectMapper;

    public LoginRateLimitFilter(RateLimitBucketRepository rateLimitBucketRepository,
                                TransactionTemplate transactionTemplate,
                                ObjectMapper objectMapper) {
        this.rateLimitBucketRepository = rateLimitBucketRepository;
        this.transactionTemplate = transactionTemplate;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        if (!"POST".equalsIgnoreCase(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getServletPath();
        if (path == null || path.isEmpty()) {
            path = request.getRequestURI();
        }

        String category = resolveRateLimitCategory(path);
        if (category == null) {
            filterChain.doFilter(request, response);
            return;
        }

        int maxRequests = "login".equals(category) ? LOGIN_MAX_REQUESTS : OTP_MAX_REQUESTS;
        String clientIp = extractClientIp(request);
        String bucketKey = clientIp + ":" + category;

        boolean allowed = Boolean.TRUE.equals(transactionTemplate.execute(status -> {
            LocalDateTime now = LocalDateTime.now();
            RateLimitBucket bucket = rateLimitBucketRepository.findByBucketKey(bucketKey).orElse(null);

            if (bucket == null || now.isAfter(bucket.getWindowExpiresAt())) {
                if (bucket == null) {
                    bucket = RateLimitBucket.builder()
                            .bucketKey(bucketKey)
                            .requestCount(1)
                            .windowExpiresAt(now.plus(WINDOW_DURATION))
                            .build();
                } else {
                    bucket.setRequestCount(1);
                    bucket.setWindowExpiresAt(now.plus(WINDOW_DURATION));
                }
                rateLimitBucketRepository.save(bucket);
                return true;
            }

            if (bucket.getRequestCount() >= maxRequests) {
                return false;
            }

            bucket.setRequestCount(bucket.getRequestCount() + 1);
            rateLimitBucketRepository.save(bucket);
            return true;
        }));

        if (!allowed) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setHeader("Retry-After", String.valueOf(WINDOW_DURATION.toSeconds()));
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            objectMapper.writeValue(
                    response.getWriter(),
                    ApiResponse.error("Too many requests. Please wait before trying again.")
            );
            return;
        }

        filterChain.doFilter(request, response);
    }

    private String resolveRateLimitCategory(String path) {
        if (path == null) return null;
        if (path.matches(".*/auth/(admin|student)/login/?$")) {
            return "login";
        }
        if (path.matches(".*/auth/(admin|student)/forgot-password/?$")) {
            return "forgot-password";
        }
        if (path.matches(".*/auth/(admin|student)/reset-password/?$")) {
            return "reset-password";
        }
        return null;
    }

    static String extractClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            String firstIp = xff.split(",")[0].trim();
            if (!firstIp.isEmpty() && !"unknown".equalsIgnoreCase(firstIp)) {
                return firstIp;
            }
        }
        String realIp = request.getHeader("X-Real-IP");
        if (realIp != null && !realIp.isBlank() && !"unknown".equalsIgnoreCase(realIp)) {
            return realIp.trim();
        }
        String cfIp = request.getHeader("CF-Connecting-IP");
        if (cfIp != null && !cfIp.isBlank() && !"unknown".equalsIgnoreCase(cfIp)) {
            return cfIp.trim();
        }
        return request.getRemoteAddr() != null ? request.getRemoteAddr() : "unknown";
    }
}
