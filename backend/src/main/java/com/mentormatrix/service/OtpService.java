package com.mentormatrix.service;

import com.mentormatrix.entity.OtpRecord;
import com.mentormatrix.repository.OtpRecordRepository;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class OtpService {

    private static final Logger log = LoggerFactory.getLogger(OtpService.class);
    private static final int MAX_OTP_ATTEMPTS = 5;

    private final OtpRecordRepository otpRecordRepository;
    private final SecureRandom secureRandom = new SecureRandom();

    @Value("${app.otp.expiration-minutes:10}")
    private int expirationMinutes;

    @Value("${app.otp.length:6}")
    private int otpLength;

    @Transactional
    public String generateOtp(String email) {
        String cleanEmail = (email != null ? email.trim().toLowerCase() : "");
        StringBuilder otp = new StringBuilder();
        for (int i = 0; i < otpLength; i++) {
            otp.append(secureRandom.nextInt(10));
        }

        LocalDateTime now = LocalDateTime.now();
        otpRecordRepository.deleteByExpiresAtBefore(now);
        otpRecordRepository.deleteByEmail(cleanEmail);
        otpRecordRepository.flush();

        OtpRecord record = OtpRecord.builder()
                .email(cleanEmail)
                .otpCode(otp.toString())
                .expiresAt(now.plusMinutes(expirationMinutes))
                .attempts(0)
                .createdAt(now)
                .build();
        otpRecordRepository.save(record);

        log.info("Generated DB-backed OTP for {}", cleanEmail);
        return otp.toString();
    }

    @Transactional
    public boolean validateOtp(String email, String otp) {
        String cleanEmail = (email != null ? email.trim().toLowerCase() : "");
        String cleanOtp = (otp != null ? otp.trim() : "");

        OtpRecord record = otpRecordRepository.findByEmail(cleanEmail).orElse(null);
        if (record == null) {
            return false;
        }

        if (LocalDateTime.now().isAfter(record.getExpiresAt())) {
            otpRecordRepository.deleteByEmail(cleanEmail);
            return false;
        }

        if (record.getOtpCode().equals(cleanOtp)) {
            return true;
        }

        int nextAttempts = record.getAttempts() + 1;
        if (nextAttempts >= MAX_OTP_ATTEMPTS) {
            otpRecordRepository.deleteByEmail(cleanEmail);
        } else {
            record.setAttempts(nextAttempts);
            otpRecordRepository.save(record);
        }
        return false;
    }

    @Transactional
    public void clearOtp(String email) {
        String cleanEmail = (email != null ? email.trim().toLowerCase() : "");
        otpRecordRepository.deleteByEmail(cleanEmail);
    }
}
