package edu.university.equipmentlending.student.persistence;

import edu.university.equipmentlending.student.dto.Student;
import java.util.List;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/** Bounded PostgreSQL reads; callers validate limits before reaching this repository. */
@Repository
public class StudentReadRepository {
    private static final String FILTER = " WHERE lower(name) LIKE lower(?) ESCAPE '!'"
            + " OR lower(email) LIKE lower(?) ESCAPE '!'";
    private final JdbcTemplate jdbc;
    private final NamedParameterJdbcTemplate named;

    public StudentReadRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
        this.named = new NamedParameterJdbcTemplate(jdbc);
    }

    public long count(String pattern) {
        return jdbc.queryForObject("SELECT count(*) FROM student" + FILTER, Long.class,
                pattern, pattern);
    }

    public List<Student> page(String pattern, int size, long offset) {
        return jdbc.query("SELECT id, name, email FROM student" + FILTER
                        + " ORDER BY lower(name), id LIMIT ? OFFSET ?",
                (row, index) -> new Student(row.getLong("id"), row.getString("name"),
                        row.getString("email")), pattern, pattern, size, offset);
    }

    public List<Student> lookup(List<Long> ids) {
        return named.query("SELECT id, name, email FROM student WHERE id IN (:ids) ORDER BY id",
                new MapSqlParameterSource("ids", ids),
                (row, index) -> new Student(row.getLong("id"), row.getString("name"),
                        row.getString("email")));
    }
}
