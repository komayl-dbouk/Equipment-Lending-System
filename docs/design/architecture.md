# Equipment Lending Architecture and Data Design

This document reflects the implementation merged through ELS-35. Responsible member: Komayl
Dbouk; assigned ELS-37 reviewer: Hussein Chalhoub (`husseinchalhoubb`).

## Components and responsibilities

The system is one Spring Boot application rooted at `edu.university.equipmentlending`.
`student`, `equipment` and `loan` own their controllers, DTOs, services and feature-specific
repositories. Controllers bind HTTP and DTO validation. Services own transaction boundaries,
normalization and business rules. Repositories access JPA entities or read-only DTO
projections. `shared/config` supplies the strict text parser, application clock and stateless
staff access filter;
`shared/error` supplies the public error contract; and `shared/persistence` supplies exact
SQLSTATE/constraint-name matching for feature conflict classifiers.

```mermaid
flowchart TB
  Client[Local staff API client] -->|Basic credential| Security[SecurityFilterChain]
  Client -->|No credential| Health[Sanitized health]
  Security --> StudentC[StudentController]
  Security --> EquipmentC[EquipmentController]
  Security --> LoanC[LoanController]
  Security --> ReturnC[LoanReturnController]
  Security --> QueryC[LoanQueryController]
  Entry[StaffAuthenticationEntryPoint] -. sanitized 401 .-> Client

  StudentC --> StudentS[StudentService]
  EquipmentC --> EquipmentS[EquipmentService]
  LoanC --> LoanS[LoanService]
  ReturnC --> ReturnS[LoanReturnService]
  QueryC --> QueryS[LoanQueryService]

  StudentS --> StudentR[StudentRepository]
  EquipmentS --> EquipmentR[EquipmentRepository]
  EquipmentS --> LoanR[LoanRepository]
  LoanS --> StudentR
  LoanS --> EquipmentR
  LoanS --> LoanR
  ReturnS --> EquipmentR
  ReturnS --> LoanR
  QueryS --> QueryR[LoanQueryRepository]
  QueryS --> Clock[Clock in Asia/Beirut]

  StudentR --> DB[(PostgreSQL)]
  EquipmentR --> DB
  LoanR --> DB
  QueryR --> DB
  Errors[ApiExceptionHandler] -. handles controller failures .-> StudentC
  Errors -.-> EquipmentC
  Errors -.-> LoanC
  Errors -.-> ReturnC
  Errors -.-> QueryC
```

Spring Security protects every `/api/**` operation with one environment-configured staff
credential. The filter is stateless; missing and invalid credentials share one sanitized JSON
challenge. `/actuator/health` is the only public route. The application does not terminate TLS,
so remote access remains conditional on external HTTPS.

## Implementation class model

```mermaid
classDiagram
  SecurityConfiguration --> StaffAccessProperties
  SecurityConfiguration --> StaffAuthenticationEntryPoint
  SecurityConfiguration --> StudentController
  SecurityConfiguration --> EquipmentController
  SecurityConfiguration --> LoanController
  SecurityConfiguration --> LoanReturnController
  SecurityConfiguration --> LoanQueryController

  StudentController --> StudentService
  StudentController ..> StudentWrite
  StudentController ..> StudentDto
  StudentService --> StudentRepository
  StudentService --> StudentEntity

  EquipmentController --> EquipmentService
  EquipmentController ..> EquipmentWrite
  EquipmentController ..> EquipmentResponse
  EquipmentService --> EquipmentRepository
  EquipmentService --> LoanRepository
  EquipmentRepository --> EquipmentEntity
  EquipmentRepository ..> EquipmentResponse
  EquipmentRepository ..> LoanEntity

  LoanController --> LoanService
  LoanReturnController --> LoanReturnService
  LoanQueryController --> LoanQueryService
  LoanService --> StudentRepository
  LoanService --> EquipmentRepository
  LoanService --> LoanRepository
  LoanReturnService --> EquipmentRepository
  LoanReturnService --> LoanRepository
  LoanQueryService --> LoanQueryRepository
  LoanQueryService --> Clock
  LoanController ..> LoanWrite
  LoanReturnController ..> ReturnWrite
  LoanController ..> LoanDto
  LoanReturnController ..> LoanDto
  LoanQueryController ..> LoanDto
  LoanService --> LoanMapper
  LoanReturnService --> LoanMapper
  LoanMapper ..> LoanDto
  LoanMapper --> LoanEntity
  LoanRepository --> LoanEntity
  LoanQueryRepository ..> LoanDto

  LoanEntity "*" --> "1" StudentEntity
  LoanEntity "*" --> "1" EquipmentEntity
  StudentService --> DatabaseConstraintMatcher
  EquipmentService --> DatabaseConstraintMatcher
  LoanService --> DatabaseConstraintMatcher
  ApiExceptionHandler ..> ApiError
```

