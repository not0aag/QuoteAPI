# Dataset attribution

The seed catalog contains more than 500 quotations drawn from public-domain literature, philosophy, science, and historical speeches, plus a small set of widely circulated lines labeled `Attributed` when a precise primary source is uncertain.

## Scope

- Authors are historical figures whose works are in the public domain in the United States, or ancient/medieval writers.
- Each quote stores an author, optional source work, optional year, language, category, and tags.
- A few entries preserve original-language wording (Latin, Greek, French, German, Italian, Spanish) so the `language` filter is meaningful.

## What this is not

This is a demonstration catalog, not a scholarly critical edition. Wording can vary across translations. Lines marked `Attributed` should be treated as traditional ascriptions.

## Regeneration

```bash
npm run db:seed
```

Pass `--reset` to `tsx prisma/seed.ts --reset` when you need to rebuild quotes from the TypeScript catalog in `prisma/quotes-*.ts`.
