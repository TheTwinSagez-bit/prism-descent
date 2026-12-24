# Prism Descent commercial launch checklist

The [player guide](https://thetwinsagez-bit.github.io/prism-descent/guide/) and [offline version](https://thetwinsagez-bit.github.io/prism-descent/guide/play/) are free public previews. No release includes an advertising SDK, an analytics tag or live ad placements. Google has to approve a site before it can serve AdSense ads. The build can supply the ownership and seller files for that review.

## Choose the right package

| Build | Entry point | Data and services |
|---|---|---|
| GitHub Pages | `node tools/site.js` → `_site/` | Original online game at the root. Offline version in `guide/play/` with a separate local save, wallet and offline cache. No publisher ID. |
| Offline version | `node tools/publisher.js` → `_commercial/` | Guide at the root, local-only game at `play/`, offline file at `play/dist/PrismDescent.html`. No Supabase client or ad provider. |
| Site verification | Same offline build with the public settings below | Home page verification tag and root `ads.txt`. The game still runs without ads. |

Use a dedicated HTTPS origin with a host that permits commercial use. Read [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) before choosing hosting. A project URL under `/prism-descent/` cannot publish an `ads.txt` at the root of the parent domain. The preview editions share a browser origin. Their separate storage keys avoid overwriting progress but do not create a security boundary.

## Build and check

Use Node 22 or later. The generator accepts an empty or new output directory so that old verification files cannot accidentally carry over.

```sh
node tools/build.js
node tests/publisher.js
node tests/rewards.js
out="$(mktemp -d)/site"
node tools/publisher.js "$out"
python3 -m http.server 8080 --bind 127.0.0.1 --directory "$out"
```

See [Testing](TESTING.md) for the Playwright setup. Both new tests accept `CHROMIUM` as a browser executable path. The test publisher ID, email and domain exist only in temporary test output. Never request or click real ads for testing.

Set these **public** environment variables in the host's build settings when available. Run the generator again into a fresh directory. Leave unavailable settings unset.

| Setting | Effect |
|---|---|
| `PD_SITE_URL` | Your dedicated HTTPS origin ending in `/`. Enables canonical links, social preview URLs, a sitemap and its declaration in `robots.txt`. |
| `PD_CONTACT_EMAIL` | A tested, monitored adult support mailbox published in plain text on the contact page. |
| `PD_ADSENSE_ID` | Your own AdSense client ID in the form `ca-pub-` followed by 16 digits. Requires the site URL. Generates a `google-adsense-account` meta tag and a direct seller line in `ads.txt`. Use only if the publisher directly controls the account. |

These are public values. Keep tokens, passwords, private keys and service credentials out of the build. Compare the seller entry with Google's instructions for the account. Preserve any other authorised sellers if merging into an existing domain.

## Before inviting families

- [ ] Identify the operator, applicable countries and audience. The audience includes children under 13. Obtain a qualified review of children's privacy, the game's content, any online features and the terms. See the [FTC's COPPA guidance](https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions).
- [ ] Confirm the operator's legal name and required contact details, including mailing address, email and phone where applicable. Add them to the privacy and support pages. Test a private parent enquiry, access and deletion request from start to finish. The current GitHub issue link is public and for adults reporting general issues only. Never ask families to post identifying information.
- [ ] Document the host, CDN and support providers, data received, purposes, access controls, deletion process and retention periods. Replace the generic hosting text in `tools/publisher.js` and update `publisher/articles/privacy.html` for the actual deployment. Disable unnecessary logging, tracking, injected scripts and third-party embeds. Check requests and cookies on the deployed pages.
- [ ] Determine whether direct parental notice, verifiable parental consent or separate permission for third-party disclosures is required. Implement and test required protections before any covered collection, use or disclosure. A link to the offline version or a notice on the sign-in form cannot establish age or consent.
- [ ] Keep the commercial offline version on an origin independent of the online game. The original game can contact the leaderboard service even when a guest checks results. Its optional online accounts and public names need their own audience, moderation, retention and privacy review. A user who clears browser data still has to delete their online account separately.
- [ ] Verify rights to distribute all materials. Preserve the Three.js MIT notice. Test touch, keyboard, screen reader, reduced motion, low-end graphics, local saves, installation and offline reload on real target devices.

## Publish and request review

1. Deploy only the contents of the fresh site directory at the origin root. Use HTTPS, correct MIME types, short revalidation for HTML and service workers, and an atomic release with a previous version available for rollback. Remove obsolete files on the host when changing configuration.
2. Visit the home page, four guides, About, Help, Privacy, Terms and Play without signing in. Check internal links, phone layout and the scoring calculator. Reload the game offline after the first load. Check `/sitemap.xml` and `/robots.txt` on the configured domain.
3. When eligible, add the site in AdSense. Check the public home page source and `/ads.txt` against the actual publisher account. Follow [site verification](https://support.google.com/adsense/answer/7584263) and [ads.txt setup](https://support.google.com/adsense/answer/7532444). Resolve crawler and policy issues, then request review. Approval and revenue are not guaranteed.
4. Keep ad serving off until eligibility, child-directed treatment, regional privacy requirements, consent controls and accurate [privacy disclosures](https://support.google.com/adsense/answer/1348695) are confirmed. Check Google's [certified CMP requirements](https://support.google.com/adsense/answer/13554116) for the EEA, UK and Switzerland. A consent banner alone cannot give a child permission to share data.
5. Review every future placement against [Google's placement policies](https://support.google.com/adsense/answer/1346295). Keep ordinary display ads and automatic overlays away from play, navigation, pause, results, downloads and rewards. Check the site on narrow screens and with enlarged text. The current content security policies deliberately block third-party ad scripts.

## Optional game rewards

The existing game supports shard revives without ads. A future opt-in video revive would require a separate supported integration. Check [H5 Games access](https://developers.google.com/ad-placement/docs/signup) and the [Ad Placement API](https://developers.google.com/ad-placement/apis) for eligibility and current requirements. Site verification alone does not grant access.

`integrations/adsense-h5.js` is a mock-tested adapter for a separately approved game build. It is excluded from both shipped editions. It loads no scripts. The approved host would need to supply the API and an eligibility function to `createH5Rewards(adBreak, allowed)` before registering the result with `Ads.use`. Keep any SDK unloaded until policy and privacy checks permit the request. Disconnect the provider with `Ads.use(null)` on withdrawal and stop the host's SDK activity. Do not use a constant permission flag in production.

Only a deliberate choice on the revive screen can play a prepared video. A completed view earns one eligible revive. The player can decline, spend shards or continue to results. An unavailable, skipped or timed-out video earns no reward. Recheck in the approved provider's test mode before release.
