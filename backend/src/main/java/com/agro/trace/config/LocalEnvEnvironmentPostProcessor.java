package com.agro.trace.config;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.env.EnvironmentPostProcessor;
import org.springframework.boot.env.PropertiesPropertySourceLoader;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.FileSystemResource;

/**
 * Loads the local development {@code .env} file from the repository no matter
 * which directory the JVM was started in.
 *
 * <p>Spring's {@code spring.config.import} only accepts fixed relative paths,
 * so an IDE that starts the app from the repository parent directory (a common
 * IntelliJ default) silently misses {@code backend/.env} and falls back to
 * mock email. This post-processor looks for the canonical
 * {@code backend/.env} relative to the working directory, its ancestors and
 * its immediate child projects, which covers every launch location used in
 * development without hard-coding absolute paths.
 *
 * <p>Values are appended as the lowest-precedence property source, so real
 * environment variables (containers, CI, the shell) always win. A file can be
 * pinned explicitly with {@code AGRISAFE_ENV_FILE} or
 * {@code -Dagrisafe.env.file}.
 */
public class LocalEnvEnvironmentPostProcessor implements EnvironmentPostProcessor, Ordered {

    private static final Logger log = LoggerFactory.getLogger(LocalEnvEnvironmentPostProcessor.class);

    private static final String ENV_FILE = ".env";
    private static final String BACKEND_DIR = "backend";
    private static final int MAX_ANCESTOR_LEVELS = 6;

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        Path envFile = locateEnvFile();
        if (envFile == null) {
            log.debug("[ENV] No local .env file found; using environment variables and defaults only");
            return;
        }
        try {
            List<PropertySource<?>> sources = new PropertiesPropertySourceLoader()
                    .load("local-env", new FileSystemResource(envFile));
            for (PropertySource<?> source : sources) {
                environment.getPropertySources().addLast(source);
            }
            // Logging is not initialised yet while environment post-processors
            // run, so expose the path for the startup diagnostics that the
            // notification providers print later.
            environment.getPropertySources().addLast(new MapPropertySource(
                    "local-env-metadata", Map.of(LOADED_ENV_FILE_PROPERTY, envFile.toString())));
            log.info("[ENV] Loaded local configuration from {}", envFile);
        } catch (IOException ex) {
            log.error("[ENV] Could not read local configuration from {}", envFile, ex);
        }
    }

    public static final String LOADED_ENV_FILE_PROPERTY = "agrisafe.loaded-env-file";

    @Override
    public int getOrder() {
        // Run after application.yml has been loaded so ${...} placeholders in
        // that file resolve against these values during binding.
        return Ordered.LOWEST_PRECEDENCE;
    }

    static Path locateEnvFile() {
        Path explicit = explicitFile();
        if (explicit != null) {
            return explicit;
        }

        Path workingDirectory = Path.of(System.getProperty("user.dir", ".")).toAbsolutePath().normalize();
        Path found = findBackendEnvInAncestors(workingDirectory);
        if (found != null) {
            return found;
        }
        found = findEnvInWorkingDirectory(workingDirectory);
        if (found != null) {
            return found;
        }
        return findInChildProjects(workingDirectory);
    }

    private static Path explicitFile() {
        String configured = System.getProperty("agrisafe.env.file");
        if (configured == null || configured.isBlank()) {
            configured = System.getenv("AGRISAFE_ENV_FILE");
        }
        if (configured == null || configured.isBlank()) {
            return null;
        }
        Path file = Path.of(configured).toAbsolutePath().normalize();
        if (Files.isRegularFile(file)) {
            return file;
        }
        log.warn("[ENV] AGRISAFE_ENV_FILE points to {}, but no file exists there", file);
        return null;
    }

    private static Path findBackendEnvInAncestors(Path workingDirectory) {
        int level = 0;
        for (Path directory = workingDirectory; directory != null && level <= MAX_ANCESTOR_LEVELS;
                directory = directory.getParent(), level++) {
            Path backendEnv = directory.resolve(BACKEND_DIR).resolve(ENV_FILE);
            if (Files.isRegularFile(backendEnv)) {
                return backendEnv;
            }
        }
        return null;
    }

    /**
     * A bare {@code .env} in the working directory is only trusted when that
     * directory is itself a Maven module or is named {@code backend}. Without
     * this guard, launching from a directory such as the Desktop would pick
     * up an unrelated project's file.
     */
    private static Path findEnvInWorkingDirectory(Path workingDirectory) {
        Path env = workingDirectory.resolve(ENV_FILE);
        if (!Files.isRegularFile(env)) {
            return null;
        }
        boolean mavenModule = Files.isRegularFile(workingDirectory.resolve("pom.xml"));
        boolean backendDirectory = workingDirectory.getFileName() != null
                && BACKEND_DIR.equals(workingDirectory.getFileName().toString());
        return mavenModule || backendDirectory ? env : null;
    }

    /**
     * IntelliJ is often opened on the folder that contains the repository
     * (e.g. {@code Desktop/AgriSafeProject/AGRISAFE}); in that case the .env
     * lives one level down and no ancestor contains it. Only direct children
     * that are Maven backend modules are considered, which keeps the scan
     * cheap and avoids picking up an unrelated project's file.
     */
    private static Path findInChildProjects(Path workingDirectory) {
        try (Stream<Path> children = Files.list(workingDirectory)) {
            return children
                    .filter(Files::isDirectory)
                    .sorted()
                    .map(child -> child.resolve(BACKEND_DIR))
                    .filter(backend -> Files.isRegularFile(backend.resolve("pom.xml")))
                    .map(backend -> backend.resolve(ENV_FILE))
                    .filter(Files::isRegularFile)
                    .findFirst()
                    .orElse(null);
        } catch (IOException ex) {
            log.debug("[ENV] Could not scan {} for a local .env file", workingDirectory, ex);
            return null;
        }
    }
}
