# UI and accessibility

- Use Vietnamese with diacritics for headings, navigation, buttons, form messages, loading and empty states, and accessible names. Use English HTML IDs, kebab-case CSS classes and English technical selectors. Check Vietnamese accessible names in tests when the copy itself is under test.
- Use one page heading, meaningful link labels and a single shared Account page. Filter the workspace switcher and section links with the verified policy. Drive `aria-current` from a page or workspace identifier such as `currentPage === 'account'`. Keep translated labels as presentation values.
- Use CSS custom properties in `src/app/globals.css` for surfaces, ink, borders, accent, error, radius and typography. Follow the light surface and blue accent used by the shell. Respect the inline content width and stacked small-screen layout. Use text alongside color for state.
- Use the implemented shell, `panel`, `notice`, `stack` and `status` patterns for pages and forms. Give each form control an associated label. Associate help and error messages with the input, preserve visible focus and use an alert region for server errors. Use a pending state and disable duplicate submissions. Never retain passwords in component state.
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
