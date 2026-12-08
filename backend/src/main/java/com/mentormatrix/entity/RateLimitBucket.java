package com.mentormatrix.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "rate_limit_buckets", indexes = {
        @Index(name = "idx_rate_limit_bucket_key", columnList = "bucket_key", unique = true)
})
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RateLimitBucket {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "bucket_key", nullable = false, unique = true, length = 180)
    private String bucketKey;

    @Column(name = "request_count", nullable = false)
    private int requestCount;

    @Column(name = "window_expires_at", nullable = false)
    private LocalDateTime windowExpiresAt;
}
