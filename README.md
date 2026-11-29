# University Equipment Lending System

A RESTful Web API for managing equipment loans at a university, built with **Java** and **Spring Boot**.

The system helps university staff maintain an inventory of equipment, record student borrowing and returns, check availability, and track overdue loans.

> **Status:** The staff frontend and Spring API are implemented, with separate frontend/backend/PostgreSQL containers. Sprints 1-5 are closed; [Sprint 5 effort and feedback](reports/sprint-5/progress-review-and-retrospective.md) are confirmed. The merged technical baseline passed CI. Final human report/rehearsal acceptance, instructor access and the actual Moodle submission remain separate release records. Remote deployment requires verified HTTPS; the local deployment binds to loopback.

The [project proposal](docs/proposal.md), [team plan and Sprint 1 kickoff](docs/team-plan.md), and [initial Jira backlog snapshot](docs/jira-backlog.json) define the delivery plan for the submission deadline. Work is tracked on the [ELS Scrum board](https://equipment-lending-system.atlassian.net/jira/software/c/projects/ELS/boards/34).

The [test strategy](docs/testing/test-strategy.md), [GQM measurement plan](docs/testing/gqm-plan.md), and [reference practice evidence map](docs/reference-practice-traceability.md) guide verification. Use the [testing and effort templates](docs/testing/evidence-templates.md) and [AI interaction template](ai-log/interaction-template.md) to record evidence as work occurs.

The [Sprint 1 artifact index](docs/sprint-1-artifacts.md) links the [detailed requirements](docs/requirements/requirements.md), [architecture and models](docs/design/architecture.md), [OpenAPI contract](docs/api/openapi.json), [borrowing specification](docs/specifications/borrow-equipment.md), and review records needed before implementation.

## Overview

University equipment such as laptops, projectors, cameras, and laboratory tools is often tracked using spreadsheets or paper records. This can make it difficult to identify available items, confirm who has borrowed an item, and monitor return deadlines.

This project aims to centralize those records and enforce consistent lending rules. The original scope was a **staff-managed backend API**. Sprint 5 added the staff web interface; student accounts and a student portal remain outside the scope.

## MVP Features

- **Student management:** Register, view, and update student records.
- **Equipment management:** Add, view, update, and, when permitted, delete equipment records.
- **Availability checking:** Identify equipment available for borrowing.
- **Loan management:** Record loans with borrowing and due dates.
- **Return management:** Record returns and make equipment available again.
- **Overdue tracking:** Find active loans past their due dates.
- **Loan history:** View loans associated with a student or equipment item.

## Technology Stack

| Component | Technology |
| --- | --- |
| Language | Java |
| Framework | Spring Boot |
| API | REST / JSON |
| Staff frontend | React, TypeScript, Vite |
| Delivery | Docker Compose, Nginx frontend proxy, separate Spring backend |
| Persistence | Spring Data JPA, relational database |
| Build tool | Maven |
| Validation | Jakarta Bean Validation |
| Testing | JUnit, Spring Boot Test |
| API testing / documentation | Postman or OpenAPI |

The application will follow a layered design: **controllers** handle HTTP requests, **services** enforce business rules, and **repositories** manage database access.

## Data Model

| Entity | Main Fields | Description |
| --- | --- | --- |
| **Student** | ID, name, university email | The registered borrower. |
| **Equipment** | ID, inventory code, name, category, description | One physical item with a unique inventory code. |
| **Loan** | ID, student, equipment, borrowing date, due date, return date | One borrowing transaction and its return. |

A student can have many loans. An equipment item can have many loans over time, but **only one active loan at a time**. A loan is considered active while its return date is empty; equipment availability is derived from this condition.

## Business Rules

- Only registered students can borrow equipment.
- Equipment cannot be borrowed if it already has an active loan.
- The due date must be later than the borrowing date.
- A loan can be returned only once, and its return date cannot precede the borrowing date.
- An active loan is overdue when its due date has passed.
- Students and equipment referenced by existing loans cannot be deleted, preserving loan history.
- Concurrent borrowing requests must not create more than one active loan for the same item.

## API Endpoints

All endpoints use the `/api` prefix and exchange JSON data.

| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/students` | Register a student. |
| `GET` | `/api/students` | Browse/search a bounded student page. |
| `GET` | `/api/students/lookup` | Resolve up to 50 borrower IDs in one request. |
| `GET` | `/api/students/{id}` | Get a student by ID. |
| `PUT` | `/api/students/{id}` | Update a student. |
| `POST` | `/api/equipment` | Add equipment. |
| `GET` | `/api/equipment` | List equipment. |
| `GET` | `/api/equipment?available=true` | List available equipment. |
| `PUT` | `/api/equipment/{id}` | Update equipment details. |
| `DELETE` | `/api/equipment/{id}` | Delete equipment if allowed. |
| `POST` | `/api/loans` | Create a loan. |
| `GET` | `/api/loans` | List loans; optionally filter by student or equipment. |
| `POST` | `/api/loans/{id}/return` | Record an equipment return. |
| `GET` | `/api/loans/overdue` | List overdue active loans. |

The [API contract](docs/api/contract.md) and [OpenAPI](docs/api/openapi.json) describe implemented behavior. Behavior changes require reviewed contract updates.

## Example Workflow

1. A staff member registers a student and adds a camera to the inventory.
2. The student requests the camera, and staff check that it is available.
3. Staff create a loan with a borrowing date and due date.
4. The camera becomes unavailable until it is returned.
5. Staff record the return, making the camera available again.
6. The completed loan remains accessible in the loan history.

If the due date passes without a recorded return, the loan appears in the overdue list.

## Testing and Deliverables

Core automated tests cover successful borrowing and returns, unavailable equipment, duplicate returns, invalid dates, overdue detection, and simultaneous requests for the same item.

The planned deliverables are the Spring Boot source code, relational data model, documented API with sample requests, automated tests, and a demonstration of the lending workflow.

## Local setup

The delivery package uses Java 17, Spring Boot 3.5.16, Maven Wrapper 3.9.11 and PostgreSQL 17.5. Follow [Local setup and verification](docs/deployment/local-setup.md) to build separate frontend/backend Docker images, run the loopback-only three-service deployment, seed synthetic data and validate the lending workflow. Credentials are supplied only through environment variables; `.env.example` contains placeholders, not usable secrets.

For student requests, replacement-update examples and database-free test commands, see the [API contract](docs/api/contract.md) and [ELS-29 verification evidence](docs/testing/els-29-student-management.md). PostgreSQL tests run through the existing `database-test` profile; local unit/controller checks do not need a database.

## Consolidated Engineering Report

The [report](reports/final-report.md) contains the reference-practice traceability table and links verified lifecycle evidence. The [maintenance plan](docs/maintenance/maintenance-plan.md) defines future change procedures. Final refactoring, measurement, delivery, acceptance and team-review evidence is tracked in the [finalization checklist](reports/finalization-checklist.md); report preparation is not final submission acceptance.


## Complete staff web application

Docker Compose runs three services: `frontend` (React assets and Nginx reverse proxy), `app` (Spring Boot API) and `postgres`. The root `Dockerfile` builds only the backend; `frontend/Dockerfile` builds only the frontend. Only the frontend publishes a loopback port. It forwards API and health requests to the internal backend, preserving one browser origin and the existing staff protections. Open `http://127.0.0.1:8080/signin` with the private staff credential; keep ELS_TRUSTED_APP_ORIGIN aligned with the exact browser URL. See the [separate-container guide](docs/deployment/separate-containers.md) and [staff user guide](docs/frontend/els-67-user-guide.md).

Overview, equipment/student management and the lending desk use real authenticated data. Borrowing has a review/confirmation step, history-safe returns and explicit uncertain-write verification. Overdue/history preserve server AND filters and date rules. Keyboard/reduced-motion and small-screen layouts are supported.

The [canonical final report](reports/final-report.md) and rendered `output/pdf/equipment-lending-report.pdf` document source, design, tests, quality work and selected agent interactions. Moodle requires one final-report PDF plus the GitHub repository; final human approval, instructor access and the actual submission receipt remain explicit gates in ELS-67. See the [frontend demonstration handoff](docs/presentation/els-67-frontend-handoff.md).

## Sprint 5 closeout

Sprint 5 is closed in Jira with 11 Done delivery cards. [The confirmed review and retrospective](reports/sprint-5/progress-review-and-retrospective.md) records 35h approximate actual member effort, lead feedback, the adopted improvement and 72 final relative scope points. Instructor access, final human report acceptance and the actual Moodle upload/receipt remain separate from technical sprint closure.
