# Juss & Co SEO, GEO and AEO optimization

## Goal and scope
Improve how people and answer engines understand the founder-built Juss & Co ecosystem through clear titles, factual descriptions, consistent structured data and visible question-and-answer content. Preserve the existing design, article URLs, original /gossipgirl voice, private-runtime boundaries and founder publication approval.

This is a source-reviewed proposal, not a scanner verdict or evidence of Google indexing. Automated SEO review runs in Build mode; no scan, app changes or publication has been performed for this request.

## 1. SEO: clearer page titles and descriptions
The shared `pageHead` helper already sets route titles, descriptions, Open Graph tags and leaf canonicals. Extend it rather than introducing another system. Replace vague metadata while retaining expressive visible headings.

Proposed titles below include the existing brand suffix:

| Page | Proposed title | Proposed description |
| --- | --- | --- |
| / | AI Projects & Field Notes \| Juss & Co | Explore Jussray’s founder-built AI ecosystem, plain-English Field Notes, prompt previews, and custom AI build inquiries. |
| /projects | Founder-Built AI Projects \| Juss & Co | Explore Founder Control Room, Chief AI Machine, PromptOS, SolContinuity and the wider Juss & Co portfolio. Public source activity is not launch proof. |
| /about | About Jussray & the AI Ecosystem \| Juss & Co | Learn about Jussray’s founder-built AI ecosystem, what this site shows, and how founders and partners can explore working with Juss & Co. |
| /journal | AI Field Notes & Build Journal \| Juss & Co | Read original /gossipgirl-style Field Notes about AI ideas, clearer prompts and public build evidence, without exposing proprietary mechanics. |
| /try | PromptOS & Chief AI Prompt Previews \| Juss & Co | Try local instruction-design and decision-review examples. Optional answers use a separate, approval-gated AI guide—not the original runtimes. |
| /build-with-us | Custom AI Build & Partnership Inquiry \| Juss & Co | Share a custom AI build idea or partnership brief with Juss & Co. An inquiry starts a review; it is not a booking, quote or delivery promise. |
| /newsletter | AI Newsletter & Field Notes \| Juss & Co | Visit the Juss & Co Beehiiv publication for AI ideas and Field Notes. This site does not collect newsletter email addresses. |
| /lab | AI Guide & Prompt Lab \| Juss & Co | Explore AI ideas and prompt examples with a separate site guide. Original product execution and availability are not verified here. |

Project leaves: use `[Project name]: [plain-language purpose] | Juss & Co`, with compact purpose descriptions taken from the public catalog. Examples: `PromptOS: Prompt & Instruction Design | Juss & Co` and `JussPay: Payment Infrastructure Project | Juss & Co`. Do not claim deployment, checkout readiness or payment processing.

Journal leaves: preserve visible titles and URLs; add topic-first search titles for the three existing articles, such as `From AI Idea to a Useful First Step`, `Clearer AI Prompts, Less Guesswork`, and `Building in Public: Evidence Over Claims`, each with the brand suffix. Keep the /gossipgirl editorial title in article structured data and on the page; both describe the same article.

These are clarity-led improvements based on existing material, not volume-backed keyword recommendations. No new SEO topics or ranking promises are included.

## 2. GEO: consistent entities and evidence
- Add a brief, visible founder attribution where useful: “Jussray built the Juss & Co ecosystem.” Keep article editorial attribution separate from founder ownership.
- Use consistent names for Juss & Co, Jussray, Founder Control Room, Chief AI Machine, PromptOS, SolContinuity and JussPay across public copy and structured data.
- Add concise project summaries explaining what each project is, its intended purpose, its public source and what this site does not verify.
- Retain observed timestamps for GitHub facts; do not turn observation times into publication or product-release dates.
- Update `public/llms.txt`: it currently omits /try and /build-with-us and describes newsletter subscriptions as unavailable until Beehiiv is connected, whereas the visible site links to its Beehiiv publication. Align it with the actual visible distinction: external publication link, no local newsletter collection.
- Link answers to the relevant project, journal, try-it or inquiry page so readers can inspect supporting material.

These changes make the site easier to interpret and cite; they cannot guarantee inclusion in AI answers.

## 3. Structured data: accurate page types
The homepage currently has Organization data; journal leaves have Article data; /about has FAQPage data. Project leaves currently use generic website metadata without project-specific structured data.

