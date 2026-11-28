package edu.university.equipmentlending.student;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.aMapWithSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import edu.university.equipmentlending.student.persistence.StudentReadRepository;
import edu.university.equipmentlending.support.AuthenticatedMockMvcConfiguration;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class StudentReadContractIT {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired StudentReadRepository reads;

    @BeforeEach @AfterEach
    void cleanOwnedRows() {
        jdbc.update("DELETE FROM student WHERE email LIKE '%@els54.example.test'");
    }

    @Test
    void searchIsLiteralStableBoundedAndHasTruthfulTotals() throws Exception {
        long beta = seed("Beta", "beta@els54.example.test");
        long a2 = seed("alpha", "a2@els54.example.test");
        long a1 = seed("ALPHA", "a1@els54.example.test");
        seed("Percent 50%", "percent@els54.example.test");
        seed("Under_score", "under@els54.example.test");
        seed("Bang!", "bang@els54.example.test");
        long all = jdbc.queryForObject("SELECT count(*) FROM student", Long.class);

        JsonNode first = body("/api/students?page=0&size=2");
        assertThat(first.size()).isEqualTo(5);
        assertThat(first.get("items").size()).isEqualTo(2);
        assertThat(first.get("totalElements").longValue()).isEqualTo(all);
        assertThat(first.get("totalPages").longValue()).isEqualTo((all + 1) / 2);
        JsonNode tied = body("/api/students?q=AlPhA&size=2");
        assertThat(tied.get("items").size()).isEqualTo(2);
        assertThat(tied.get("items").get(0).get("id").longValue()).isEqualTo(Math.min(a1, a2));
        assertThat(tied.get("items").get(1).get("id").longValue()).isEqualTo(Math.max(a1, a2));
        assertThat(tied.get("totalElements").longValue()).isEqualTo(2);
        assertThat(mapper.readTree(mvc.perform(get("/api/students").param("q", "50%")
                .with(httpBasic(AuthenticatedMockMvcConfiguration.USERNAME,
                        AuthenticatedMockMvcConfiguration.PASSWORD)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString())
                .get("totalElements").longValue()).isEqualTo(1);
        assertThat(body("/api/students?q=er_").get("totalElements").longValue()).isEqualTo(1);
        assertThat(body("/api/students?q=ng!").get("totalElements").longValue()).isEqualTo(1);
        assertThat(body("/api/students?q=missing").get("totalPages").longValue()).isZero();
        JsonNode distant = body("/api/students?q=alpha&page=10000&size=2");
        assertThat(distant.get("items").isEmpty()).isTrue();
        assertThat(distant.get("totalElements").longValue()).isEqualTo(2);
        assertThat(mapper.readTree(mvc.perform(get("/api/students").param("q", "  ")
                .with(httpBasic(AuthenticatedMockMvcConfiguration.USERNAME,
                        AuthenticatedMockMvcConfiguration.PASSWORD)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString())
                .get("totalElements").longValue()).isEqualTo(all);
        assertThat(reads.page("%", 1, 0)).hasSize(1);
        assertThat(reads.page("%", 1, 1)).hasSize(1);
        assertThat(beta).isPositive();
    }

    @Test
    void lookupDeduplicatesSortsAndKeepsExactLongJsonTokens() throws Exception {
        long small = seed("Small", "small@els54.example.test");
        long precise = 9007199254740993L;
        long maximum = Long.MAX_VALUE;
        seedAt(precise, "Precise", "precise@els54.example.test");
        seedAt(maximum, "Maximum", "maximum@els54.example.test");
        long missing = precise + 1;
        JsonNode result = body("/api/students/lookup?ids=" + maximum + "," + small
                + "," + precise + "," + small + "," + missing);
        assertThat(result.size()).isEqualTo(2);
        assertThat(result.get("items").size()).isEqualTo(3);
        assertThat(result.get("items").get(0).get("id").longValue()).isEqualTo(small);
        assertThat(result.get("items").get(1).get("id").asText()).isEqualTo("9007199254740993");
        assertThat(result.get("items").get(2).get("id").asText()).isEqualTo("9223372036854775807");
        assertThat(result.get("missingIds").get(0).asText()).isEqualTo("9007199254740994");
        assertThat(result.get("items").get(2).get("id").isIntegralNumber()).isTrue();
        assertThat(body("/api/students/" + maximum).get("id").asText())
                .isEqualTo("9223372036854775807");
        JsonNode fifty = body("/api/students/lookup?ids=" + (small + ",").repeat(49) + small);
        assertThat(fifty.get("items").size()).isEqualTo(1);
        assertThat(fifty.get("missingIds").size()).isZero();
    }

    @Test
    void rejectsInvalidInputBeforeQueryAndProtectsBothRoutes() throws Exception {
        seed("Private", "private@els54.example.test");
        long before = jdbc.queryForObject("SELECT count(*) FROM student", Long.class);
        for (String path : List.of("/api/students?q=a", "/api/students?q=" + "x".repeat(255),
                "/api/students?page=-1", "/api/students?page=%2B1", "/api/students?page=1.5",
                "/api/students?page=10001", "/api/students?page=2147483648",
                "/api/students?size=0", "/api/students?size=51", "/api/students?size=1.5",
                "/api/students/lookup", "/api/students/lookup?ids=", "/api/students/lookup?ids=1,",
                "/api/students/lookup?ids=0", "/api/students/lookup?ids=-1",
                "/api/students/lookup?ids=%2B1", "/api/students/lookup?ids=1.5",
                "/api/students/lookup?ids=9223372036854775808",
                "/api/students/lookup?ids=" + "1,".repeat(50) + "1",
                "/api/students/lookup?ids=" + "9".repeat(1050))) {
            mvc.perform(get(path).with(httpBasic(AuthenticatedMockMvcConfiguration.USERNAME,
                    AuthenticatedMockMvcConfiguration.PASSWORD))).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$", aMapWithSize(6)))
                    .andExpect(jsonPath("$.code").value("VALIDATION_FAILED"));
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM student", Long.class)).isEqualTo(before);
        for (String path : List.of("/api/students?q=Private", "/api/students/lookup?ids=1")) {
            mvc.perform(get(path)).andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
            mvc.perform(get(path).with(httpBasic(AuthenticatedMockMvcConfiguration.USERNAME, "wrong")))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("UNAUTHORIZED"))
                    .andExpect(content().string(org.hamcrest.Matchers.not(
                            org.hamcrest.Matchers.containsString("private@els54.example.test"))));
        }
    }

    private JsonNode body(String path) throws Exception {
        return mapper.readTree(mvc.perform(get(path).with(httpBasic(
                AuthenticatedMockMvcConfiguration.USERNAME,
                AuthenticatedMockMvcConfiguration.PASSWORD))).andExpect(status().isOk()).andReturn()
                .getResponse().getContentAsString());
    }

    private long seed(String name, String email) {
        return jdbc.queryForObject("INSERT INTO student(name,email) VALUES (?,?) RETURNING id",
                Long.class, name, email);
    }

    private void seedAt(long id, String name, String email) {
        jdbc.update("INSERT INTO student(id,name,email) VALUES (?,?,?)", id, name, email);
    }
}
