## Plain text keeps punctuation next to the word

- Surfaces: helpers, web
- Change: When a closing inline tag sits directly against punctuation, plain text does not keep a space where that tag was. A space written in the text stays. A sentence that ends in bold reads `more.` in SEO text and other plain-text uses.
- Who notices: people reading search snippets and other plain-text descriptions
- Operator steps: none

## Second factor login can store its challenge

- Surfaces: api, management-api
- Change: The second-factor Valkey client connects before the first read or write. A password
  login that must set up or ask for a second factor no longer fails because that client was
  created and never opened.
- Who notices: accounts and admins whose second factor is required or already confirmed
- Operator steps: none

## Queue history limit notice can be dismissed

- Surfaces: api
- Change: Acknowledging the current queue history cap returns success. The row was updated, and
  the response now reads that update instead of treating it as a cap mismatch.
- Who notices: listeners dismissing the queue history limit notice
- Operator steps: none
