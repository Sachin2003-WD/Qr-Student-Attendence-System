package com.mentormatrix.repository;

import com.mentormatrix.entity.RateLimitBucket;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Optional;

@Repository
public interface RateLimitBucketRepository extends JpaRepository<RateLimitBucket, Long> {
    Optional<RateLimitBucket> findByBucketKey(String bucketKey);

    @Modifying
    @Query("DELETE FROM RateLimitBucket r WHERE r.windowExpiresAt < :now")
    void deleteExpired(@Param("now") LocalDateTime now);
}
