## Recommendations section type and spacing

- Surfaces: mobile
- Change: On Recommendations, section labels such as Listeners Like You are 18pt semibold.
  Empty-section explanations are 17pt. A label and its explanation sit further apart, and
  sections sit further apart. The signed-out screen no longer shows the create-account sentence
  under Login.
- Who notices: anyone on Recommendations, especially while signed out
- Operator steps: none

## Sign up account switch is larger

- Surfaces: mobile
- Change: On Sign Up, "Already Have an Account?" sits further below Create Account. That line
  and the Login link are 16pt, one step above the previous 14pt type. Login stays semibold.
- Who notices: anyone on the Sign Up sheet
- Operator steps: none

## No line above Downloaded Only

- Surfaces: mobile
- Change: Home Podcasts no longer draws a hairline above the Downloaded Only heading. The
  heading and the shows under it stay, in list and grid. That heading exists only on this Home
  footer.
- Who notices: anyone with a completed download for a show they do not follow
- Operator steps: none

## Title-bar Share uses the player glyph

- Surfaces: mobile
- Change: Share in the title bar of a podcast, episode, album, artist, track, and public
  profile uses the same three-node glyph as the full player. Press still opens the OS share
  sheet. Labeled Share buttons, More-menu Share rows, Error Log Export, Debug Trace Share, and
  the image viewer's Download Image are unchanged.
- Who notices: anyone using Share from those title bars
- Operator steps: none

## About omits the feature comparison

- Surfaces: web, mobile, api
- Change: About on web and mobile no longer shows the Free versus Premium feature table or
  the trial-limitations block that was inserted with it. Membership on web and Premium on
  mobile still show that table. The About copy no longer includes the comparison directive.
- Who notices: anyone opening About
- Operator steps: none

## About lists social links, and Contact gives the email

- Surfaces: mobile
- Change: About on mobile lists GitHub, then Discord, Mastodon, X, and Matrix, under Find Us.
  Each row opens that site. An unset or invalid address uses the built-in Podverse link. More
  has a Contact screen with one sentence and a mailto link to the contact email. The website
  footer already has those social links, and the website already has a Contact page.
- Who notices: anyone opening About or Contact on mobile
- Operator steps: `make local_env_setup` copies the social URLs from socials.env into the
  mobile env. Until that runs, About uses the built-in Podverse links.

## Contact describes Discord and Matrix

- Surfaces: web, mobile
- Change: Contact on web and mobile shows Discord and Matrix as a labeled link with a short
  description. Discord is for questions and conversation with other listeners. Matrix is an
  open room for the same conversation. The email section stays.
- Who notices: anyone opening Contact
- Operator steps: none
