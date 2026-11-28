package edu.university.equipmentlending.student;

import edu.university.equipmentlending.shared.error.BusinessConflictException;
import edu.university.equipmentlending.shared.error.ApiException;
import edu.university.equipmentlending.shared.error.ResourceNotFoundException;
import edu.university.equipmentlending.shared.persistence.DatabaseConstraintMatcher;
import edu.university.equipmentlending.student.dto.Student;
import edu.university.equipmentlending.student.dto.StudentLookup;
import edu.university.equipmentlending.student.dto.StudentPage;
import edu.university.equipmentlending.student.dto.StudentWrite;
import edu.university.equipmentlending.student.persistence.StudentEntity;
import edu.university.equipmentlending.student.persistence.StudentRepository;
import edu.university.equipmentlending.student.persistence.StudentReadRepository;
import jakarta.validation.ConstraintViolationException;
import jakarta.validation.Validator;
import jakarta.validation.groups.Default;
import java.util.Locale;
import java.util.List;
import java.util.Set;
import java.util.HashSet;
import java.util.function.Supplier;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class StudentService {
    private final StudentRepository repository;
    private final StudentReadRepository readRepository;
    private final Validator validator;
    private final TransactionTemplate writes;
    private final TransactionTemplate reads;

    public StudentService(StudentRepository repository, StudentReadRepository readRepository, Validator validator,
            PlatformTransactionManager transactionManager) {
        this.repository = repository;
        this.readRepository = readRepository;
        this.validator = validator;
        writes = new TransactionTemplate(transactionManager);
        // Complete rollback before classifying a conflict, even if a caller has a transaction.
        writes.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        reads = new TransactionTemplate(transactionManager);
        reads.setReadOnly(true);
        // Count and page must observe the same PostgreSQL snapshot under concurrent writes.
        reads.setIsolationLevel(TransactionDefinition.ISOLATION_REPEATABLE_READ);
    }

    public Student register(StudentWrite input) {
        StudentWrite normalized = normalize(input);
        return write(() -> toDto(repository.saveAndFlush(
                new StudentEntity(normalized.name(), normalized.email()))));
    }

    public Student get(long id) {
        return reads.execute(status -> toDto(find(id)));
    }

    public StudentPage search(String rawQuery, String rawPage, String rawSize) {
        String query = rawQuery == null ? "" : rawQuery;
        if (query.length() > 254) throw ApiException.validationFailed();
        query = query.trim().strip();
        if (!query.isEmpty() && query.length() < 2) throw ApiException.validationFailed();
        int page = boundedDecimal(rawPage, 0, 0, 10000);
        int size = boundedDecimal(rawSize, 20, 1, 50);
        String pattern = "%" + query.replace("!", "!!").replace("%", "!%")
                .replace("_", "!_") + "%";
        return reads.execute(status -> {
            long total = readRepository.count(pattern);
            List<Student> items = readRepository.page(pattern, size, (long) page * size);
            long pages = total / size + (total % size == 0 ? 0 : 1);
            return new StudentPage(items, page, size, total, pages);
        });
    }

    public StudentLookup lookup(String rawIds) {
        if (rawIds == null || rawIds.isEmpty() || rawIds.length() > 1049) {
            throw ApiException.validationFailed();
        }
        String[] entries = rawIds.split(",", -1);
        if (entries.length > 50) throw ApiException.validationFailed();
        Set<Long> unique = new HashSet<>();
        for (String entry : entries) {
            if (!entry.matches("[0-9]+")) throw ApiException.validationFailed();
            try {
                long id = Long.parseLong(entry);
                if (id <= 0) throw ApiException.validationFailed();
                unique.add(id);
            } catch (NumberFormatException exception) {
                throw ApiException.validationFailed();
            }
        }
        List<Long> sorted = unique.stream().sorted().toList();
        return reads.execute(status -> {
            List<Student> items = readRepository.lookup(sorted);
            Set<Long> found = new HashSet<>();
            items.forEach(item -> found.add(item.id()));
            return new StudentLookup(items, sorted.stream().filter(id -> !found.contains(id)).toList());
        });
    }

    private int boundedDecimal(String raw, int defaultValue, int min, int max) {
        if (raw == null) return defaultValue;
        if (!raw.matches("[0-9]+")) throw ApiException.validationFailed();
        try {
            int value = Integer.parseInt(raw);
            if (value < min || value > max) throw ApiException.validationFailed();
            return value;
        } catch (NumberFormatException exception) {
            throw ApiException.validationFailed();
        }
    }

    public Student update(long id, StudentWrite input) {
        StudentWrite normalized = normalize(input);
        return write(() -> {
            StudentEntity student = find(id);
            student.replaceDetails(normalized.name(), normalized.email());
            return toDto(repository.saveAndFlush(student));
        });
    }

    private StudentWrite normalize(StudentWrite input) {
        validate(input, Default.class);
        StudentWrite normalized = new StudentWrite(input.name().trim().strip(),
                input.email().trim().strip().toLowerCase(Locale.ROOT));
        validate(normalized, Default.class, StudentWrite.Normalized.class);
        return normalized;
    }

    private void validate(StudentWrite input, Class<?>... groups) {
        var violations = validator.validate(input, groups);
        if (!violations.isEmpty()) {
            throw new ConstraintViolationException(violations);
        }
    }

    private Student write(Supplier<Student> action) {
        try {
            return writes.execute(status -> action.get());
        } catch (DataIntegrityViolationException exception) {
            // The transaction has ended. Never query an aborted transaction or parse SQL messages.
            if (DatabaseConstraintMatcher.matches(exception, "23505", "student_email_key")) {
                throw new BusinessConflictException("DUPLICATE_EMAIL", "Email already registered");
            }
            throw exception;
        }
    }

    private StudentEntity find(long id) {
        return repository.findById(id).orElseThrow(() ->
                new ResourceNotFoundException("STUDENT_NOT_FOUND", "Student not found"));
    }

    private Student toDto(StudentEntity entity) {
        return new Student(entity.getId(), entity.getName(), entity.getEmail());
    }
}
