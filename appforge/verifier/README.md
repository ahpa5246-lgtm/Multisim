# AppForge browser acceptance worker

Run this service on a separate Linux worker with Docker CPU, memory, and
process limits enabled. It listens on loopback. Put an HTTPS reverse proxy in
front of `POST /verify`, then configure the HTTPS URL and the same secret token
in AppForge. The worker uses an operator-authored suite file. Model output
cannot change its checks, tolerances, or expected data.

Build and check the image from the repository root:

```sh
docker build -t appforge-browser-verifier:local appforge/verifier
node --test appforge/verifier/suite.test.mjs
node appforge/verifier/smoke.mjs "$(docker image inspect --format '{{.Id}}' appforge-browser-verifier:local)"
```

For service startup, set `APPFORGE_VERIFIER_IMAGE` to that local image ID,
`APPFORGE_VERIFIER_TOKEN` to a secret of at least 24 characters, and
`APPFORGE_VERIFIER_SUITE_FILE` to the trusted JSON suite. Start it with
`node appforge/verifier/server.mjs`. The default loopback port is 4180.
Configure `APPFORGE_VERIFIER_SUITE` on AppForge to equal the suite ID.

A suite contains independently checkable browser steps. For example:

```json
{
  "id": "example-workbench-v1",
  "cases": [{
    "name": "A saved script can run",
    "steps": [
      { "action": "click", "selector": "#run" },
      { "action": "text", "selector": "#output", "includes": "42" }
    ]
  }]
}
```

Supported actions are `click`, `fill` (with `value`), `text` (with
`includes`), `disabled`, and `numeric-csv`. The last clicks an export
control and compares a numeric CSV against the suite's `columns`, `rows`,
and absolute `tolerance`. Every case must include an assertion.

The container receives only the HTML and the suite. It uses a read-only
filesystem, a limited temporary directory, no host mounts, no outbound network,
no credentials, and bounded runtime and resources. It returns check results
and the artifact digest used by AppForge's publication gate. The smoke test
uses the manually built Control Studio example and an independent SciPy
reference. It is not a MATLAB compatibility or autonomous generation test.
