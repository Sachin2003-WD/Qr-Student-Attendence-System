package com.mentormatrix;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableJpaAuditing
@EnableAsync
public class MentorMatrixApplication {

    private static final Logger log = LoggerFactory.getLogger(MentorMatrixApplication.class);

    public static void main(String[] args) {
        SpringApplication.run(MentorMatrixApplication.class, args);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void logActiveProfiles(ApplicationReadyEvent event) {
        Environment env = event.getApplicationContext().getEnvironment();
        String[] active = env.getActiveProfiles();
        String profiles = active.length > 0 ? String.join(", ", active) : "default";
        log.info("=== Attendrix Backend Started | Active Spring Profile(s): [{}] ===", profiles);
    }
}
