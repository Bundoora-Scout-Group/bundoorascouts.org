# Bundoora Scout Group website review

27 December 2026 | Source revision f9ab96c | Australian families, volunteers and hall hirers

## What matters first

Remove embedded location data from the two photographs identified below. Before the next expedition, decide what is safe to publish while young people are travelling. The current tracker can hide events on screen while still sending the underlying data to every visitor.

Keep the existing visual identity. The group badge, navy overlays, section colours, local photography and prominent meeting times give families a recognisable path through the site. The highest-value design changes are legibility, keyboard access and making it clear when someone is starting a trial registration.

## Evidence and priorities

High means act promptly or before the named event. Medium means schedule in the next relevant update. Low means editorial or design refinement. Findings are direct observations unless labelled as a risk or an open question. Priorities reflect potential impact and reach. No compromise or unauthorised access was established.

### Security and safeguarding

**S1 | High | Public photos retain precise location metadata.** Two of 529 JPEG, PNG and WebP files examined in the production build contained both EXIF latitude and longitude. The public downloads matched the local files byte for byte by SHA-256. They are the homepage aerial photograph and the Uluru departure photo used by the gallery and 28 June post. The maintainer can locate them at uploads/hero/aerial.jpg and uploads/trip/uluru-2026/20260628_062604.jpg. The coordinates are deliberately omitted. The metadata alone does not establish that either location was private or that a child was present.

Remove GPS metadata from the originals used for publication, preserve orientation and colour, and check the served replacements after caches refresh. Add a pre-publication check for location metadata, including XMP where supported. Replacing a file cannot recall earlier downloads. Review the sensitivity of past copies privately.

**S2 | High before the next trip | The browser receives the full trip data.** Both checked trips are completed archives with data_mode set to full. There is no claim of an active trip leak. In _layouts/expedition.html lines 9-19, the build embeds itinerary, gallery, telemetry and route before _includes/expedition-map.html lines 469-483 applies time checks. Changing the display mode alone cannot keep unpublished stops private. The same review must cover the repository if its data files are public.

Keep future movements and raw tracking records outside public sources. Generate a separate, approved public dataset with delayed or generalised locations. Include photos, filenames, captions, feeds and posts in the publication decision. Test with synthetic future entries and check the built files directly. Review archived detail with the trip lead before retaining it indefinitely.

**S3 | Medium | Enquiry handling needs a clear notice and an operational check.** contact.md lines 18-36 and 106-198 send name, email, optional phone, interests and free text to Formspree. The adjacent disclosure covers Google reCAPTCHA. The local privacy policy discusses general collection but does not identify Formspree or describe enquiry retention. _includes/trip-contact.html has a similar pattern. Confirm which forms are in use, who has inbox and provider access, retention, MFA and provider-side spam checks. The public reCAPTCHA key and form URL are expected client configuration. The page cannot establish server-side verification.

Add a short notice beside the message field, link the group policy and give an alternative contact method. Suggested copy after confirming the process is "We use Formspree to send your enquiry to our team. Please leave out medical details and identity documents." Test delivery, rejection and failure messages in an authorised test environment.

