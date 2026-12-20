# LyEve Performance Benchmarks

Reproducible performance benchmarks for [LyEve Core](https://lyeve.com) and a
head-to-head comparison against other content platforms.

Everything here is designed to be **run by anyone**. We publish the harness, the
scenarios, the raw output, and the generated report so that every number on
[lyeve.com/benchmarks](https://lyeve.com/benchmarks) can be independently
reproduced, or challenged.

> **One rule governs this repo: we never publish a number we did not measure.**
> Every value carries a provenance tag (`measured`, `target`, `vendor-published`,
> or `pending`). See [METHODOLOGY.md](./METHODOLOGY.md) §7.
>
> **Correction, 2026-09-04:** that rule held, but some figures measured the
> wrong request. The harness drove the engine with a filter syntax it does not
> have, so the filter scenarios returned unfiltered lists. Every figure was
> measured again on 2026-09-25 and 2026-09-26 with the corrected harness.
> [results/ERRATA.md](./results/ERRATA.md) says what changed and why.

---

## What's here

| Path | What it is |
|------|------------|
| [`METHODOLOGY.md`](./METHODOLOGY.md) | How we test: hardware, dataset, fairness rules, provenance, how to reproduce. Read this first. |
| [`scenarios/`](./scenarios/) | The workload catalog: one file per scenario, plus a machine-readable `scenarios.json`. Includes a fully **worked example** ([`S01`](./scenarios/S01-content-read-by-id.md)). |
| [`targets/targets.json`](./targets/targets.json) | The vendor registry: LyEve + each competitor, how each is deployed, and what's fair to compare. |
| [`harness/`](./harness/) | The runnable test rig: portable k6 scripts, a Docker Compose stack per target, seed scripts, and the `run.sh` orchestrator. |
| [`results/SMALL.md`](./results/SMALL.md) | The small-server campaigns: each target alone on one virtual CPU and 1 GB. The website leads with one of them. |
| [`results/small.json`](./results/small.json) | The same campaigns, machine-readable. |
| [`results/results.json`](./results/results.json) | Canonical machine-readable results of the head-to-head on one capable machine. |
| [`results/RESULTS.md`](./results/RESULTS.md) | Human-readable report, generated from `results.json`. |
| [`results/ERRATA.md`](./results/ERRATA.md) | Corrections to figures we have published, with the measurements that prove them. |
| [`tools/`](./tools/) | The report generators (`generate-report.mjs`, `small-report.mjs`), the k6-output parser (`collect.mjs`) and the shape check (`validate.mjs`). |

---

## Quickstart

You need Docker with Compose, k6 and Node 26. The repository has no packages
to install.

1. Check your machine:

   ```bash
   make doctor
   ```

   It prints a check mark beside docker, node, k6 and compose, and ends with
   `ready to run benchmarks`. A warning line says S05 (login) reads pending on
   a stock LyEve install, which limits logins to five per fifteen minutes per
   address.

2. Run one scenario against one target:

   ```bash
   make run TARGET=lyeve SCENARIO=S01
   ```

   When it finishes it prints `done →` and its directory, `results/raw/<run-id>/`.

3. Run every scenario against every self-hostable target:

   ```bash
   make sweep
   ```

4. Regenerate `results/results.json` and `results/RESULTS.md` from the raw
   output:

   ```bash
   make report
   ```

   It prints `report: wrote results/results.json + results/RESULTS.md` and
   how many figures are measured and pending.

`make report` needs neither Docker nor k6. It rebuilds the report from what is
already in `results/raw/` and the committed LyEve baseline, so you can work on
the report without running the load tests again. `make help` lists every
target.

---

## Small-server mode

The head-to-head runs every target on one capable machine. `make small`
answers a second question: what one target does alone on the smallest server
people rent, 1 vCPU and 1 GB. The target and its own PostgreSQL run on the
remote server, and k6 drives them from another machine over the network.

```bash
make small TARGET=lyeve HOST=root@203.0.113.10 KEY=~/.ssh/bench-vm PROVIDER=<provider> PLAN=<plan>
```

The server needs SSH as root, or as a user with passwordless sudo, and the same
CPU architecture as your machine. The harness installs Docker there if it is
missing and puts only the target's compose file and images there. It measures the
boot, idle memory and one read scenario at rising rates, then removes
everything it brought. A target that fails to boot is a result, recorded with
the reason the server shows. Each run lands in
`results/raw/small/<run-id>/small.json`.

| Variable | Default | Meaning |
|---|---|---|
| `HOST` | required | SSH destination, `user@address` |
| `KEY` | required | private key for that destination |
| `SSH_PORT`, `SSH_OPTS` | `22`, none | SSH port and extra options |
| `PROVIDER`, `PLAN` | none | recorded with the rig. The CPU, cores and memory are read from the server |
| `SCENARIO` | `S01` | a read scenario |
| `RATES` | `25 50 100 200 300 500` | offered rates in req/s, run in order |
| `BOOT_TIMEOUT` | `300` | seconds the target has to answer after it starts |
| `BENCH_PORT` | `8080` | application port on the server |

### Campaigns

A campaign runs every self-hosted target on every read scenario against one
server, three times each. It reports each figure as the median of its runs,
with the lowest and highest. Put the load generator in the server's region,
on the same provider's network if you can, and run the sweep there. The
machine that holds the images (the one that built Strapi and Payload) puts
them on the server first. The load generator then needs only the Docker CLI,
Node and k6:

```bash
# from the machine that holds the images, once per server and after every
# rebuild or pull: an image whose bytes differ from that machine's is replaced
HOST=ubuntu@203.0.113.10 KEY=~/.ssh/bench.pem harness/small-sweep.sh --prepare
# from the load generator, by the server's private address
make small-sweep HOST=ubuntu@10.0.1.20 KEY=~/.ssh/bench.pem \
  CAMPAIGN=2026-10-25-aws-t2-micro PROVIDER=AWS PLAN="t2.micro, ap-southeast-1a"
make small-report
```

The sweep reboots the server before every run and waits until it is quiet.
It masks the server's timers and holds its snap refreshes until it ends. Run
it again with the same `CAMPAIGN` and it resumes where it stopped. If it stops without
restoring the timers, `harness/small-sweep.sh --restore` does. `make
small-report` summarizes every run again from its raw files. It writes
[`results/SMALL.md`](./results/SMALL.md) and `results/small.json`, newest
campaign first, so a new engine release or another provider's plan reads
beside the campaigns before it. To measure another engine image, set `LYEVE_IMAGE` for
both commands.

| Variable | Default | Meaning |
|---|---|---|
| `CAMPAIGN` | required | the name every run of the sweep carries |
| `ROUNDS` | `3` | runs of each target on each scenario |
| `TARGETS` | every self-hosted target | targets, in the order they run |
| `SCENARIOS` | every read scenario | read scenarios, in the order they run |
| `REBOOT` | `1` | `0` runs without rebooting the server first |

Every variable `make small` reads applies to each run of the sweep.

See [`METHODOLOGY.md`](./METHODOLOGY.md) §13 for the rules and what a boot
failure means.

---

## How this reaches the website

This repo is the source of truth. [lyeve.com/benchmarks](https://lyeve.com/benchmarks)
leads with one small-server campaign from [`results/small.json`](./results/small.json)
and follows with the head-to-head from [`results/results.json`](./results/results.json),
both copied from a published release. If the page and this repo ever disagree,
this repo is right and the page is stale. See [`METHODOLOGY.md`](./METHODOLOGY.md) §8.

---

## Status

The small-server campaigns run LyEve, Directus, Strapi and Payload each alone
on an AWS t2.micro, one virtual CPU and 1 GB, in three rounds.
[`results/SMALL.md`](./results/SMALL.md) holds every campaign, newest first.

The head-to-head is **measured for four engines**: LyEve, Directus 11, Strapi 5
and Payload 3. It covers image size, idle memory, cold start and all five
scenarios (S01 to S05), with every target in the same local Docker environment. Each
figure is the median of four clean runs of each target, each on a fresh
stack, with the lowest and highest beside it. The machine, the engine commit
and the method are in
[`results/rig.json`](./results/rig.json). Login (S05) reads pending for LyEve
and Strapi, whose stock configurations both rate-limit it. LyEve's
internal micro-benchmarks (auth, DB, middleware) are measured separately. The
sustained-throughput REST rows are still published as **targets** and get
promoted to `measured` once the sweep runs on the Hetzner reference host. Hosted,
vendor-run platforms (SaaS) stay context-only. We can't run them on our host,
so we never put them in a "measured on the same rig" column. A cell reads `pending`
when a run hasn't happened or blew the error budget, never a guess. Follow
[`results/RESULTS.md`](./results/RESULTS.md) for the live state.

---

## Contributing

The repository has two long-lived branches. `main` holds the published
releases, and `dev` is where work lands. Branch from `dev`, and open your pull
request against `dev`. Both branches take merge commits only.

---

*Part of the [LyEve](https://lyeve.com) project. MIT licensed, see [LICENSE](./LICENSE).*
