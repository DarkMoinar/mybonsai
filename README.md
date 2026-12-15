# MyBonsai – site assets (public)

Served by jsDelivr:

    https://cdn.jsdelivr.net/gh/DarkMoinar/mybonsai@<version>/mybonsai-config.js
    https://cdn.jsdelivr.net/gh/DarkMoinar/mybonsai@<version>/mybonsai.min.js   (minified by jsDelivr)
    https://cdn.jsdelivr.net/gh/DarkMoinar/mybonsai@<version>/img/...

- mybonsai-config.js – settings (store, categories by slug, species, delivery, menu, footer, tracking).
- mybonsai.js – storefront modules; each can be switched off in mybonsai-config.js → modules.
- mybonsai.css – source of the CSS pasted into Ecwid (Advanced custom CSS). Not loaded from here.
- img/ – images used in the Instant Site custom sections.

Release: commit → Releases → Draft a new release → tag 1.0.1 → Publish → change the version in the Ecwid body code.
This repository is public: never put secret keys here.