**S4 | Medium | Separate build and deployment permissions.** .github/workflows/jekyll-gh-pages.yml grants pages write and OIDC token issuance to both jobs. The build runs npm, Bundler and Jekyll plugins. The deploy job already uses the github-pages environment. Keep contents read on build, move write and OIDC permissions to deploy, disable persisted checkout credentials unless needed, and pin actions to reviewed commit SHAs with automated updates. Confirm environment and branch rules separately. Verify a build can upload the artifact without deployment privileges. See [GitHub Actions security guidance](https://docs.github.com/en/actions/reference/security/secure-use).

**S5 | Medium | Add browser protections where hosting permits.** Public HTTPS HEAD responses for / and /contact lacked Content-Security-Policy, frame restrictions, HSTS, X-Content-Type-Options and Referrer-Policy. HTTP / redirected to HTTPS. _layouts/default.html already uses integrity checks on the three cdnjs scripts and self-hosts map code. Missing headers are a defence-in-depth gap, with no demonstrated exploit.

Inventory inline scripts, fonts, map workers and tiles, form targets and reCAPTCHA first. Where response headers are configurable, trial a report-only policy and test registration, maps, contact, galleries and embedding requirements. Enforce an appropriate frame-ancestors policy by HTTP header. Confirm HTTPS coverage before enabling HSTS. If GitHub Pages cannot supply the controls, evaluate an edge service against the maintenance cost. Avoid a rushed hosting migration.

### Usability, visual design and consistency

**U1 | Medium | Section colours need matching text colours.** _layouts/section.html lines 30 and 52-54 and assets/css/app.css lines 291-294 use white lettering over accent colours. Calculated contrast for solid age labels is 1.67:1 for Cubs, 2.06:1 for Joeys and 3.32:1 for Scouts. These are below the [4.5:1 normal-text threshold](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html). The same colours start the Join gradients. Keep the accents, use a tested dark foreground on pale pills and a consistently dark button behind white labels. Check the entire text area in each state.

**U2 | Medium | Keyboard users lose context.** At 390 px, Escape left the drawer open, focus stayed on the toggle and aria-expanded was absent. _includes/nav.html lines 201-210 only toggle visibility. Desktop dropdowns also lack expanded state. Add explicit state and controls, move focus into the drawer, contain it while modal, support Escape and restore focus. Add a visible-on-focus skip link. In 190 of 259 HTML pages a child layout repeats the main landmark supplied by _layouts/default.html. Replace inner main elements in blog, post, person, leaders, trip and expedition layouts with appropriate wrappers.

**U3 | Medium | Make the joining route predictable.** The desktop Join the Adventure button and footer Join Now lead to contact. The Joeys Join button opens Scouts Victoria trial registration. On a 390 px phone the header hides its contact and join actions. The homepage headline takes five lines and the first screen ends before the section cards. Keep Find Your Section. Replace Learn More with Ask a question, shorten the headline to "Join Bundoora Scouts" and put weekly activities and the suburb in the supporting line. Label direct registration "Register for a trial" with the provider visible. Keep enquiries available for families unsure which age band fits. See index.md, _includes/nav.html, _includes/footer.html and _includes/section-join-button.html.

**U4 | Medium | Reduce work before interaction.** _layouts/default.html loads three synchronous GSAP scripts before the main stylesheet. The shared footer initialises a map on load. MapLibre JS alone is 1,056,797 bytes on disk, before compression. Load the footer map as it approaches the viewport or on request, keeping a directions link. Preserve immediate loading on map-led pages. Defer animation scripts in dependency order, guard plugin availability and respect reduced motion in the global reveal code. The current CSS motion exception covers history elements only. Compare cold mobile loads and test with animation scripts blocked. No field speed or ranking impact was measured.

### Content and search

**C1 | Medium | Resolve the Rover age discrepancy.** The footer says 5 to 25, while _data/sections.yml and sections/rovers.md say 18 to 26. [Scouts Victoria](https://scoutsvictoria.com.au/age-sections-adults/rovers/) describes ages 18 to 25, finishing by the 26th birthday. Use "18 to 25" in the shared data and clarify the birthday rule in prose. Check cards, contact options, leader text and metadata together.

**C2 | Medium | Give parents a local cost answer.** scouting/costs-and-uniform.md lists clothing estimates and a statewide annual range but leaves unclear whether the state fee is included. Put an approved, dated Bundoora example first, separating annual fees, uniform and optional camps. If fees vary, add a direct fee enquiry link and explain what the quote covers. Keep the financial support note. Correct "The costs of Scouting varies" to "The cost of Scouting varies". Check current prices before publication.

**E1 | Medium | Distinguish Campfire archives.** All 75 tag and 22 section archive URLs use the same generic site description. Ten more pages reuse the Campfire summary. _layouts/blog.html also gives categories the wording "tagged with". Generate descriptions from the archive topic, type and page number, and name the active category or tag in the heading. Review overlapping archives for distinct reader value before changing index controls. The homepage title lists four youth sections but omits Venturers. Use a concise inclusive title such as "Scouting in Bundoora for ages 5 to 25" before the site suffix.

**E2 | Medium | Give older stories a normal navigation path.** _layouts/blog.html lines 85-121 uses a button with a data attribute and fetch. The generated head has next links and the sitemap lists archives, but readers without working JavaScript cannot use the button. Render a real next-page link and enhance it with Load More. Check response status before appending, retain the link on error, and test back navigation. See [Google pagination guidance](https://developers.google.com/search/docs/specialty/ecommerce/pagination-and-incremental-page-loading).

## Delivery sequence and acceptance checks

Effort estimates assume an existing maintainer. S is up to half a day, M is roughly one to two days, L needs design or hosting decisions. External approvals are additional.

| Order | IDs | Owner and dependency | Effort | Success check |
|---|---|---|---|---|
| 1 | S1 | Media editor and developer, source photos | S | Both public replacements and build scan contain no GPS tags |
| 2 | S2 | Trip lead and developer, agreed release rules | L | No synthetic future stops in any public artifact or public source |
| 3 | S3, S4 | Group administrator and repository maintainer, provider access | M | Enquiry handling verified and build job has read-only repository access |
| 4 | U1, U2 | Frontend maintainer, shared templates | M | All labels pass contrast, keyboard round trip works, one main per page |
| 5 | C1, C2, U3 | Membership lead and treasurer, approved fees | M | Parent can distinguish enquiry from trial and find age, time and cost on a phone |
| 6 | E1, E2 | Editor and developer, archive templates | M | Topic-specific summaries and older stories reachable without JavaScript |
| 7 | S5, U4 | Hosting and frontend maintainers, resource inventory | L | Headers verified on served pages, essential flows work, footer map deferred |

## Coverage and limits

- A clean production-mode Jekyll build in scratch succeeded. Live robots.txt pointed to the sitemap. Live and local sitemap URL sets matched exactly, with 259 HTML pages and one PDF. The HTML checks used local output, not a live crawl of every page.
- All 259 HTML pages had unique titles, one H1, matching canonical URLs, descriptions and parseable JSON-LD (174 WebPage, 84 BlogPosting, one WebSite). No missing img alt attributes or unresolved same-site anchor href, image src or script src file paths were found. These checks do not assess alt quality, fragments, external links, schema eligibility or every server redirect.
- Chromium loaded /, /contact, /sections/joeys, /about/hall-hire, /the-campfire, /scouting/costs-and-uniform and /trip/uluru-2026 at 390 and 1440 px wide by 850 px high. All returned 200 with no horizontal overflow. Visual inspection focused on home, contact and Joeys. Initial command-line connection failures for robots and contact succeeded on retry. No forms were submitted.
- npm audit returned zero known vulnerabilities for the lockfile. This does not cover Ruby advisories, checked-in vendor file provenance, third-party accounts or configuration. No intrusive testing, account inspection, consent audit, legal assessment, Search Console, analytics, real-user Core Web Vitals or screen-reader testing was performed. No overall score is assigned.
