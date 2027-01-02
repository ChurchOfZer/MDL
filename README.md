# Mouvement des Libertariens: libertarien.net

A fresh rebuild of the MDL site, designed to run on ordinary SiteGround shared hosting.

| Part | Technology | On the server |
|---|---|---|
| Website | React 19 + Vite + Tailwind 4 | static files in `public_html/` |
| API | Plain PHP 8.2+ with no framework and no Composer packages | `public_html/api/` |
| Database | MySQL 8 (SQLite for local development) | one MySQL database |
| Email | Built-in SMTP client (or PHP `mail()`) | a SiteGround mailbox |

There's no Ruby, no Node process and no background worker on the server. You build on your computer and upload folders.

```
mdl/
├─ api/                 PHP API → public_html/api
│  ├─ index.php         single entry point (every /api/* request lands here)
│  ├─ lib/              Auth, Db, Quiz, Applications, Mailer, Xlsx…
│  ├─ routes/           the endpoints, grouped by area
│  ├─ schema/           mysql.sql (production) and sqlite.sql (local)
│  ├─ cli/              install.php, create-user.php, seed-demo.php (local only)
│  └─ config.sample.php template for mdl-config.php
├─ web/                 React source → built into public_html
└─ build.ps1            builds and assembles deploy/ for upload
```

## What the site does

