# Sprint 5 review and retrospective

Project lead and closeout owner: Hussein Chreif. Named document reviewer: Hussein Chalhoub. [Structured closeout](sprint-closeout.json) preserves the confirmed effort, feedback, adopted action, verified Jira state, scope and technical baseline. Sprint 5 is closed in Jira by the lead's explicit instruction; closure was read back from board 34, sprint 5. Report-review and instructor-submission records remain separate.

## Delivered increment and technical review

The staff frontend now provides secure sign-in, equipment and student workspaces, live summaries, guided borrowing/return, overdue follow-up and searchable immutable history. Exact identifiers, calendar dates, authoritative conflicts and unknown-write verification preserve the backend contract. The final deployment has separate React/Nginx frontend, Spring backend and PostgreSQL containers, with only the frontend published on loopback.

Verified merged baseline: efe7c2351bfcc162974ebe5a3a440a974da56f25. Its [complete main CI](https://github.com/komayl-dbouk/Equipment-Lending-System/actions/runs/46282135715/job/141406479449) passed, including 20 packaged browser cases, 12 separate repeated readiness/accessibility cases, frontend checks, PostgreSQL verification, helper/source guards, both images, Compose demonstration and requirement-scoped release acceptance. [ELS-67](els-67-evidence.md), [ELS-68](els-68-evidence.md) and [ELS-69](els-69-evidence.md) retain their original scopes, failures, corrections and identities. Historical performance measurements are not relabeled as new runs.

## Confirmed approximate actual effort

The following record was proposed to the lead and explicitly confirmed in the project conversation. These are confirmed reconstructed approximate member totals, including prompting, implementation, corrections, review, testing and documentation. They are not independently logged sessions, per-card worklogs, measured AI time savings or a conversion from story points.

| Member | Confirmed approximate actual |
| --- | --- |
| Hussein Chreif | 16h |
| Komayl Dbouk | 6h |
| Mostafa Younes | 5h |
| Hussein Chalhoub | 8h |
| Total | 35h |

No original hourly forecast is asserted by this record, so no estimated-hour variance or hours-per-point productivity measure is invented. Card ownership identifies delivery responsibilities; the approved member totals also include shared review and correction work.

## Scope reconciliation

All 11 cards remaining in Sprint 5 are Done: ELS-53/54/55/56/57/58/60/63/67/68/69. The original 63-point plan gained one point of consolidated submission follow-up and eight follow-up points for separate containers and the recurring audit correction, yielding 72 final relative points. ELS-59/61/62/64/65/66 remain superseded outside the sprint; their 24 points are represented once by ELS-67. They are not added again.

The pre-existing ELS-68=5 and ELS-69=3 estimates were stored in Jira's other estimate field. Closeout moved the same values to the board's actual Story Points field and cleared the duplicate field. This is field reconciliation, not newly invented effort. Final scope is not an original-commitment velocity, a throughput promise or a point-to-hour conversion.

## Lead-confirmed feedback

Hussein Chreif explicitly confirmed this reflection on his behalf:

> The frontend completed the staff workflow, and separate containers improved deployment clarity. Consolidation helped finish the remaining scope. Integration corrections and ambiguous browser-test readiness caused rework; checking merged-main CI and repeating the affected checks improved confidence.

This is confirmed project-lead feedback. No retrospective meeting, independent member quotations or new frontend rehearsal is claimed.

## Adopted improvement

> Chalhoub maintains route-specific browser checks and release evidence; Chreif verifies merged-main CI, the reviewed PDF and instructor access before submission.

Completion check: the next submission handoff identifies the exact reviewed revision, successful merged CI, inspected PDF/source hashes and an actual instructor-access result before upload. ELS-69 implements route-specific readiness and repeated CI checks; the final human access/submission checks still need their actual observations.

## Remaining acceptance and submission records

The lead authorized sprint closure after confirming effort/feedback and verifying technical delivery. Closure does not supply missing frontend member usability observations, new rehearsal coverage, final human PDF acceptance, instructor repository/Jira access, official deadline time/timezone or a Moodle receipt. Moodle's one-report-PDF requirement and repository link are confirmed. No upload or external access check is inferred. The updated report is prepared for human review on a separate documentation PR; that review/merge remains visible rather than being self-approved.