- Establish stable Organization and WebSite identifiers; link leaf data to them without emitting conflicting copies.
- Enhance Article data with self-referencing URL, `mainEntityOfPage`, publisher identifier and existing editorial attribution. Add dates only when a real publication or modification record supports them.
- Add BreadcrumbList to project and journal leaves, backed by visible breadcrumb navigation.
- Add CollectionPage with ItemList to project and journal indexes, listing only the entries those pages show.
- Describe project leaves as WebPage with a CreativeWork main entity and Jussray as creator, using only public catalog facts. Do not add Product offers, SoftwareApplication ratings, medical claims or payment readiness claims without evidence.
- Preserve the existing valid /about FAQPage, updating its answers to match visible copy. Do not add new FAQPage markup merely as an SEO enhancement or promise FAQ rich results.

## 4. AEO: visible, answer-first sections
Improve the existing /about FAQ and add short, static question-and-answer sections to /try, /build-with-us and project leaves. Use two to four relevant questions per page, direct answers first, then a useful link.

Proposed answers:

- **Who built these projects?** “Jussray built the Juss & Co ecosystem. This site presents public project information and editorial introductions.”
- **Can I run PromptOS or Chief AI here?** “No. The local previews are generic instruction-design and decision-review examples. Optional AI answers use the separate site guide when approved.”
- **Does public GitHub activity mean a product is live?** “No. Source activity shows development work, not verified launch, deployment or availability.”
- **How do I request a custom AI build?** “Use the build inquiry form to share your idea, who it helps and the next step you need. Sending an inquiry is not a booking or delivery commitment.”
- **Can I pay through JussPay on this site?** “No. This site shows public project information and read-only offer checks. It does not provide checkout or establish payment readiness.”
- **Where do I follow the newsletter?** “Visit the linked Juss & Co Beehiiv publication. Notes does not collect newsletter email addresses.”

Update the /about contact answer to link the existing /build-with-us form as well as the company site. Keep all answers consistent with current controls and disclosures. Do not rewrite the full journal bodies or expose internal architecture.

## 5. Canonical and discoverability verification
Current source, sitemap and SEO tests point to notes.jussco.company; the supplied project setup lists jussco-ai-fieldnotes.lovable.app as the current primary published URL and no custom domain. Confirm the actual domain connection and serving state before selecting a canonical origin for release.

- Use https://jussco-ai-fieldnotes.lovable.app while it remains the verified primary published domain; switch consistently to the preferred notes.jussco.company only after its connection and serving state are verified.
- Align canonical, og:url, sitemap and robots sitemap references to one verified origin; never attach the Notes custom domain to the separate Worker.
- Keep canonicals on leaf routes only and preserve existing account, sign-in and password-reset noindex controls.
- Keep /lab public and indexed as currently configured; do not change visibility or expose additional audit data.
- Preserve the existing share image scope. Image generation or replacement is not part of this pass.

## Technical implementation and checks
Primary files: `src/lib/content.ts`, public page routes, `src/routes/__root.tsx` for sitewide entity data where appropriate, `public/llms.txt`, `public/sitemap.xml`, `public/robots.txt`, and relevant existing SEO tests. No database, payment, auth-provider, webhook, scheduled-task or deployment-system changes are needed.

1. Run the automated foundations review in Build mode and read its completed findings; treat failed or stale checks as incomplete evidence.
2. Implement the metadata and answer-copy increment, retaining existing mechanisms and URL structure.
3. Add structured data backed by visible page facts and resolve the verified canonical origin.
4. Run formatting, existing regression tests and the platform build checks. Extend focused SEO checks for the metadata and canonical contract; do not add styling snapshots or copy-only unit tests.
5. Inspect rendered pages in the browser: one title/description/canonical per page, correct Open Graph URLs, parseable structured data, visible matching answers, useful links, and unchanged privacy/payment boundaries. Exercise journal and project leaves, /try and /build-with-us.
6. Save a checkpoint with exact-source evidence. Report source/test state separately from deployment, indexing and runtime state.
7. Request founder approval before publishing. After approved publication, check the live metadata and sitemap. Any Search Console indexing claim requires live Search Console evidence, not the source scan.

## Acceptance and approval
The optimization is complete when public pages have distinct factual metadata, structured data matches visible content, answers are clear and linked, discovery files agree with the verified domain, and checks pass without weakening Sauce Guard or founder approval.

Approval of this plan authorizes implementation, not automatic publication, external email delivery or payment activation. Live changes wait for a separate publication approval. Rankings, traffic and AI citations remain unproven outcomes.
