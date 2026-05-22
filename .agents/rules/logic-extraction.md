---
trigger: always_on
---

# Logic Extraction (Custom Hooks)

## The Rule
React Components must not contain business logic, complex data fetching implementations, or intricate `useEffect` chains. These must be extracted into **Custom Hooks**. A Component's sole responsibility is **rendering UI** based on props and hook outputs. There must be no god files, separation and atomization is preferred.

## The Rational
*   **Testability**: Hooks can be tested in isolation (using `renderHook`) without needing a DOM environment or mocking child components.
*   **Reusability**: Logic like "Search Patients" or "Upload Document" often needs to be shared between different UI views (e.g., a Sidebar widget vs. a Main Page view).
*   **Readability**: Components become clean, declarative templates. The "How" is separated from the "What".
*   **Stale Closures**: Encapsulatiing logic in hooks helps manage dependency arrays and closure traps more effectively than scattered generic code in a large component.