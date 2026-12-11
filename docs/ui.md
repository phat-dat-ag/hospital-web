# UI and accessibility

- Use Vietnamese with diacritics for headings, navigation, buttons, form messages, loading and empty states, and accessible names. Use English HTML IDs, kebab-case CSS classes and English technical selectors. Check Vietnamese accessible names in tests when the copy itself is under test.
- Use one page heading, meaningful link labels and a single shared Account page. Filter the workspace switcher and section links with the verified policy. Drive `aria-current` from a page or workspace identifier such as `currentPage === 'account'`. Keep translated labels as presentation values.
- Use Tailwind utilities for layout, spacing, responsive rules and component states. Keep complete class names in source so Tailwind can discover them. Use literal maps such as `buttonStyles` for variants and theme utilities such as `bg-surface`, `text-accent` and `rounded-panel` for hospital tokens.
- Reuse `WorkspaceShell` and `PublicFormPage` for page structure. Use `src/components/ui-styles.ts` for shared styling patterns such as panels, notices and buttons. Keep styles specific to a feature alongside the JSX that uses them.
- Define shared color, radius and typography tokens in the `@theme` block in `src/app/globals.css`. The stylesheet imports Tailwind's theme and utilities, and retains the hospital's base styles, focus outline and skip-link behavior. Preflight is omitted to preserve existing browser defaults. Keep layout widths and stacking behavior consistent across screens, and use text alongside color for state.
- Give each form control an associated label. Associate help and error messages with the input, preserve visible focus and use an alert region for server errors. Use a pending state and disable duplicate submissions. Never retain passwords in component state.
- Use native links for navigation and buttons for actions. Keep tab order aligned with reading order. Use the skip link, visible focus, `aria-current` on selected pages and named navigation regions. Test keyboard use and narrow screens.
- For future tables, use semantic headers with scope, a caption or accessible name, and responsive overflow in the table region. Keep actions labeled and show a descriptive empty state outside the body rather than placeholder rows.
- Show loading when a response is pending, an empty state after a successful empty response, a recoverable error for service failure, and a separate denied state for missing permissions. Phase placeholders describe the intended scope and display availability in text. They have no fabricated metrics, records or actionable controls.
- Separate distinct JSX siblings with one blank line, such as a heading, a message and a separate action. Keep inline markup within a sentence together so the words render with their intended spacing. Prepare long conditional content as a named value, then render it in a short JSX expression.

```tsx
<main id="main-content" tabIndex={-1}>
  <h1>Tài khoản</h1>

  <p>Bạn có thể xem thông tin phiên đăng nhập.</p>

  <a href="/work">Vào hệ thống</a>
</main>
```
