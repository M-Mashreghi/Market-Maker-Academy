# English-only content and naming policy

This project must be delivered entirely in English: filenames, documentation, UI controls, lessons, quiz items, comments, descriptions, issue templates, release notes and examples. Do not create non-English guide files or bundled translations. English is the sole release language unless the user explicitly changes scope in the future.

## UI language
- Prefer short verbs: “Place quote”, “Cancel”, “Next event”, “Replay”, “Try again”.
- Define finance words on first use: *bid* (price at which you are willing to buy), *ask* (price at which you are willing to sell), *inventory* (units you hold), *markout* (reference price move after a trade).
- Avoid “guaranteed profit”, “real market”, “verified rank”, or “AI knows why” claims unless actually supported and applicable.
- Error messages must say what went wrong, what value was rejected and what user can do; include useful context without leaking hidden information.

## Source naming
- Files: `kebab-case.md` for new implementation-facing docs if needed; existing uppercase canonical docs retain their names for compatibility.
- Component names: PascalCase; TypeScript functions: camelCase; scenario IDs `S01..S10`; lesson IDs `L01..L24`; tasks `TASK-P.N`.
- Do not introduce random locale format variations in the simulation core; render decimals, currency and dates at the presentation boundary.

## QA
`python scripts/check_plan.py` scans text files for Arabic/Persian code points and rejects non-English filenames. Manual review must also catch untranslated words written in Latin script. `src/test/english-copy.test.tsx` also rejects letters from any non-Latin script (Greek allowed for math), variant spellings, forbidden claims and placeholder text; wording and terms are listed in [COPY_REFERENCE.md](./COPY_REFERENCE.md). Mathematical notation and standard Unicode symbols may be used when helpful.
