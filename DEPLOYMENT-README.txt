TREVGO • Static deployment

Deploy the repository root on Cloudflare Pages. The homepage, secondary HTML
pages, styles.css, motion.css, script.js, motion.js and assets/ folder must stay together. No build
command or package installation is required. The fonts, photos and two MP4
films are hosted locally. Check the preview deployment before merging.

When testing a ZIP locally, extract it and serve the root over HTTP. The
index-standalone.html preview includes the stylesheet and script, and still
needs the adjacent assets/ directory. Run python3 preview.py to refresh it
after changing the homepage, styles or scripts.
