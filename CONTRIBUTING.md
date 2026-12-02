# Contributing

Thanks for helping improve CollabWrite. Keep changes focused and preserve the separate frontend, collaboration service, and persistence boundaries.

## Development

1. Install Node.js 20+ and run `npm ci`.
2. Copy `.env.example` to `.env.local` and adjust local ports only when needed.
3. Start the app and collaboration service with `npm run dev`.
4. Run `npm run test`, `npm run lint`, `npm run typecheck`, and `npm run build` before opening a pull request.

## Pull requests

- Explain the user problem and the behavior change.
- Include a screenshot for visible UI changes.
- Add tests for validation and persistence edge cases.
- Never commit credentials, user documents, or generated build output.
- Document database schema and migration impacts when changing persistence.

## Reporting issues

Include the browser and Node versions, reproduction steps, and relevant sanitized logs. Do not attach private document contents or connection strings.
