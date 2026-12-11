package com.agro.trace.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Flyway escape hatch for checksum drift.
 *
 * A database that was migrated from a different checkout (or restored from a
 * dump) can carry schema-history checksums that no longer match the migration
 * scripts on disk. Flyway then refuses to start with
 * {@code FlywayValidateException: Migration checksum mismatch}.
 *
 * Setting {@code app.flyway.repair-on-boot=true} runs {@code flyway.repair()}
 * once, which re-aligns the recorded checksums with the scripts on disk.
 * It is opt-in and never runs by default — a genuine mismatch in production
 * should still be a hard failure.
 */
@Configuration
@ConditionalOnProperty(name = "app.flyway.repair-on-boot", havingValue = "true")
@Slf4j
public class FlywayRepairConfig {

    @Bean
    public FlywayMigrationStrategy flywayRepairStrategy() {
        return flyway -> {
            log.warn("app.flyway.repair-on-boot=true — running Flyway repair to re-align schema history checksums");
            flyway.repair();
            flyway.migrate();
        };
    }
}
