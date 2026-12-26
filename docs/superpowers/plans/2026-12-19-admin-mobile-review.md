# Mobile admin review overview Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Remove the two clipped mobile navigation rails and put real review work before import tools on /admin.

**Architecture:** Reuse the existing authorized links and grouped tab data in native mobile disclosure menus. Render a compact pending queue for mobile from the existing counts, keep desktop sections and shared navigation unchanged, and leave all admin authorization on the server.

**Tech Stack:** Next.js App Router, server components, React, CSS media queries, Node tests.

- [ ] Write and run red tests for queue links, empty state input, and explicit admin-only navigation opt-in.
- [ ] Add a pure queue builder, compact disclosure menus and scoped responsive styles.
- [ ] Run the new and existing navigation tests and Next production build. Check mobile disclosure and queue layout using mock counts if a full admin session is unavailable.
- [ ] Publish only to a feature preview, not production.
