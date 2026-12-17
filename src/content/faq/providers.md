---
key: providers
question: Which email providers does the signup form support?
order: 2
---

Any provider that accepts a plain HTML form POST — Mailchimp, ConvertKit,
Buttondown, and most others work this way. Point `site.signup.action` at your
provider's endpoint and set the hidden fields it expects; see
`docs/integrations.md` for exact values per provider.
