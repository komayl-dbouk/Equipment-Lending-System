# ELS-54 bounded borrower reads: verification record

Source: `origin/main` merge `c3fb8cdb10953156c02379e35cb8c6343db446fc` includes merged ELS-53 PR #29. Final implementation build-input commit: `6ccbf83f82e844e617d590371014178fceff07ce`. The notice inventory records that exact revision; the final documentation/inventory commit does not change `src/` or `pom.xml`. Jira ELS-46 is Done. This is a local engineering record, not human approval or CI acceptance.

Review handoff: [PR #30](https://github.com/komayl-dbouk/Equipment-Lending-System/pull/30) opened against main; `MaxHusseinChreif` is requested reviewer. [Build and test run 46176854743](https://github.com/komayl-dbouk/Equipment-Lending-System/actions/runs/46176854743) completed successfully at exact PR head `357e9d45a374f9428f4b0fbfefe4c5d6a3cef334`, including Java/PostgreSQL, release guards/source candidate, Docker package and release acceptance steps. This evidence-only follow-up changes the PR head, so that earlier CI result must not be relabeled as a pass for the new head; Jira records the final head/run after it completes. No human review or merge is claimed.

Environment: Windows PowerShell, Java 17.0.21.1, Maven Wrapper 3.9.11, Docker Engine 29.7.2 and isolated `els-tests` PostgreSQL 17.5 on loopback test port 5433. Existing `.env` was preserved; credentials were imported privately by the documented helper. Only synthetic `@els54.example.test` rows were created by the new integration test and removed by its fixture cleanup.

## Observed checks

| Command / check | Result |
| --- | --- |
| `git fetch origin` and PR #29 metadata | Fresh `origin/main` at ELS-53 merge `c3fb8cd`; PR #29 closed/merged with head `e99f2a4`. |
| `python -m json.tool docs/api/openapi.json` | Valid JSON. |
| Focused `mvnw.cmd -q -Dtest=StudentControllerTest,StudentServiceTest,StrictWriteValidationTest test` | Exit 0. |
| Focused `mvnw.cmd -q -Pdatabase-test -Dit.test=StudentReadContractIT verify` | After test corrections, exit 0; 3 new PostgreSQL integration tests. |
| `mvnw.cmd --batch-mode --no-transfer-progress verify` and final-source `mvnw.cmd -q verify` | Both exit 0; 200 unit/controller tests, 0 failures/errors/skips. |
| `mvnw.cmd --batch-mode --no-transfer-progress -Pdatabase-test verify` and final-source `mvnw.cmd -q -Pdatabase-test verify` | Both exit 0; 200 unit/controller plus 196 PostgreSQL integration tests, 0 failures/errors/skips. |
| `python -B tools/release/test_prepare_submission.py` | 10 guard tests passed. |
| `collect_notices.py --jar target/equipment-lending-system-0.0.1-SNAPSHOT.jar --revision 6ccbf83f82e844e617d590371014178fceff07ce --output target/release/els54-notices-final` | 72 exact artifacts inventoried; 116 upstream legal materials have unchanged artifact/material hashes. Material paths were mechanically mapped to their already committed `third-party-licenses/` locations; legal bytes were not edited. |

The new database test asserts literal `%`, `_` and `!` matches against stored rows, whitespace/case normalization, stable tied-name ID order, complete counts on empty/out-of-range pages, malformed parameters, 50 versus 51 raw IDs, duplicate/missing lookup rows, exact JSON integer tokens at `9007199254740993` and `9223372036854775807`, explicit `/lookup` routing, missing/wrong authentication and unchanged persisted row counts after rejection. It exercises the production repository directly with size 1 and successive offsets against more than one stored row. Source inspection confirms its page SQL has parameterized `LIMIT ? OFFSET ?`, matching count predicates and no Java-side all-row load; lookup uses one parameterized `IN` query with at most 50 validated entries. This is a focused query-bound oracle, not a production latency or query-plan measurement.

Final review correction: the count and page now execute in a repeatable-read, read-only service transaction so concurrent writes cannot split their PostgreSQL snapshot. Search trimming also follows the existing student normalization convention (`trim().strip()`). Both full Maven profiles were rerun successfully after this source change; the notice inventory was regenerated from the resulting JAR and final build-input commit.

## Failures and corrections

- The first focused database run failed two test assertions: MockMvc's URI builder did not decode percent/space text as the test assumed, and a default valid Basic header masked the wrong-credential case. The test now supplies literal query parameters and explicit per-request authentication. The subsequent focused and full database runs passed.
- The first notice collection stopped at an absent exact `spring-boot-jarmode-tools-3.5.16.jar` cache artifact. The exact jarmode-tools and Maven Wrapper 3.3.4 artifacts were resolved into the Maven cache; collection then completed in a fresh task-owned output directory. No dependency version or legal material was substituted.

## Boundaries and handoff

The two new routes retain the existing three-field Student response, six-field error envelope, Basic protection and integer wire IDs. Existing equipment snapshots provide equipment labels; a visible loan page can batch borrower IDs once, but equipment and loan lists remain unbounded legacy server arrays. Browser lossless-ID parsing, origin/Fetch Metadata hardening and integrated UI acceptance belong to ELS-56/64, not this backend card. Reviewer should inspect the literal SQL escape behavior, strict query parsing, and the exact-revision notice inventory. CI and human review must be recorded separately at the PR head; neither is claimed by this local record.
