---
trigger: always_on
---

# Behavior-Driven Testing Rules

## The Rules
All test code written in this repository must adhere strictly to these principles:

1. **Behavior Over Implementation**: Prioritize testing user-facing application behavior and integration flow over internal code execution details.
2. **Minimize Mocks**: Avoid tight coupling to internal state, React component structures, or complex module mock chains (`vi.mock`). Mocks should be restricted to external boundary systems (network, remote APIs, large binary-level engines like PDF.js).
3. **Database Integration**: Favor using real integration databases (e.g. `fake-indexeddb`) over mock database adapters.
4. **Isolate Pure Algorithms**: Restrict isolated unit tests to pure functions, complex mathematical/coordinate resolver algorithms (e.g. viewport scaling), and state machines.
5. **No 100% Coverage Obsession**: Optimize for a high-confidence zone (typically ~80% coverage). Eliminate low-value tests that assert obvious language features, configuration parameters, or basic getter/setter states.
6. **Maintain Iteration Velocity**: Ensure tests run quickly in local environments to preserve rapid developer loop cycles.
7. **No Flaky Tests**: Treat flaky, timing-sensitive, or intermittently failing tests as technical debt. Fix or remove them immediately.