`StudentDto` and `LoanDto` label the Java records
`student.dto.Student` and `loan.dto.Loan`; they are not persistence entities. DTO mapping is
explicit, and controllers never serialize JPA graphs. Repositories do not invoke services or
controllers. Services may share repositories to preserve one lock order without introducing
circular service dependencies.

Student raw limits are validated before trimming. The service trims names, trims and lowercases
email with `Locale.ROOT`, validates normalized email syntax, then writes through a
`REQUIRES_NEW` `TransactionTemplate`. Equipment services trim text, uppercase inventory
codes and use Spring transactions. Loan writes use dedicated transaction templates so commit or
rollback completes before a success or classified conflict leaves the service.

## Relational model

```mermaid
erDiagram
  STUDENT ||--o{ LOAN : borrower_history
  EQUIPMENT ||--o{ LOAN : item_history
  STUDENT {
    bigint id PK
    varchar name
    varchar email UK
  }
  EQUIPMENT {
    bigint id PK
    varchar inventory_code UK
    varchar name
    varchar category
    varchar description
  }
  LOAN {
    bigint id PK
    bigint student_id FK
    bigint equipment_id FK
    date borrowing_date
    date due_date
    date return_date
  }
```

| Column or constraint | Implemented design |
| --- | --- |
| Primary IDs | Database-generated `BIGINT` primary keys |
| Student identifier | Stored normalized email is unique; name/email are required |
| Equipment identifier | Stored normalized inventory code is unique |
| Loan references | Required restrictive foreign keys; history cannot be cascade-deleted |
| Loan dates | Borrowing/due required; return nullable; database checks enforce due after borrowing and return on/after borrowing |
| Active-loan invariant | Partial unique index on `loan(equipment_id)` where `return_date IS NULL` |
| History lookup | Indexes on `loan.student_id` and `loan.equipment_id` |
| Availability and overdue | Derived by queries; no mutable status or availability column |

Flyway V1 owns this schema and Hibernate runs with `ddl-auto=validate`. PostgreSQL, rather than
H2, is required to establish the foreign-key, check, partial-index and locking behavior.

## Borrowing transaction

```mermaid
sequenceDiagram
  actor Staff
  participant C as LoanController
  participant S as LoanService
  participant SR as StudentRepository
  participant ER as EquipmentRepository
  participant LR as LoanRepository
  participant DB as PostgreSQL

  Staff->>C: POST /api/loans
  C->>S: validated LoanWrite
  S->>S: reject dueDate <= borrowingDate
  S->>S: begin REQUIRES_NEW transaction
  S->>SR: find student
  SR->>DB: SELECT student
  S->>ER: findByIdForUpdate equipment
  ER->>DB: SELECT equipment FOR UPDATE
  S->>LR: active-loan existence check
  LR->>DB: SELECT active loan
  alt active loan exists
    S-->>C: 409 EQUIPMENT_UNAVAILABLE
  else available
    S->>LR: saveAndFlush new LoanEntity
    LR->>DB: INSERT and enforce FK, dates and partial unique index
    S->>S: commit
    S-->>C: exact six-field Loan DTO
    C-->>Staff: 201
  end
```

The student lookup occurs before the equipment lock, but equipment is the first locked mutable
resource. Borrow, return and equipment deletion all serialize on that equipment row. A confirmed
`ux_loan_active_equipment` violation is translated after rollback; unrelated persistence
failures remain sanitized `500 INTERNAL_ERROR`. No successful DTO is returned before commit.

