package edu.university.equipmentlending.shared.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import edu.university.equipmentlending.shared.error.ApiError;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.filter.OncePerRequestFilter;

/** Applies ADR-004 browser protection without weakening metadata-free native Basic clients. */
public final class BrowserRequestProtectionFilter extends OncePerRequestFilter {
    private final BrowserRequestProtectionProperties properties;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    BrowserRequestProtectionFilter(BrowserRequestProtectionProperties properties,
            ObjectMapper objectMapper, Clock clock) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !request.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {
        if (request.getHeader(HttpHeaders.COOKIE) != null || !allowed(request)) {
            reject(request, response);
            return;
        }
        filterChain.doFilter(request, response);
    }

    private boolean allowed(HttpServletRequest request) {
        String origin = request.getHeader(HttpHeaders.ORIGIN);
        String site = request.getHeader("Sec-Fetch-Site");
        String mode = request.getHeader("Sec-Fetch-Mode");
        boolean unsafe = !request.getMethod().matches("GET|HEAD|OPTIONS");
        boolean browserShaped = origin != null || site != null || mode != null;
        if (!browserShaped) return true;
        if ("null".equals(origin) || (origin != null && !properties.trustedOrigin().equals(origin))) return false;
        if ("cross-site".equals(site) || "same-site".equals(site)) return false;
        if ("navigate".equals(mode) || "no-cors".equals(mode)) return false;
        if (unsafe) return properties.trustedOrigin().equals(origin) && "same-origin".equals(site)
                && "cors".equals(mode);
        return "same-origin".equals(site) || properties.trustedOrigin().equals(origin);
    }

    private void reject(HttpServletRequest request, HttpServletResponse response) throws IOException {
        response.setStatus(HttpStatus.FORBIDDEN.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getOutputStream(), new ApiError(Instant.now(clock),
                HttpStatus.FORBIDDEN.value(), "BROWSER_REQUEST_REJECTED",
                "Browser request rejected", request.getRequestURI(), Map.of()));
    }
}
