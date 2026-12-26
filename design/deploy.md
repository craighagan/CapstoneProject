# Putting the app on the web server (slice D1)

Only the parent runs this (DECISIONS T7). It copies just `index.html`, `css/`, `js/`, `icons/` and `about/` to the server, and removes everything else there.

## What it does

1. `npm run build:site` makes a folder called `site/` with only the app files. It stops with a message if any file the app loads is missing.
2. `scripts/deploy-site.sh` copies `site/` to the server with rsync.

## How to run it (from the Mac, in the project folder)

Needs `rsync` (already on a Mac) and `ssh` access to the server.

1. Try it first. This changes nothing and lists what would happen:
   `scripts/deploy-site.sh hagan@ip-10-0-0-34:/var/www/localhost/htdocs/ben/CapstoneProject/`
2. If the list looks right, run it for real by adding `--yes`:
   `scripts/deploy-site.sh hagan@ip-10-0-0-34:/var/www/localhost/htdocs/ben/CapstoneProject/ --yes`

The output lists every file. `>f+++++++++` is new, `>f.st......` is changed, `.f` is unchanged and skipped, `*deleting` is removed from the server. A summary of counts and sizes follows. If rsync fails, the script stops with an error and does not print "Done".

The server user and path above are the example from today; use your own if they differ.

## What gets deleted on the server

Everything not in `site/`. Right now that is these 7 files, which should not be public:
`.gitignore`, `dev-server.mjs`, `eslint.config.js`, `package.json`, `package-lock.json`, `playwright.config.js`, `server/suggest.js` (the `server/` folder goes too).

## Which version is live

The build prints its version, such as `2026-12-25.1`. After copying, open `version.txt` in the site's folder: it shows the version on the server. The bottom of **Me** shows the version the browser is running. If the two differ, reload the page. On the iPhone, About shows the same kind of tag; an app built from the same commit shows the same one.

## Check afterwards

On 2026-11-27 `https://www.cih.com/ben/CapstoneProject/.git/config` was public (W-D6 in `design/web-parity-plan.md`). Open it now. It must say "404 Not Found". Also open the app and click through once.

## Optional extra safety in Apache

Hides any file starting with a dot, even if one lands there by mistake:

```
<FilesMatch "^\.">
  Require all denied
</FilesMatch>
```

or `RedirectMatch 404 /\.git`.

## Apache: stop old files mixing with new ones (parent's server; suggested 2026-12-01)

The app is many small JavaScript files that load each other. With no cache rule, a browser may keep an old copy of one file for a while and load it next to a new `index.html`. The 2026-12-01 manual run saw a first load where the app's script did not start, and a second load fixed it; the run was done while a new version was being put on the server, so a mix of old and new files is the likely cause (not proven; the browser hid the console errors). Asking the browser to check with the server each time makes a mix much less likely, and costs little because the server answers "not changed" for files that did not change:

```
<IfModule mod_headers.c>
  <FilesMatch "\.(html|js|css)$">
    Header set Cache-Control "no-cache"
  </FilesMatch>
</IfModule>
```

Needs `mod_headers` (`a2enmod headers`). Do this once, outside the project. If a first load still fails after it, send the browser console text.

## Apache: the on-device AI's WebAssembly file (suggested 2026-12-01)

The on-device AI loads `js/vendor/transformers/ort-wasm-simd-threaded.asyncify.wasm`. The server should send `.wasm` as `application/wasm`:

```
AddType application/wasm .wasm
```

Not yet checked on the live server. The "What happened" box in Settings shows the browser's message if it fails.

## Versioned files (2026-12-02)
`npm run build:site` now adds `?v=<build id>` to the addresses of our own files inside `site/` (see `design/load-guard.md`), so a browser cannot keep an old copy of one file next to a new one. Nothing to do on the server. A browser that kept an old `index.html` is the one case left; the `Cache-Control: no-cache` setting above covers it.