## Return transaction

```mermaid
sequenceDiagram
  actor Staff
  participant C as LoanReturnController
  participant S as LoanReturnService
  participant LR as LoanRepository
  participant ER as EquipmentRepository
  participant DB as PostgreSQL

  Staff->>C: POST /api/loans/{id}/return
  C->>S: validated ReturnWrite
  S->>S: begin REQUIRES_NEW transaction
  S->>LR: read immutable equipment ID
  LR->>DB: scalar SELECT
  S->>ER: lock equipment
  ER->>DB: SELECT equipment FOR UPDATE
  S->>LR: lock and reread loan
  LR->>DB: SELECT loan FOR UPDATE
  alt returnDate before borrowingDate
    S-->>C: 400 INVALID_RETURN_DATE
  else return already recorded
    S-->>C: 409 LOAN_ALREADY_RETURNED
  else active loan
    S->>LR: set only returnDate and flush
    LR->>DB: UPDATE and enforce date check
    S->>S: commit
    C-->>Staff: 200 with updated Loan DTO
  end
```

The scalar reference lookup does not place an unlocked loan entity in the persistence context.
After waiting for equipment, the service locks and rereads the loan, so two valid returns yield
one committed success and one conflict. The original student, equipment and borrowing/due dates
remain immutable; reborrowing creates another row.

Read-only query transactions project loan DTOs directly. History filters combine with AND and
order by loan ID. Equipment lists project response DTOs in one repository query, left joining
only active loans and applying the optional availability filter in the database. The active-loan
partial unique index prevents duplicate equipment results; returned history does not join.
Create/update response mapping still checks availability for the single affected item.
Overdue uses `returnDate IS NULL AND dueDate < today`, where today comes from the injected
Beirut clock.

Equipment conflict classification uses the exact structured Hibernate constraint name and
SQLSTATE, following the student/borrowing convention. A constraint name appearing only in an
exception message or rejected value cannot turn an unrelated persistence failure into a
business conflict. Unrelated failures retain the sanitized internal-error response.

## Deployment model

```mermaid
flowchart LR
  Staff[Local staff browser] -->|loopback HTTP| Frontend[Nginx and React assets]
  Frontend -->|API / health with original metadata| App[Spring Boot process]
  App -->|JDBC with environment credentials| DB[(PostgreSQL 17.5)]
  Compose[Docker Compose delivery] --> App
  Compose --> Frontend
  Compose --> DB
  Flyway[Flyway migrations] --> DB
  DbEnv[ELS_DB_* environment variables] --> App
  StaffEnv[ELS_STAFF_USERNAME and ELS_STAFF_PASSWORD] --> App
  Remote[Remote staff client] -. requires external HTTPS .-> App
```

The delivery baseline runs separate non-root frontend and backend images plus internal-only PostgreSQL through
Compose, exposing only the loopback frontend port. Secrets belong in an ignored local `.env`
and runtime environment; the image contains no credentials. Staff access is enforced by the application, but remote use remains
prohibited unless the deployment provides and verifies HTTPS. The local run proves only
loopback HTTP behavior.

## Decision records

[ADR 001](../decisions/001-layered-application.md) covers architecture,
[ADR 002](../decisions/002-database-and-concurrency.md) covers persistence and locking, and
[ADR 003](../decisions/003-dates-privacy-and-contract.md) covers dates, privacy and API
conventions. See the [human-readable API contract](../api/contract.md) and
[OpenAPI document](../api/openapi.json) for the exact external shapes.


## Staff frontend increment

The React/TypeScript staff SPA has its own Dockerfile and Nginx runtime container. The root Dockerfile builds only the Spring backend. Nginx serves the allowlisted shell/assets and proxies API/health requests to internal app:8080, preserving original security metadata and error bodies without upstream retries. Feature view/state modules use one shared auth/transport/cache boundary and existing DTOs. BorrowForm, ReturnForm, LoanDesk and its read/model modules separate mutation review/recovery from history/reference loading. PostgreSQL/Flyway/service transaction ownership is unchanged. Private API access, trusted browser origin and Fetch Metadata remain enforced. See docs/deployment/separate-containers.md and the ELS-67 staff guide.
