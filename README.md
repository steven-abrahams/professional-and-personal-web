# Steven Abrahams: personal site

A small static site: bio, photographs, Human Made Development and writing. Plain HTML and CSS, built by one script.

## Change the content

| To change | Edit |
| --- | --- |
| Photographs | Put the file in `photos/`, then add it to a group in `content/photos.json` with alt text. A `title` is optional and shows under the photo and in the full-screen view. The order there is the order on the site. Empty groups are hidden. `"black": true` puts a group on black. The page is one grid of whole photos with even margins, in three sizes: Small, Medium (a group fits the window) and Large (a deck, one photo in front). `src/photos.js` works out the rows, so there is nothing to lay out by hand. One photo per subject. Each photo's address comes from its file name (`photographs.html#picture-lake`), so renaming a file breaks links to it. A group's address comes from its `id`, or its title (`photographs.html#northwest`). |
| Timelapses | Put three files in `videos/`: `name.mp4` (1920 on the long side, H.264, no sound), `name-small.mp4` (960) and `name.jpg`, a still from it. Add `{"video": "name.mp4", "at": 5.6, "alt": "…"}` to a group in `content/photos.json`; `at` is the second the still was taken from, where the film starts. It plays under the mouse in the grid and full screen, never with sound, and waits for Play on devices set to less motion. Keep each under about 15 MB: GitHub Pages serves them. Both films need the copyright inside, or the build stops: see Copyright below. |
| Equipment | `content/equipment.json`: a heading, an optional note and the items under it. It has its own view on the Photographs page, at `photographs.html#equipment`, and is linked from any photograph group with `"equipment": true`. A group's `id` gives it an address, such as `photographs.html#astrophotography`. |
| Timeline | `content/timeline.json`. `art` names a poster drawn in `src/timeline-art.js`; the same circle is in the middle of each. |
| Resume | Replace `static/steven-abrahams-resume.pdf`, keeping the file name. Leave the phone number out: this repository is public. |
| Prototypes | Add an entry to `content/prototypes.json`: title, address, summary, a short note and `art`, its poster from `src/essay-art.js`. `after` is how many essays come before it when all of them show. `home: true` also lists it on the home page. |
| Writing | Add a Markdown file to `content/writing/`. Files with `draft: true` never reach the public site. `home: true` also lists the piece on the home page. `featured: true` puts the newest such piece right under the opening of the home page. `original:` adds a link to where the piece first appeared. `image:` names the photograph for its sharing image, without `.jpg`; leave it out and the portrait is used. `art:` names its small poster on the Essays page, drawn in `src/essay-art.js`; leave it out and a plain circle is used. `topic:` puts it under that name in the row at the top of the Essays page; a new name is added to the row, with an address such as `writing.html#work-and-people`. `related:` names the essays under Read next, by file name without `.md`, separated by commas; the first two published ones show, and any gap is filled from the same topic. |
| Pictures in an essay | Put the file in `content/writing/images/`, then add a line of its own where it belongs: `![What it shows](file.jpg "Optional caption")`. |
| Bio | `content/about.md` and `content/timeline.json` |
| Human Made Development | `content/human-made.json`: the introduction and the projects. A project without a `url` shows its name without a link. The home page lists them in a section. `human-made.html` gives each a quarter of the page, with the drawing `src/shops/<shop>.svg` and the colours of human-made.dev. A project's `page` names its own page on this site, and its name then links there. So do the row under the menu on the Human Made pages and a "More about" link. |
| RiRi, madeWith and Film Collective | `content/project-pages.json` holds the words of `riri.html`, `madewith.html` and `film-collective.html`. RiRi's `film` is licensed stock footage that plays from made-with.app, because it can't be added to this public repository; asterisks in its `line` mark the words in violet, and its sharing image is `src/riri-share.svg`. Status and address come from `content/human-made.json`. Film Collective's `photo` is one of the photographs on this site. The stock photographs in the Film Collective repository can't be added here, because this repository is public. |
| Intro line and links | `content/site.json` |

Photos are resized during the build, and location data is removed from the published copies. The originals in `photos/` keep theirs, so strip it before adding a photo if this repository is public.

## Upload photographs

The unlinked `upload.html` page has separate **Upload** and **Edit Catalog** views. Upload lets you add photos to a collection by choosing a file, dragging it onto the page, or using the camera on mobile. Edit Catalog lets you change a still photo's display title and alt text without renaming its JPEG; it also lets you remove existing still photos. Uploads are resized in your browser to at most 2,500 pixels on the long side and converted to metadata-free JPEGs up to 3 MB. A photo upload or removal commits the photo file and `content/photos.json` together; catalog-only edits commit just `content/photos.json`. You sign in to GitHub without handling a token; the Worker stores the OAuth grant in Cloudflare KV for up to eight hours. The Worker accepts only the `steven-abrahams` GitHub account and only commits gallery files and `content/photos.json`.

### One-time uploader authentication setup

The Worker and GitHub OAuth app need one-time setup in Cloudflare and GitHub. This is designed for Cloudflare's Free plan: its documented limits include 100,000 Worker requests per day, 10 ms CPU per request, and KV allowances of 100,000 reads and 1,000 writes/deletes per day. The uploader keeps commits to one JPEG up to 3 MB to stay within the Worker CPU limit. On the Free plan, operations fail if a free quota is exceeded rather than automatically billing; do not switch to a paid Workers plan. See [Cloudflare Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).

