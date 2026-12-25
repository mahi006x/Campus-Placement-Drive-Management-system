package com.campusplacement.eligibility.config;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * Protects all /api/v1/** endpoints with a constant-time X-Internal-Key header check.
 * /actuator/health remains open.
 */
@Component
public class InternalKeyFilter extends OncePerRequestFilter {

    public static final String HEADER_NAME = "X-Internal-Key";

    private final byte[] expectedKeyBytes;

    public InternalKeyFilter(@Value("${eligibility.internal-api-key:}") String expectedKey) {
        this.expectedKeyBytes = expectedKey == null ? new byte[0] : expectedKey.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return path == null || !path.startsWith("/api/v1/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String provided = request.getHeader(HEADER_NAME);
        byte[] providedBytes = provided == null ? new byte[0] : provided.getBytes(StandardCharsets.UTF_8);

        if (expectedKeyBytes.length == 0 || !MessageDigest.isEqual(expectedKeyBytes, providedBytes)) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setContentType(MediaType.APPLICATION_JSON_VALUE);
            response.getWriter().write("{\"message\":\"Unauthorized: invalid or missing internal API key\"}");
            return;
        }

        filterChain.doFilter(request, response);
    }
}
