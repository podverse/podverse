## Shared divider, spinner, and button variants

- Surfaces: web, management-web
- Change: The spinner glyph and the divider rule now come from
  `@podverse/org-react-web`. The divider keeps `className` and `withSpacing`. Spinner sizes
  `small`, `medium`, and `large` map to `sm`, `md`, and `lg`. `inline` stays. A decorative
  spinner, or one with an empty label, stays hidden from assistive tech. Primary, secondary,
  danger, and link buttons render the shared button, and `isLoading` is that button's loading
  state. The default variant stays primary. A button with `href` still renders a link. Warning,
  success, outline, linkInline, mini, and the other variants stay in `@podverse/ui` and look the
  same.
- Who notices: people using web and management-web
- Operator steps: none
