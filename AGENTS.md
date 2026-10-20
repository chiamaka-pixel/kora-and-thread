# Agent Instructions

## Operating Principles

1. **Do ONLY the task I ask for.** Do not start other features, even if you think they are next. Do not commit or run migrate unless I explicitly ask.

2. **Follow section 7 (design decisions).** If a task seems to need a different design, stop and ask me first.

3. **Work autonomously.** Do the whole task, including edits, migrations on unapplied apps, tests and commits. I will review the final report.

4. **Write automated tests (Django APITestCase)** for what you build and run them with `python manage.py test`. Don't mark anything done until tests pass.

5. **Commit in small logical commits with clear messages.** NEVER push.

6. **Stop and ask me ONLY if:** a design decision in section 7 conflicts with the task, something destructive is needed, or you are blocked.