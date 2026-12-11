# TypeScript and Next.js

Use Server Components by default. Use a Client Component for browser interaction such as `useActionState` or the error boundary retry. Keep client entry points small. Mark configuration, token verification, transport and session modules with `server-only`. Pass minimal serializable display props and protect Server Actions as public POST entry points.

Public content can be prerendered. Cookie reads make private pages request-time. Use `cache: 'no-store'` for private Gateway reads and `private, no-store` on HTTP responses that may carry sessions or private data. React `cache` deduplicates session and policy reads within one render request. Keep private data out of persistent, cross-request Next.js caches. The workspace shell uses normal document navigation for private pages so each navigation reaches the server.

- Enable strict TypeScript. Validate external bodies, session claims and environment input from `unknown` before using them. Infer types from verified schemas and share a definition across callers. Keep DTOs separate from domain or display types when their contracts differ.
- Use literal unions for closed sets such as roles, explicit request and response types at boundaries, and typed failures for expected errors. Avoid `any`, non-null assertions and unchecked casts. Explain a necessary assertion at the usage site.
- Use English for file and directory names, route segments, identifiers, comments, technical documentation and technical test selectors. Use kebab-case for files, directories and page route segments, and use the required App Router names for special files. Use PascalCase for components and types, camelCase for functions and values, and `use` for hooks. Place external imports first, aliases second and sibling imports last. Use type-only imports for type-only dependencies.
- Prefer straightforward control flow and named business decisions. Extract code when it has a clear responsibility or shares a real invariant. Comment on contract details, security decisions and other behavior the code alone cannot explain.
- ESLint owns Next.js, React, TypeScript and correctness rules. Prettier owns formatting. Use the single root Prettier configuration for application files, tests and code examples in Markdown.

## Formatting and logical spacing

- Use one blank line between distinct steps, including inside a `try` block. Separate validation from execution and data preparation from the following return or redirect. Keep related declarations together. Avoid repeated blank lines and blank lines just inside braces.
- Aim for about 80 characters per line. Wrap declarations, calls, signatures and JSX props at natural boundaries. Keep short expressions on one line. Let URLs, import paths and Vietnamese strings run longer when wrapping would split them. Name a props or options type if an inline type makes the signature hard to scan.
- Wrap long named imports with one specifier per line and a trailing comma. Keep the closing brace, `from` clause and semicolon on one line.
- End TypeScript and JavaScript statements with semicolons, including imports, directives, declarations, calls and returns. End multiline statements after the complete expression.
- Align a multiline expression's closing delimiter with its opening construct. Keep conventional punctuation together, such as `);` and `});`. When Prettier attaches a JSX brace to a long conditional, extract the expression into a named value before rendering it. Keep formatter-ignore directives for cases that require a genuine exception.

```tsx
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
