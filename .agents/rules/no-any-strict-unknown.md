---
trigger: always_on
---

# The Ban on `any` & The `unknown` Mandate

## The Rule
The use of the `any` type is **strictly prohibited** in all application code, including tests, utility functions, and API integrations. The `unknown` type must be used for values of uncertain shape (e.g., API responses, loosely typed libraries), necessitating explicit type narrowing before usage.

## The Rational
`any` is a viral agent of instability.
1.  **Disables Type Checking**: Using `any` effectively turns off the TypeScript compiler for that variable and any variable derived from it.
2.  **Propagates Runtime Errors**: It allows access to non-existent properties, leading to "Cannot read property of undefined" crashes in production.
3.  **Hides Technical Debt**: It often signals "I don't know what this data is yet," which is acceptable during prototyping but unacceptable in production code.

## Exceptions
*   **Legacy Libraries**: If a third-party library has broken types, valid `any` usage is permitted *only* within a strictly typed wrapper function (Adapter Pattern).