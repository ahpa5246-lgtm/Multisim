# AppForge Phase 0 repository audit

Baseline `42e0ab24fc6e15fc4eaab75887532241d8231fc3` from `origin/main`. The workspace contained no repository checkout, so this audit used a fresh clone. Remote HEAD and main matched, and the experimental branch had no remote ref. The local branch `appforge/experimental-development` started clean and tracks no upstream. The root and all recursive submodules were inspected at their pinned revisions.

## Architecture and verification

The project has two desktop entry points. `scripts/build.py` configures and installs pinned Qucs-S as a separate Qt application. `prototype/run_workbench.py` opens the independent Tk editor. Its `Document` in `core.py` owns the native circuit format and connectivity. The instrument mixin snapshots the document, starts a bounded ngspice subprocess via `spice.Engine`, discards cancelled and stale results, and formats completed vectors for the native instruments. The educational solver in `core.py` remains available for its existing tests. The primary Tk Run command invokes ngspice.

The most recent commits add AM excitation, a lecture circuit, and classic Tk shell updates. Older design and parity sections record the earlier educational solver and absent instruments. Current source and CI establish which workflows supersede those entries. [The machine-readable inventory](APPFORGE_INVENTORY.json) records test type, limitations, and disposition per capability.

| Check | Observed outcome |
|---|---|
| `python -m unittest discover -s tests -v` | 6 passed on the host. Synthetic arrays verify the RC validator. |
| `python -m compileall -q prototype/workbench` | Passed on the host. |
| Workbench Python CI at baseline | Passed on Python 3.11 with Xvfb and installed ngspice. Both actual Tk capture steps passed, including the AM waveform. |
| Desktop foundation CI at baseline | Real RC solver job passed. Qt build cancelled during compilation, before the binary check and upload. |
| Desktop foundation CI at `089c25d` | Both jobs passed on the earlier revision, with the same Qucs-S pin. |

[Current workbench CI](https://github.com/ahpa5246-lgtm/Multisim/actions/runs/40372119120) · [Current foundation CI](https://github.com/ahpa5246-lgtm/Multisim/actions/runs/40372119400) · [Earlier foundation CI](https://github.com/ahpa5246-lgtm/Multisim/actions/runs/40371538719)

Windows installation and interaction, NI numerical comparison, and real .ms14 roundtrips remain unverified. Course experiments exercise representative circuits with documented limits. Solver vectors and screenshots establish different aspects of behavior.

## Source and licensing

Repository additions and pinned Qucs-S are GPL-2.0-or-later. The model catalog preserves upstream authors and corresponding source. The metadata inspector carries the pinned ISC decoder notice. ngspice is invoked as a separately installed executable. The exact pinned notices must travel with any future distribution. The research ledger records candidates for HDL and RF work. No additional extraction of third-party code is needed for the first mission.

## Independent Linux baseline

An Ubuntu 24.04 container pinned to image digest `sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b` ran tracked files from `git archive HEAD`, with ngspice 42, Tk and Xvfb installed. The independent run exited 0.

| Command inside container | Outcome |
|---|---|
| `python3 -m unittest discover -s tests -v` | 6 passed |
| `python3 scripts/verify_rc.py --output /tmp/rc.json` | 511 samples, maximum error 0.000014681872 V |
| `xvfb-run -a env PYTHONPATH=prototype python3 -m unittest discover -s prototype/tests -v` | 63 passed, zero skips |
| `python3 scripts/verify_course.py --output /tmp/course` | 87 of 87 passed |

The archived tree excludes submodule contents. This run establishes the Python and solver baseline. It does not cover the Qt build.
