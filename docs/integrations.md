# Signup provider integrations

The template ships with `action: 'demo'` — no request is sent, and a submit
lands on the thanks page so you can try the flow before picking a provider.
Replace it with one of the endpoints below (or a `mailto:` address) before
launch.

`src/config/site.ts` exports a single `SITE.signup` block — `action`,
`method`, `emailField`, and an optional `hidden` map of extra fields the
provider expects. `SignupForm.astro` renders `hidden` as real `<input
type="hidden">` elements, so they're present in the HTML for the no-JS
submit path too, not just the JS one.

Every provider below moves fast enough with their own dashboard UI that a
form ID or field name copied here could go stale. Treat the shape (`action`
pattern, method, field names) as the contract; get the actual IDs from your
own account's embed or integration settings rather than trusting an ID
pasted into documentation.

CORS behavior varies between providers — some accept a cross-origin `fetch`
from your domain, some don't. When a provider blocks it, the browser blocks
only the *response*; the request already reached the provider, so the
visitor is subscribed either way. `SignupForm` can't tell a blocked response
apart from a real network failure, so on either one it falls back to
`form.submit()` — a real browser navigation, not a `fetch`, so it isn't
subject to CORS at all. That fallback lands the visitor on the **provider's**
confirmation page, not your `/thanks` page, since the browser is now
following the form's own `action` URL directly. Mailchimp (below) is the
provider this shows up with most: it sends no CORS headers at all, so every
JS-enabled submission through it takes this fallback path.

## ConvertKit (Kit)

```ts
signup: {
  action: 'https://app.kit.com/forms/YOUR_FORM_ID/subscriptions',
  method: 'POST',
  emailField: 'email_address',
  hidden: {},
}
```

Get `YOUR_FORM_ID` from the form's embed code in your Kit dashboard —
Grow → Landing Pages & Forms → your form → Embed. Confirm the field name
there too; `email_address` is what their generated HTML snippet uses at
time of writing.

## Buttondown

```ts
signup: {
  action: 'https://buttondown.email/api/emails/embed-subscribe/YOUR_USERNAME',
  method: 'POST',
  emailField: 'email',
  hidden: {},
}
```

`YOUR_USERNAME` is your Buttondown subdomain, not an ID. Buttondown
documents this exact no-JS embed path; check their "Embedding a subscribe
form" guide if the endpoint has moved since.

## Mailchimp

```ts
signup: {
  action: 'https://YOUR_DC.list-manage.com/subscribe/post?u=YOUR_U&id=YOUR_ID',
  method: 'POST',
  emailField: 'EMAIL',
  hidden: { 'b_YOUR_U_YOUR_ID': '' },
}
```

`YOUR_DC` (data center, e.g. `us21`), `YOUR_U`, and `YOUR_ID` all come from
your list's embedded-form code (Audience → Signup forms → Embedded forms).
The `b_...` hidden field is Mailchimp's honeypot — copy its exact name from
your generated snippet and leave the value empty; it's how they catch bots
that fill in every field.

## Formspree

```ts
signup: {
  action: 'https://formspree.io/f/YOUR_FORM_ID',
  method: 'POST',
  emailField: 'email',
  hidden: {},
}
```

Formspree is a generic form backend rather than a mailing list, so
`YOUR_FORM_ID` comes straight from the form you create in their dashboard
and `email` is conventional, not fixed — rename it if you'd rather.
Formspree emails you each submission; wire it to your list provider
separately if you want actual list growth, not just notifications.

## Beehiiv

Beehiiv's embed options lean on an iframe or a JS snippet more than a plain
POST-able form action, and I don't have confident, current field names for
a no-JS-compatible endpoint. Check Beehiiv's own "Custom embed" or API docs
in your publication's settings before wiring this one up — don't take a
guessed `action` URL from anywhere, including here.

## Plain `mailto:` fallback

```ts
signup: {
  action: 'mailto:you@yourdomain.com',
  method: 'GET',
  emailField: 'email',
  hidden: { subject: 'Early access' },
}
```

