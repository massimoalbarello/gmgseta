# The application UI decisions

This guide records durable product language and cross-feature interaction decisions that require
judgment. It is not an inventory of implemented screens or components. Shared components remain the
executable source of truth for their behavior. Read it alongside the
[frontend engineering guide](./AGENTS.md).

## Visual system

The application is one product. Consistency across routes and states takes precedence over local
novelty.

- Prefer native interactive elements and the existing typographic and color tokens.
- Prefer clear hierarchy and deliberate space over nested cards, borders, dividers, repeated
  headings, and incidental metadata.

Preserve semantic HTML, keyboard behavior, visible focus, contrast and reduced motion.
