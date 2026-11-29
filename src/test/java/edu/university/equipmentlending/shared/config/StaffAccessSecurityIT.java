package edu.university.equipmentlending.shared.config;

import static edu.university.equipmentlending.support.AuthenticatedMockMvcConfiguration.PASSWORD;
import static edu.university.equipmentlending.support.AuthenticatedMockMvcConfiguration.USERNAME;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.json.JsonCompareMode;

@SpringBootTest
@AutoConfigureMockMvc
class StaffAccessSecurityIT {
    private static final String EMAIL = "els46.authorized@example.test";
    private static final String BROWSER_EMAIL = "els56.browser@example.test";

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;

    @AfterEach
    void cleanFixture() {
        jdbc.update("DELETE FROM student WHERE email = ?", EMAIL);
        jdbc.update("DELETE FROM student WHERE email = ?", BROWSER_EMAIL);
    }

    @Test
    void healthIsPublicAndSanitized() throws Exception {
        mvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(
                        MediaType.parseMediaType("application/*+json")))
                .andExpect(content().json("{\"status\":\"UP\"}", JsonCompareMode.STRICT));
    }

    @Test
    void packagedShellEntryDoesNotTriggerAnAuthenticationChallenge() throws Exception {
        // The generated frontend file exists only in the delivery image. A 404 here proves
        // that this source-only test reached resource resolution rather than Basic auth.
        mvc.perform(get("/index.html"))
                .andExpect(status().isNotFound());
    }

    @Test
    void missingCredentialCannotReadProtectedData() throws Exception {
        assertUnauthorized(mvc.perform(get("/api/equipment")), "/api/equipment");
    }

    @Test
    void wrongCredentialHasSameSanitizedFailure() throws Exception {
        assertUnauthorized(mvc.perform(get("/api/equipment")
                .with(httpBasic(USERNAME, "wrong-synthetic-credential"))), "/api/equipment");
    }

    @Test
    void rejectedMutationDoesNotWrite() throws Exception {
        Integer before = jdbc.queryForObject("SELECT count(*) FROM student", Integer.class);

        assertUnauthorized(mvc.perform(post("/api/students")
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"ELS-46 Rejected Student","email":"els46.rejected@example.test"}
                        """)), "/api/students");

        Integer after = jdbc.queryForObject("SELECT count(*) FROM student", Integer.class);
        org.assertj.core.api.Assertions.assertThat(after).isEqualTo(before);
    }

    @Test
    void validCredentialPreservesAuthorizedBusinessContract() throws Exception {
        mvc.perform(post("/api/students")
                        .with(httpBasic(USERNAME, PASSWORD))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"ELS-46 Authorized Student","email":"els46.authorized@example.test"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("ELS-46 Authorized Student"))
                .andExpect(jsonPath("$.email").value(EMAIL));
    }

    @Test
    void nativeBasicJsonClientWithoutBrowserHeadersRemainsCompatible() throws Exception {
        mvc.perform(get("/api/equipment").with(httpBasic(USERNAME, PASSWORD)))
                .andExpect(status().isOk());
    }

    @Test
    void foreignOrNullBrowserOriginsAreRejectedBeforeAnyWrite() throws Exception {
        Integer before = jdbc.queryForObject("SELECT count(*) FROM student", Integer.class);
        for (String origin : new String[] {"https://attacker.example", "null"}) {
            mvc.perform(post("/api/students").with(httpBasic(USERNAME, PASSWORD))
                            .header(HttpHeaders.ORIGIN, origin)
                            .header("Sec-Fetch-Site", "cross-site")
                            .header("Sec-Fetch-Mode", "cors")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"name\":\"Blocked\",\"email\":\"blocked@example.test\"}"))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("BROWSER_REQUEST_REJECTED"))
                    .andExpect(jsonPath("$.*", hasSize(6)));
        }
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT count(*) FROM student", Integer.class))
                .isEqualTo(before);
    }

    @Test
    void trustedSameOriginBrowserWriteIsAllowedAndCookieBearingRequestsAreRejected() throws Exception {
        mvc.perform(post("/api/students").with(httpBasic(USERNAME, PASSWORD))
                        .header(HttpHeaders.ORIGIN, "http://app.example.test")
                        .header("Sec-Fetch-Site", "same-origin")
                        .header("Sec-Fetch-Mode", "cors")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"ELS 56 Browser\",\"email\":\"els56.browser@example.test\"}"))
                .andExpect(status().isCreated());
        mvc.perform(get("/api/equipment").with(httpBasic(USERNAME, PASSWORD))
                        .header(HttpHeaders.COOKIE, "ambient=not-accepted"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("BROWSER_REQUEST_REJECTED"));
    }

    @Test
    void browserMetadataRejectionsNeverReachPersistence() throws Exception {
        Integer before = jdbc.queryForObject("SELECT count(*) FROM student", Integer.class);
        String[][] cases = {
            {"http://app.example.test", "same-site", "cors"},
            {"http://app.example.test", "cross-site", "cors"},
            {null, "same-origin", "cors"},
            {"http://app.example.test", null, "cors"},
            {"http://app.example.test", "same-origin", null},
            {"http://app.example.test", "same-origin", "navigate"},
            {"http://app.example.test", "same-origin", "no-cors"}
        };
        for (String[] headers : cases) {
            var request = post("/api/students").with(httpBasic(USERNAME, PASSWORD))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"name\":\"Must not persist\",\"email\":\"els56.blocked@example.test\"}");
            if (headers[0] != null) request.header(HttpHeaders.ORIGIN, headers[0]);
            if (headers[1] != null) request.header("Sec-Fetch-Site", headers[1]);
            if (headers[2] != null) request.header("Sec-Fetch-Mode", headers[2]);
            mvc.perform(request).andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("BROWSER_REQUEST_REJECTED"))
                    .andExpect(jsonPath("$.*", hasSize(6)));
        }
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject("SELECT count(*) FROM student", Integer.class))
                .isEqualTo(before);
    }

    private static void assertUnauthorized(
            org.springframework.test.web.servlet.ResultActions result, String path) throws Exception {
        result.andExpect(status().isUnauthorized())
                .andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE,
                        "Basic realm=\"equipment-lending\""))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.status").value(401))
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                .andExpect(jsonPath("$.message").value("Staff credentials required"))
                .andExpect(jsonPath("$.path").value(path))
                .andExpect(jsonPath("$.fieldErrors").isMap())
                .andExpect(jsonPath("$.fieldErrors.*", empty()))
                .andExpect(jsonPath("$.*", hasSize(6)))
                .andExpect(content().string(org.hamcrest.Matchers.not(
                        org.hamcrest.Matchers.containsString(PASSWORD))))
                .andExpect(content().string(org.hamcrest.Matchers.not(
                        org.hamcrest.Matchers.containsString("els46.rejected@example.test"))));
    }
}
