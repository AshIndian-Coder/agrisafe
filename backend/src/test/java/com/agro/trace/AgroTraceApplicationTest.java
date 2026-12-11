package com.agro.trace;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest(properties = "app.demo.seed=false")
@ActiveProfiles("test")
class AgroTraceApplicationTest {

    @Test
    void contextLoads() {
        // Verify the application context loads successfully
    }
}