- **Public**: home and manifesto, blog, wiki, meme gallery, links, shop, a member directory (public profiles only), and the application form.
- **Par où commencer ?** (`/commencer`, linked from the home page and the footer, `web/src/pages/Start.jsx`): three paths (curieux, sceptique, convaincu), each with a first step, two conversations, three books and a last step. The choices are in the list at the top of the file, by identifier of conversation and number of book, for each language; titles, covers and summaries come from the site, and what is no longer there is left out. Each path has its address: `/commencer#sceptique`.
- **Civilisation** (`/civilisation`, in the menu after Guerres, `web/src/pages/Civilisation.jsx`): the positive counterpart of Naufrages and Guerres, 29 examples of what people have built without the state, on a timeline and by theme. The cases (texts, dates, limits, sources, related book and conversation) are in `web/src/lib/civilisation.js`; adding one there is enough, but the number of examples is also written in `share.mjs` and `Start.jsx`. Each case has its address: `/civilisation#islande`. The section « Faire sécession, chez soi » (`/civilisation#secession`) sums up, in our own words, the articles of Stéphane Geyres and links to them: `SECESSION` in the same file.
- **Wiki** (`/wiki`): a table of contents of keywords. A keyword opens its page (title, Markdown text, image grid) in a box over the table. Dots on the edges of the box are handles to related pages: hovering one (or focusing it, or a first tap on a phone) shows a preview, and clicking the preview replaces the page. Administrators manage pages in Gestion > Wiki: images are web addresses (https://) or uploaded files, and a page can have any number of handles (up to 40), each placed on a side of the box. The whole wiki stays private (administrators only, and out of the menu) until « Publier le wiki » is clicked in Gestion > Wiki (`settings.wiki_open`).
- **Mèmes Libres** (`/memes`): a public image gallery, by album, with a search on titles and descriptions (every word typed must appear, in any order; case and accents don't matter). An image opens full screen (arrows, swipe, download, link to copy); the album and the image are in the address, so both can be shared. « Tout télécharger » (or « Télécharger l'album ») gives everyone a .zip of the images, named after their titles; it is made on the first request and kept in `mdl-storage/memes/` until the gallery changes. Administrators manage it in Gestion > Mèmes: they drop or choose images and whole folders (subfolders included), and each folder becomes an album, whose name can be changed before sending. Images are sent one by one, so a failure only concerns its own file; sending a folder again skips the images already there. The server keeps a version of at most 2000 pixels and a thumbnail, not the original file (JPG, PNG, GIF or WebP, 20 MB maximum; GIFs stay animated). Each image can then be given another title and a free description (2000 characters, shown under the image), and images can be moved to another album or deleted, several at a time. An album left without images is deleted by itself.
- **Bibliothèque** (`/librairie`): a public list of books with their covers, in two sections (Livres, Fiction), with a search on titles, authors and categories, and filters: a language AND any of the chosen categories (several can be on; a click on one turns it off). A book can have several categories (« Catégorie », separated by commas in its form; `books.tags`), and each one in use becomes a choice on the page. One that starts with `_` is an author (`_Hoppe`): authors come first, then the others, in green. The `_` is not shown to visitors. A book with a link opens it in a new tab; without one it is only displayed. Administrators manage it in Gestion > Bibliothèque: add, edit, delete, and order by dragging, with the arrows or by typing a place number. « Textes de la page » edits the texts above and below the books (Markdown). Covers are reduced to 440 x 720 pixels at most and stored in `uploads/books/`. `php api/cli/import-books.php <file.json>` fills an empty Bibliothèque from a file (format described at the top of the script).
- **Sharing**: the row « Partager » (X, Facebook, LinkedIn, WhatsApp, Telegram, copy the link) is one file, `web/public/partager.js`, used by this app (`Share.jsx`), the conversations, TaxerVoler, QuizLiberal and Naufrages. Plain links, nothing loaded from the networks. After changing it, raise `?v=` where it is loaded.
- **Menu**: the links of the top bar are listed once, in `web/menu.json` (`site`: a separate app in its own folder; `only`: shown once the wiki is published, or to members). `Layout.jsx` uses the list for this app. The conversations, Naufrages, TaxerVoler and QuizLiberal show the bar of `web/barre.js`: the build puts the list in it and they all load it from `/barre`. To change the menu, edit `menu.json` and publish this project; the four sites follow within 5 minutes.
- **Link previews**: each page of the menu has its own title, sentence and picture on social networks. They are listed in `web/share.mjs`; after changing them, run `node share-pictures.mjs` in `web/` to redraw the pictures (`web/public/partage/`). The build writes one HTML file per page and `.htaccess` serves it. Each article of the blog has its own too: its title, the start of its text and its cover in 1200 x 630 (made on the first request, in `uploads/partage/`), or the picture of the blog without a cover (`api/lib/PostPage.php`). Each published conversation has its own as well: the top of its page (line above the title, title, introduction), drawn by the API on the first request and again after each change (`api/lib/FlowPicture.php`; the letters of the title come from `web/title-letters.mjs`).
- **Contact** (`/contact`, linked from the footer): the message is emailed to every administrator, and replying writes to the visitor. It is not kept on the site. Limits: 5 messages an hour per visitor, 40 for everyone together.
- **Applications**: the applicant confirms their email, then every porte-parole must approve (one refusal rejects). On acceptance, the applicant gets a personal signup link. Certified members can co-opt candidates directly. « Questionner » asks an applicant, by email, to say more about their motivations; the message is shown first, and its subject and text can be changed before sending it. The applicant simply replies, and the text and date of the answer appear in the application (attachments stay in the mailbox). The mailbox (`mail.inbox` in `mdl-config.php`) is read over IMAP every 15 minutes by a scheduled task (`api/cli/collect-answers.php`), and each time the page is opened; it is never changed. Porte-parole and administrators are told of each answer by email.
- **Questionnaires**: two domains (Droit Naturel, École Autrichienne) and two levels (Bases Acquises, Sait Analyser). Questions are drawn in proportion to their difficulty, the timer runs on the server, and grading happens on the server. Both domains at "Sait Analyser" make a member *Membre certifié* automatically.
- **Member badge**: the target-and-arrow logo is drawn as an SVG whose rings light up with the member's levels. The top half of each ring is Droit Naturel, the bottom half École Autrichienne. It replaces the ten 480 KB JPEGs.
- **Management**: porte-parole review applications and manage members (certification, level reset, .xlsx export). Administrators also manage questions (.xlsx import/export compatible with the old spreadsheet format), questionnaire settings, blog posts (Markdown editor with image upload) and links. Links are shown in the order the administrators set: drag a link by its handle or use its arrows. A new link goes to the top.

### Security problems of the old app that this design rules out

- **Password reset**: no endpoint can change a password without a valid token or the current password.
- **Permissions**: every write is checked on the server (member / certified / porte-parole / admin), not only hidden in the UI.
- **Email addresses**: private profiles and email addresses never leave the server for public pages.
- **Quiz integrity**: answer points never reach the browser, and scores, tries and the timer can't be edited by the client.
- **Signup links**: the email-verification link can't be used to sign up. A separate token is issued only after acceptance.
- **Sessions**: they live in HttpOnly cookies (no token in localStorage). Writes need a custom header (CSRF), and logins, password resets and applications are rate-limited.
- **Secrets**: no password in the repository. Credentials live in `mdl-config.php`, outside the web root.

## Run it locally

You need [Node.js](https://nodejs.org) 20+ and [PHP](https://windows.php.net/download) 8.2+. In `php.ini`, enable `pdo_sqlite`, `mbstring`, `zip` and `openssl`.

1. Create the local SQLite database with demo content:

   ```bash
   php api/cli/install.php
   ```

   ```bash
   php api/cli/seed-demo.php
   ```

2. Start the API (leave it running):

   ```bash
   php -S 127.0.0.1:8081 api/index.php
   ```

3. In a second terminal, start the website:

   ```bash
   cd web && npm install && npm run dev
   ```

4. Open http://localhost:5173 and log in as `admin@demo.test` with the password `demo-mdl-2026` (porte-parole and admin). Other demo accounts: `pp@demo.test`, `mc@demo.test`, `membre@demo.test`, all with the same password.

Emails aren't sent locally. They're written to `api/storage/mail.log`, which is where you'll find the confirmation and signup links.

## Deploy on SiteGround

On the server, the site folder looks like this:

```
~/www/libertarien.net/
├─ mdl-config.php     domain, database name/user, email settings (no passwords)
├─ mdl-secrets.php    passwords only, created by you
├─ mdl-storage/       error log
│                     (and the backups made in Gestion > Sauvegardes)
└─ public_html/       the site (index.html, assets/), the API (api/), blog, wiki and meme images (uploads/)
```

### 1. Prepare the hosting (once, in Site Tools)

1. **PHP**: Devs → PHP Manager. Choose PHP 8.3 or newer.
2. **Database**: Site → MySQL. Create a database and a user, and give the user all privileges on the database.
3. **SSH**: Devs → SSH Keys Manager. Import your public key. "SSH Credentials" shows the host, username and port.
4. **Passwords**: in Site → File Manager, open `www/<your site>/` (the folder that contains `public_html`). Create `mdl-secrets.php` there with this content:

   ```php
   <?php return ['db_password' => 'the database user password'];
   ```

5. **Settings**: copy `api/config.sample.php` to the same folder as `mdl-config.php`. Set `app_url`, the database name and the database user.
6. **HTTPS**: once the domain points to SiteGround, open Security → SSL Manager, install Let's Encrypt, then turn on **HTTPS Enforce**.

Email goes out through SiteGround's built-in sending (`'transport' => 'mail'`), so no mailbox password is needed. For better deliverability you can switch to SMTP later: see the comments in `mdl-config.php`.

The answers of applicants (« Questionner ») need a mailbox: create it in Site Tools → Email → Accounts, put its password in `mdl-secrets.php` (`'inbox_password' => '…'`), and its address and server in `mdl-config.php` (`mail.inbox`). Until then the button explains that the mailbox is missing and sends nothing. Then, in Site Tools → Devs → Cron Jobs, run this every 15 minutes, so that answers are added (and told by email) without waiting for someone to open the page:

```
php ~/www/libertarien.net/public_html/api/cli/collect-answers.php
```

### 2. Publish

From this folder:

```bash
powershell -ExecutionPolicy Bypass -File deploy.ps1 -SshHost ssh.libertarien.net -SshUser u123-abc456 -RemoteDir www/libertarien.net/public_html -Key C:\path\to\private_key
```

The script:
- It builds the site.
- It uploads the build.
- It saves the previous version to `~/mdl-backups/<folder>-<date>.tar.gz`. Only the latest is kept: older ones are deleted once the new version is published.
- It unpacks the new version next to the site folder and adds any new database columns (`api/cli/migrate.php`, which never deletes anything). If this fails, the site stays as it was.
- It swaps in the new files without any of them ever missing: a request made in between would get an error, which the cache of SiteGround would then serve to everyone for a few minutes.

Your database, `uploads/`, `mdl-config.php` and `mdl-secrets.php` are left untouched. Run the same command for every later update.

Without SSH, you can instead run `build.ps1` and upload `deploy/public_html/` with File Manager or FTP.

### 3. First time only: create the tables and the first administrator

Connect over SSH:

```bash
ssh -p 18765 u123-abc456@ssh.libertarien.net
```

Then:

```bash
cd www/libertarien.net
```

```bash
php public_html/api/cli/install.php
```

```bash
php public_html/api/cli/create-user.php --email=you@example.org --username=you --first=Prénom --last=Nom --pp --admin --invite
```

`--invite` emails you a link, valid 7 days, to choose your own password. If you can't use SSH, you can import `api/schema/mysql.sql` with phpMyAdmin instead of running `install.php`.

Once you're logged in, everything is managed from **Gestion**:
- Import your question spreadsheet under Questions → Importer.
- Check the rules and texts under Paramètres.
- Promote the other porte-parole under Membres.

## Notes

- **Spreadsheet format**: the importer reads the first sheet and finds these columns by name, in any order: `question_content`, `question_domain`, `question_level`, `LMH`, `status`, `Image`, `answer1_content`, `answer1_value`, `answer2_…`. All other columns (`ID`, `theme`, `date`, reviewers…) are ignored.
- **Question images**: a question with an `Image` shows that image with a band blurred (by default the bottom 45 %, set in Paramètres). Once the member validates an answer, the image appears in full and that answer can no longer change. The server downloads the image once, blurs it itself and serves it: the browser never gets the original address before the answer, so the hidden text can't be read from the page. Copies are kept in `mdl-storage/question-images/`. In the spreadsheet, `Image` is either an https:// address or the path of a file on your computer: the import screen then asks for those files (only the file name counts, the folder is ignored), sends them and stores them in `uploads/questions/`, which backups include.
- **Conversations** (Gestion › Conversations): quizzes in the form of a conversation, such as « Taxer, c'est voler ? ».
  - **Creating one** (« Nouvelle conversation »): from scratch, or from a JSON file (the JSON tab of any conversation downloads one, which is how to copy it). It gets a page at `/conversations/<identifiant>` and starts as a draft that only administrators can open. The **Publiée** switch in the editor puts the page online or takes it back at once. Once published, it gets a tile on the page **Conversations** (`/conversations`, `web/src/pages/Conversations.jsx`, from `GET /api/flows`); taking it back offline removes it. The page lists the most recent first (the day they first went online, `published_at`), or by title, and searches titles, authors and descriptions. The tile takes its texts from the home page of the conversation: the introduction (without the sentence that starts with « Un aimable bot »), the author after the « · » and the duration. Only drafts can be deleted.
  - **Editing**: steps (text, question, answers, where each answer leads, conditions, variables, automatic redirects), parts, and the home and end pages. The script is checked as you type and **Tester** shows it in the real page. **Enregistrer** saves it, and the page shows the saved version. Every saved version is kept and can be loaded again (Historique). Unsaved changes are kept in the browser.
  - **The page**: `api/pages/conversation.php` writes it (title, link preview, 404 for drafts), with its styles and scripts in `web/public/conversations/_page/` (raise `$v` in the PHP file after changing them, SiteGround caches them). The rules that check a script are in three places: `flow-engine.js` there, `web/src/lib/flows.js` and `api/lib/Flows.php`.
  - **The same as text**: `/arguments` lists every published conversation and `/arguments/<identifiant>` gives its full text (questions, answers of a visitor, replies), for search engines and AI apps, which cannot play a conversation. Written by `api/pages/arguments.php` from the same script (`api/lib/Arguments.php`), so it follows every change; drafts give a 404. Raise `$v` there after changing `arguments.css`.
  - **« Demandez à votre IA »** (bottom of the page Conversations, with a link at the top; address `/conversations#votre-ia`; `web/src/components/AskAI.jsx`): the visitor writes a question and opens it in ChatGPT, Claude, Perplexity, Grok or Le Chat, with the addresses of the one or two texts that seem to deal with it. The apps, the examples and the text sent are in `web/src/lib/ask.js`; the choice of the texts compares the question with the words of each conversation (`GET /api/arguments/mots`). The question never comes to this site. The end of every published conversation has its own version, on its subject and in its language, where the question is optional (`web/public/conversations/_page/votre-ia.js`, also loaded by `/TaxerVoler/`): keep the list of apps the same in both. The apps can change how their links work without notice: the text is also copied, so that it can be pasted.
  - **A page of its own**: `/TaxerVoler/` is a static folder next to the site. It reads its script from `GET /api/flows/taxer-voler` and falls back to its own `conversation.json`, so it is always online and has no switch. Such a page is added with « Nouvelle conversation › Page existante », or `php api/cli/import-flow.php <slug> <file.json> --url=/Dossier/`.
- **Boutique** (`/boutique`): the same page and console (Gestion > Boutique) as Liens, for what can be bought elsewhere: nothing is sold here. Both lists are in the table `resources`, told apart by `section`, and each has its own order. Their texts are in `web/src/lib/resources.js`.
- **Link previews** (pages Liens and Boutique): each link shows an image of its site. When a link is added, the server takes the image the site gives for shared links, or else the largest one on its page; the edit form also lets you fetch it again, choose your own file or remove it. Images are stored in `uploads/links/`, so visitors never contact the linked sites. `php api/cli/link-previews.php` fills in the links that have none.
- **Testing a question**: in Gestion → Questions, open a question and click **Tester**. It plays the question as a member sees it (shuffled answers, blurred image, validation, then the points), using the editor's current content. Nothing is saved and no try is counted.
- **Import statuses**: the import screen analyses the file first and shows which `status` values it contains. You tick which ones become active (`inProdOn` and `reviewedOn` are pre-ticked). Rows with other statuses are stored as inactive and never shown to members. To bring your bank in line with an updated master file, use **Remplacer**; **Ajouter** ignores questions that already exist.
- **Rule changes from the old app**:
  - An unanswered question counts 0 points (before, it was ignored, so skipping hard questions raised the average).
  - A threshold is met when the average **reaches** it (≥).
  - Tries are counted per level ("Bases Acquises" and "Sait Analyser" each have their own cycle).
- **Backups** (Gestion › Sauvegardes, administrators only): makes a .zip of the site, downloads it and keeps a copy on the server (`mdl-storage/backups/`). Only the latest is kept: creating or importing one replaces it, once the new one is complete and checked. After a restoration there are two (the one restored and « Avant restauration »), until the next backup. Keep older archives elsewhere. SiteGround's daily backups remain a second safety net.
  - **Site complet** holds everything needed to put the site back online on another hosting: `public_html/` (with the separate apps such as Naufrages), the images, the database (`base-de-donnees.sql`, every table, for phpMyAdmin) and `mdl-config.php`. The steps are in `LISEZMOI.txt`, in French. **Données seulement** leaves the program out: database and images.
  - **Never saved**: the server's passwords (`mdl-secrets.php` is a blank template), open sessions, logs. An archive does contain members' addresses and password hashes: keep it private.
  - **Restoring** takes the rows (`donnees/*.jsonl`) and the images from either kind of archive, after asking for the administrator's password. The archive is checked in full first, the current state is saved (« Avant restauration »), and the rows change in one transaction: all or nothing. The program is never taken from an archive, so an uploaded file can't bring code onto the server; to go back to an earlier program, use the redeployment steps. Images added since the backup stay on the disk, unused. Members have to sign in again.
  - A new table must be added to `api/schema/mysql.sql` after the tables it refers to: backups and restorations follow that order. Uses are logged in `mdl-storage/backups.log`.
