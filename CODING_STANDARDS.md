# Coding standards

Read at review, alongside the rules in `CLAUDE.md`. Each rule here is a judgement call no check can make; anything a
linter, type or test could enforce belongs there instead.

## Tests

- **Library-wide tests hold for every entry.** A test over `LIBRARY` (or every match type, locale or explainer)
  checks a property of each entry and never pins how many entries there are. Adding a match on an existing match
  type must leave every existing test green: that is what "a new match needs no code change" means for the tests.