`method: 'GET'` is required — browsers only know how to turn a `mailto:`
form into a link by appending fields as a query string, and that's a GET
behavior, not a POST one.

`SignupForm`'s script detects a `mailto:` action and skips attaching its
`fetch`-based handler entirely — `fetch` can't send that scheme, so the
form is left to submit natively either way, JS on or off. What "submits"
means here is different from every other provider above, though: this
opens the visitor's own email client with a new message addressed to you,
it does not add them to a list anywhere. There's no confirmation that they
actually sent it, no thanks-page redirect, and no record on your side
unless they hit send and you go check your inbox. Treat this as a
placeholder to launch with, not a real capture path — swap in one of the
providers above once you have signups worth tracking.

## The honeypot field

`SignupForm.astro` renders an off-screen text input — out of the tab order
(`tabindex="-1"`), `aria-hidden`, `autocomplete="off"` — on the theory that
a bot filling in every input will fill that one too, while a human never
reaches it to fill in by accident. Its name comes from `SITE.signup
.honeypotField` in `src/config/site.ts`, shipped as `_gotcha`. It's rendered
unconditionally, in demo mode too, so a fresh extract never ships with no
honeypot at all.

A honeypot only does something if your provider recognizes its name as one.
Get the name wrong and the field isn't suppressed — it's forwarded like any
other input, arriving in your notifications as a field that's always
blank, because a human never reaches it to fill in. That's a real defect,
not a cosmetic one: it's exactly what happened on Despacho, this template's
sibling, before this setting existed — a shipped default name matched no
provider's convention, and every notification carried an empty row.

`_gotcha` is the shipped default because it's the one name shared by more
than one provider documented above:

- **Formspree** — `_gotcha` (their own convention; documented).
- **Buttondown** and **ConvertKit** — I found no documented honeypot
  convention for either at the time of writing; a mismatched name here
  does nothing for their spam filtering either way, same as leaving it
  unwired against any provider.
- **Mailchimp** — does not use `_gotcha`. Its honeypot field name (`b_...`)
  is generated per embedded form, not fixed — copy it from your own
  embed's generated HTML if you want a working honeypot against Mailchimp;
  `honeypotField` set to anything else, including `_gotcha`, is forwarded
  into your audience data as an empty field on every real signup.
- **Beehiiv** — not documented here at all (see the Beehiiv section
  above); don't assume `_gotcha` works against it.
- **Plain `mailto:`** — a honeypot has no provider to filter it; the field
  still renders, and its value (normally blank) becomes one more line in
  the email the visitor's client composes.

One more thing specific to this template: `SignupForm`'s `<script>` block
checks the honeypot itself before it ever builds a request. If the field
carries a value, the script skips `fetch` entirely and sends the visitor
straight to the thanks page, the same way a real success does — see
`isHoneypotFilled` in `src/lib/signup.ts` and the submit handler in
`SignupForm.astro`. No request reaches your provider at all in that case,
so this doesn't depend on `honeypotField` matching a convention your
provider recognizes; it works the same against every provider above,
including one like Web3Forms whose honeypot is a checkbox named `botcheck`
rather than a text field a generic name like `_gotcha` would ever match.
Showing an error here instead would teach a bot it had been caught and
give it a reason to try a different field or a different value next time;
landing on the thanks page like a success gives it nothing to learn from.

That check only runs where the script runs. The native submit (JavaScript
off) and the script's own `form.submit()` fallback (when `fetch` throws or
a provider blocks the response) both bypass it and post the honeypot to
your provider like any other field — at that point it's back to depending
on `honeypotField` matching your provider's convention, same as before.
In practice this split rarely matters: a scraper that never runs this
page's JavaScript was already limited to that provider-dependent filtering
before this fix, and still is; what changed is a bot capable of running
the page's own JavaScript, which used to slip through with its honeypot
value never even read, and now gets stopped before any request is sent,
regardless of provider.

If your provider isn't one of the ones named above, or you're not sure
which convention it follows, check their spam-filtering docs before
relying on this — an unrecognized name is exactly the situation that
produced the empty row in the first place.
