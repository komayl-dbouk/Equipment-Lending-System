# Accessibility audit readiness correction

The lead requested correction of the failed post-merge main pipeline. Source inspection found that Equipment readiness could match Overview's camera heading and any main h1. The earlier navigation-transition explanation did not address this defect.

Eight original local audit repetitions passed, so intermittent CI reproduction is not claimed. A cold lazy-module experiment produced a loading fallback and did not validate the retained-page hypothesis. A controlled click-boundary hold then proved the old readiness guard accepted the wrong actual screen in both Chrome and Firefox. The corrected guard requires intended route, exact workspace h1 and active navigation. The same regression detects deliberately bad contrast, removes the style, and verifies restoration. Full axe assertions remain enabled with richer color diagnostics and stable route/heading checks.

The fix is limited to browser tests and evidence, without product CSS or application behavior changes. Complete two-engine packaged, frontend and both Maven verification profiles passed. Commands, scoped failures/controls and actual outcomes are recorded in reports/sprint-5/els-69-evidence.md and validation JSON. Review is requested from Hussein Chalhoub; no agent self-approval/merge or fabricated human record is claimed.

The CI handoff additionally repeats both affected cases three times per engine after the full suite. The owned runner validates the repeat count and retains honest filtered-result scope; no retry or rule exclusion is introduced. Production build inputs remain unchanged.
