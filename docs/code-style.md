# TypeScript and Next.js

Use Server Components by default. Use a Client Component for browser interaction such as `useActionState` or the error boundary retry. Keep client entry points small. Mark configuration, token verification, transport and session modules with `server-only`. Pass minimal serializable display props and protect Server Actions as public POST entry points.

Public content can be prerendered. Cookie reads make private pages request-time. Use `cache: 'no-store'` for private Gateway reads and `private, no-store` on HTTP responses that may carry sessions or private data. React `cache` deduplicates session and policy reads within one render request. Keep private data out of persistent, cross-request Next.js caches. The workspace shell uses normal document navigation for private pages so each navigation reaches the server.

- Enable strict TypeScript. Validate external bodies, session claims and environment input from `unknown` before using them. Infer types from verified schemas and share a definition across callers. Keep DTOs separate from domain or display types when their contracts differ.
- Use literal unions for closed sets such as roles, explicit request and response types at boundaries, and typed failures for expected errors. Avoid `any`, non-null assertions and unchecked casts. Explain a necessary assertion at the usage site.
- Use English for file and directory names, route segments, identifiers, HTML IDs, CSS classes, technical selectors, comments, and technical documentation. Use Vietnamese with proper diacritics for user-facing text, including accessible names and feedback. Preserve existing Gateway and backend API names and paths. Use kebab-case for files, directories and page route segments, and use the required App Router names for special files. Use PascalCase for components and types, camelCase for functions and values, and `use` for hooks. Place external imports first, aliases second and sibling imports last. Use type-only imports for type-only dependencies.
- Prefer straightforward control flow and named business decisions. Extract code when it has a clear responsibility or shares a real invariant. Comment on contract details, security decisions and other behavior the code alone cannot explain.
- ESLint owns Next.js, React, TypeScript and correctness rules. Prettier owns formatting. Use the single root Prettier configuration for application files, tests and code examples in Markdown. Review logical spacing and comment boundaries in the changed source.

## Formatting and logical spacing

- Use exactly one blank line between independent logical steps, including inside `try` blocks. Separate validation from execution, and separate data preparation from the final `return` or redirect. Separate consecutive multiline variable declarations with one blank line. Keep short declarations together when they serve the same step. Avoid blank lines just inside braces.
- Separate every consecutive top-level `export` declaration with one blank line, including types and constants.
- Aim for about 80 characters per line. Wrap declarations, calls, signatures and JSX props at natural boundaries. Keep short expressions on one line. Let URLs, import paths and Vietnamese strings run longer when wrapping would split them. Extract a named local type when a long inline type makes a signature hard to scan.
- Wrap long named imports inside the braces, with one specifier per line and a trailing comma. Keep the closing brace, `from` clause and semicolon on one line. Insert exactly one blank line between consecutive multiline imports, including within the same import group. Keep short imports in the same group together.
- Always use braces for `if` and `else` bodies. Put the body on its own line, including a single `return` or `throw`. Use exactly one blank line between independent `if` blocks and after a guard before the next logical step. Keep `if / else if / else` chains together. Preserve condition order and early returns during formatting.
- End TypeScript and JavaScript statements with semicolons, including imports, directives, declarations, calls and returns. End multiline statements after the complete expression.
- Align closing delimiters on their own line for multiline constructs where applicable. Keep punctuation such as `);` and `});` together. Extract long JSX expressions into named values when this preserves evaluation and rendering. Keep formatter-ignore directives for cases that require a genuine exception.
- Use one blank line between siblings that represent distinct [UI blocks](ui.md), such as a heading, message and separate action. Keep inline markup together within a sentence and preserve rendered Vietnamese text spacing.
- In long files, use short English section comments when boundaries are hard to scan. Explain non-obvious behavior, such as why a quote must be reviewed again or why a retry keeps its original request ID. Avoid repeating JSX headings, function names or obvious operations. Use comments to clarify a long component where it already lives.

Before

```ts
export type QueueState = 'waiting' | 'serving';
export const defaultQueueState: QueueState = 'waiting';

function readQueueState(value?: QueueState) {
  if (!value) return defaultQueueState;
  return value;
}
```

After

```ts
export type QueueState = 'waiting' | 'serving';

export const defaultQueueState: QueueState = 'waiting';

function readQueueState(value?: QueueState) {
  if (!value) {
    return defaultQueueState;
  }

  return value;
}
```

```tsx
import {
  assignedRooms,
  eligibleDoctors,
  readRoomQueue,
  recordRoomArrival,
} from '@/features/outpatient/room-actions';

import {
  workspacePath,
  workspaces,
  type WorkspaceId,
} from '@/features/workspaces/policy';

function OpenWorkspace({ id }: { id: WorkspaceId }) {
  const title = workspaces[id].title;
  const href = workspacePath(id);

  return (
    <a href={href} aria-label={title}>
      Mở không gian làm việc
    </a>
  );
}
```
