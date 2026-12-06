## Boost form fields are named by their labels

- Surfaces: web
- Change: The boost amount, app amount, name, and message fields now have ids, so each label points at its control. A screen reader names the amount fields by "Send to creator" and "Send to app" instead of an unnamed spinbutton, and the name and message fields by their labels instead of the placeholders.
- Who notices: people sending a boost on web, and anyone using a screen reader in that form
- Operator steps: none

## Search stays unfocused after Back

- Surfaces: web
- Change: Opening Search from the sidebar still focuses the field. Browser Back returns to Search with the field left unfocused, including when the browser reports that navigation as a new visit. A later click on Search focuses the field again.
- Who notices: people who search, leave the page, and use the browser Back button
- Operator steps: none
