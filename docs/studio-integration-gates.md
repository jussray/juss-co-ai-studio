# Studio integration gates

This is a source-level integration checklist, not proof of provider readiness.

- Editorial: public allowlisted source only; regenerate on request. Drafts omit raw commit messages and upstream URLs. No scheduled publishing or Posting Council transport is wired.
- Newsletter: preserve the existing closed signup until the correct Beehiiv publication, consent flow, unsubscribe and privacy notice are confirmed. No mailing list or address collection is enabled here.
- Intake: local diagnostic remains a draft. Persisted intake requires a Lovable-managed schema, protected server submission, anti-abuse controls, retention and consent, and a verified founder-facing queue. Do not store private client information in public GitHub.
- JussPay: the upstream README describes GET /catalog, authenticated POST /checkout, POST /portal and GET /entitlements. The Studio must not offer checkout based on source alone. Verify owned endpoint, product-specific approved terms, server-owned offer mapping, visitor-scoped auth and entitlement enforcement. No browser-held secret or founder token. Never use the separate JBH order lane for Studio subscription products.
- Peer runtimes: each product stays independent. Require documented, approved public capability endpoints, bounded access, rate limits, cost controls, and independent runtime receipts before replacing local examples.
- AI guide: the server-side `STUDIO_AI_GUIDE_ENABLED` interlock defaults off. Enable only after owner approval, provider-enforced spending limits and abuse controls are independently verified. This switch is not itself a rate limiter, budget, or proof of provider configuration. Existing local demonstrations and editorial drafts need no model calls. Do not deploy the default-off change as a silent availability change; review the public guide rollout first.
- Verification: run the repository suite, production build, accessibility/browser flows and exact-head CI before claiming verified release.

No provider action or payment activation is authorized by this document.

## Editorial cross-repository regression

The existing synthetic editorial lifecycle workflow runs on every main push and pull request targeting main, retains the historical proof branch and manual dispatch, checks out the exact Studio event head, and verifies the pinned FCR source revision before executing its synthetic draft tests. This is a pinned compatibility witness only; it does not establish compatibility with a newer FCR main, actual newsletter delivery, provider activation, or release authority. Studio's separate CI receipt remains scoped to its own repository checks. The cross-repository workflow must be independently observed before claiming integrated compatibility.

### FCR witness refresh (candidate)

Previous reference: `042af1d03f98fa02701680833305d787d5623827`. New reference: `f8f9738456aa099c9f0517168270d9dbcb83ec7e`. The existing files in `tools/publishing-audience-reference/` were compared by Git blob identity and remain unchanged; the newer reference adds `decision-proof.sql`. The synthetic lifecycle exercises the existing JavaScript reference, not application of that SQL to a database. The prior witness remains historical evidence, and the new pair requires a fresh successful cross-repository workflow before any compatibility claim. Neither witness grants runtime, delivery, merge or deployment authority.
