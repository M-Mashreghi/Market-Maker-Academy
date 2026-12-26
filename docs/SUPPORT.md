# Support policy

Market Maker Academy is a free project maintained by volunteers. There is no paid support, no service-level promise and no account to support.

## What is supported

- **Version**: the latest release only (see [CHANGELOG.md](./CHANGELOG.md)). The live site always runs the latest `main`. Fixes are not backported to older tags.
- **Browsers**: current versions of Chrome, Edge, Firefox and Safari (desktop and mobile). The automated tests run Chromium, Firefox and WebKit on every release; other browsers may work but are not tested.
- **Data**: run files, backups and community scenarios made by version 1.0.0 or later keep working across minor releases ([VERSIONING.md](./VERSIONING.md)). A major release says in its notes what stops working and how to keep your data.
- **Not supported**: real-money trading, broker connections, financial advice, recovering data deleted from a browser, or scores claimed as verified rankings. The game has none of these by design.

## Getting help

1. Check the [README FAQ](../README.md#faq) and [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md).
2. Search existing issues.
3. Open an issue with the **Bug report** or **Idea or content suggestion** form. For a bug, a run link or an exported run file lets anyone replay exactly what you saw.
4. Security problems go privately, as [SECURITY.md](../SECURITY.md) describes, never in a public issue.

Maintainers aim to label new issues within two weeks. That is a goal, not a guarantee.

## Contributing scenarios

The supported way to share a scenario is a JSON file that passes the in-app import (Scenarios → Community scenarios). [examples/community/scenario-S90-quiet-open.json](../examples/community/scenario-S90-quiet-open.json) is a complete worked example, checked by `src/test/community-example.test.ts`; [SCENARIO_AUTHORING.md](./SCENARIO_AUTHORING.md) explains every field. A community scenario becomes a shipped one only through a pull request that adds fixtures and a walkthrough.
