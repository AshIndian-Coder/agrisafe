package com.agro.trace.security.config;

import com.agro.trace.security.filter.JwtAuthenticationFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.argon2.Argon2PasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthFilter;
    private final SecurityProperties securityProperties;

    /** Browser origins allowed to call the API (comma-separated, CORS_ALLOWED_ORIGINS). */
    @Value("${app.cors.allowed-origins:http://localhost:5173}")
    private String allowedOrigins;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(AbstractHttpConfigurer::disable)
            .headers(headers -> headers
                .frameOptions(frame -> frame.deny())
                .contentTypeOptions(contentType -> { })
                .referrerPolicy(referrer -> referrer.policy(
                    org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy.NO_REFERRER)))
            .httpBasic(AbstractHttpConfigurer::disable)
            .formLogin(AbstractHttpConfigurer::disable)
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            // Distinguish "not signed in / token expired" (401) from "signed in but
            // wrong role" (403). Without this both come back as 403 and clients
            // cannot tell that they should refresh the session instead of
            // showing a permission error.
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, authException) -> {
                    response.setStatus(401);
                    response.setContentType("application/json");
                    response.getWriter().write(
                        "{\"success\":false,\"status\":401,\"code\":\"UNAUTHORIZED\","
                            + "\"message\":\"Sign in required or session expired\"}");
                })
                .accessDeniedHandler((request, response, deniedException) -> {
                    response.setStatus(403);
                    response.setContentType("application/json");
                    response.getWriter().write(
                        "{\"success\":false,\"status\":403,\"code\":\"FORBIDDEN_ACCESS\","
                            + "\"message\":\"Your role is not permitted for this operation\"}");
                }))
            .authorizeHttpRequests(auth -> auth
                // Public endpoints
                // PIN step-up must be authenticated, so it is declared before
                // the /auth/** catch-all below.
                .requestMatchers(HttpMethod.POST, "/auth/verify-pin").authenticated()
                .requestMatchers("/auth/**").permitAll()
                .requestMatchers("/public/**").permitAll()
                .requestMatchers("/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                .requestMatchers("/actuator/health", "/actuator/info").permitAll()

                // NOTE: DB stores role names WITH ROLE_ prefix (e.g. ROLE_FARMER).
                // hasRole("X") adds ROLE_ prefix → would look for ROLE_ROLE_X.
                // So we use hasAuthority() to match the exact DB value.

                // Farmer endpoints
                .requestMatchers("/farmer/**").hasAuthority("ROLE_FARMER")

                // Agent endpoints
                .requestMatchers("/agents/**").hasAnyAuthority("ROLE_COLLECTING_AGENT", "ROLE_TESTING_AGENT", "ROLE_NODAL_CENTER_AGENT")

                // Supplier endpoints
                .requestMatchers("/suppliers/**").hasAuthority("ROLE_SUPPLIER")

                // Manufacturer endpoints
                .requestMatchers("/manufacturers/**").hasAuthority("ROLE_MANUFACTURER_EMPLOYEE")

                // Distributor endpoints
                .requestMatchers("/distributors/**").hasAnyAuthority("ROLE_DISTRIBUTOR_EMPLOYEE")

                // Retailer endpoints
                .requestMatchers("/retailers/**").hasAuthority("ROLE_RETAILER")

                // Government endpoints
                .requestMatchers("/government/**").hasAnyAuthority("ROLE_GOVERNMENT_EMPLOYEE", "ROLE_GOVERNMENT_INVESTIGATOR")

                // Admin console (participants, activity, runtime settings)
                .requestMatchers("/admin/**").hasAuthority("ROLE_SYSTEM_ADMIN")

                // Lot endpoints
                .requestMatchers("/lots/**").authenticated()

                // Generic trace lookups (any signed-in role)
                .requestMatchers("/trace/**").authenticated()

                // QR endpoints. The PNG itself only encodes the random QR id
                // (already public on the printed label) and is loaded by an
                // <img> tag, which cannot attach the Bearer token.
                .requestMatchers(HttpMethod.GET, "/qr/*/image").permitAll()
                .requestMatchers("/qr/**").authenticated()

                // Testing endpoints
                .requestMatchers("/testing/**").hasAnyAuthority("ROLE_TESTING_AGENT", "ROLE_GOVERNMENT_EMPLOYEE")

                // Organization endpoints
                .requestMatchers("/organizations/**").authenticated()

                // Participant wallet linking — any authenticated role.
                // A participant publishes their own public Polygon address;
                // private keys are never accepted by the API.
                .requestMatchers("/users/**").authenticated()

                // Product endpoints
                .requestMatchers("/products/**").permitAll()

                // Complaints
                .requestMatchers("/complaints/**").authenticated()

                // Actuator
                .requestMatchers("/actuator/**").hasAuthority("ROLE_SYSTEM_ADMIN")

                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        // Explicit origins from configuration (never "*")...
        configuration.setAllowedOrigins(Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .toList());
        // ...plus any local dev port: Vite picks 5173, 5174, ... depending on
        // what is already running, and the API uses Bearer tokens (no cookies),
        // so reflecting localhost origins is safe here. Production deployments
        // should set CORS_ALLOWED_ORIGINS to their real frontend origin.
        configuration.setAllowedOriginPatterns(List.of("http://localhost:*", "http://127.0.0.1:*"));
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        configuration.setAllowedHeaders(Arrays.asList("Authorization", "Content-Type", "X-Idempotency-Key", "X-Correlation-Id"));
        configuration.setExposedHeaders(Arrays.asList("X-Request-Id", "X-Correlation-Id"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        // Use Argon2id for PIN hashing
        return Argon2PasswordEncoder.defaultsForSpringSecurity_v5_8();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }
}