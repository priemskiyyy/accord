# Security

Report a vulnerability privately through [GitHub's private vulnerability reporting](https://github.com/priemskiyyy/accord/security/advisories/new), not in a public issue. Include the version and the smallest example that shows the problem, with secrets, addresses and personal data removed.

What Accord promises, and what a report could be about:

- Nobody comes in when the first guard refuses, and a stranger hears the same for good input and for rubbish.
- Only what the contract says leaves the server.
- A write with `once` is saved once.
- The reason of a `broken` answer stays on the server. `report` gets it, and the client gets a code.

**What it cannot promise:** that a rule in one of your guards is the right one. [`attack`](packages/core/README.md) finds a guard that is missing or in the wrong place, and it cannot know what your rule should have been.