The OAuth `public_repo` permission allows writes to all public repositories the account can access, so approve it only if you accept that scope. The Worker only accepts the `steven-abrahams` GitHub account and only writes gallery files in this repository.

1. In GitHub **Settings → Developer settings → OAuth Apps → New OAuth App**, set the homepage URL to `https://www.stevenabrahams.com` and the authorization callback URL to `https://www.stevenabrahams.com/upload-api/callback`. Create it and copy its Client ID and Client Secret.
2. In Cloudflare, create a KV namespace named `portfolio-uploader-sessions`.
3. Copy `cloudflare/wrangler.toml.example` to `cloudflare/wrangler.toml` and replace `REPLACE_WITH_KV_NAMESPACE_ID` with the namespace ID. Do not commit the real config if you prefer to keep account-specific settings local.
4. From `cloudflare/`, deploy the Worker with Wrangler:

       npx wrangler deploy

   Set the OAuth app values as Worker secrets (enter them at the prompts; do not put them in the repository):

       npx wrangler secret put GITHUB_CLIENT_ID
       npx wrangler secret put GITHUB_CLIENT_SECRET

   Bind the KV namespace as `UPLOADER_SESSIONS` in the Worker settings if it was not bound by the Wrangler config.
5. In the existing Cloudflare Access application, add a second public hostname destination for `www.stevenabrahams.com` with path `/upload-api/*`. Keep the same email-only Allow policy and One-time PIN login method as `/upload.html`; the OAuth callback and API must also be behind Access.
6. Visit `https://www.stevenabrahams.com/upload.html`, choose **Sign in with GitHub**, and approve `public_repo`. Disconnect or close the tab to end the uploader session; the Worker-side session expires after eight hours.

The static site does not provide authentication. Protect both `www.stevenabrahams.com/upload.html` and `www.stevenabrahams.com/upload-api/*` with the same email-only Cloudflare Access Allow policy; do not apply the app to the whole hostname. Verify that a signed-out browser cannot open either path and that your email can.

Every push to `main` automatically triggers the **Publish site** workflow. Photos added, edited, or removed in the uploader appear after that workflow finishes, usually within a few minutes. The workflow can still be started manually from **Actions → Publish site → Run workflow**.

## Copyright

The notice is at the foot of every page and beside each photograph in the full-screen view. The build also writes it into the published copy of every picture: photographs, film stills, portraits, pictures in essays and sharing images, where photo apps and Google can read it. Its years run from `since` in `content/site.json` to the year of the build. Steven owns every picture here, so a picture by someone else needs an exception in `build.js` before it is added.

Films are copied as they are, so add it to each one first. This leaves the picture untouched:

    ffmpeg -i in.mp4 -map 0 -c copy -movflags +faststart -metadata artist="Steven Abrahams" -metadata copyright="© 2026 Steven Abrahams. All rights reserved." name.mp4

## Build

    npm install
    npm run build      # what gets published
    npm run preview    # the same, plus drafts

Open `dist/index.html`.

## Publish

GitHub Pages at www.stevenabrahams.com, from Actions > Publish site > Run workflow. In Settings > Pages, Source is "GitHub Actions" and the custom domain is set there. The domain is registered at Cloudflare.

## Search engines

The build writes `sitemap.xml`, `robots.txt`, page titles and descriptions, and structured facts about Steven and each essay. The home title and description are in `content/site.json`.

## Sharing images

Each essay and main page gets its own image for shared links: the page title and an uncropped photograph on black, made during the build as `img/share-<page>.jpg`. Essays name their photograph with `image:`; the main pages name theirs in `build.js`. The home page uses the portrait.

## Design rules

- Black, white and one grey, with a blue in the navigation for the page or view that is open (`--active` in `src/style.css`). Other colour comes only from the photographs, and from the soft grey blue behind them on the Photographs page (`.is-photos` in `src/style.css`).
- Every page has the home glyph first in the top navigation, drawn as thin as the letters.
- Adventor, a light geometric face, for headlines and navigation; Helvetica for text. The name is the only all-caps text. The portrait is black and white; the photographs are never altered or cropped.
- Above the name on the home page, a pale circle stays while eight scenes from the essays and photographs come and go around it, nine seconds each (`src/hero-art.js`). A click holds it still. It is left out on phones, and does not move for anyone who asks for less motion.
- The introduction on the home page (`intro` in `content/site.json`) arrives word by word, under the name in a lighter grey. Beside it upright photographs take turns without end, with the portrait third (`OPENING` in `build.js`). They fill the space, so their edges are trimmed, as nowhere else on the site. A click holds them still.
- The Essays section shares the Photographs page's row of names, and the lines of its Equipment view. Pointing at a row moves its poster, slowly, and turns the title's cell white on black.
- `madewith.html` and `film-collective.html` are the exceptions to all of this: they follow their own brands' colors, fonts and motion under this site's header.
- No cards, rounded corners or gradients. The prints on the home page have the only shadow: a neat stack that opens out once. `PRINTS` in `build.js` lists which photographs they are.
- On the Photographs page, the grid opens out softly from its middle once a visit, and photographs travel to their new places when the size or collection changes. All of it is off for anyone who asks their device for less motion.
