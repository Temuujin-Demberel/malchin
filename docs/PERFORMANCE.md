# Performance design and verification

- The hero, navigation, banners and headings are static HTML. They do not wait for framework rendering.
- The hero image is preloaded; module scripts are deferred by the browser. Required CSS intentionally blocks first paint to avoid an unstyled flash.
- No React, virtual DOM, runtime CSS framework or external webfont request is used.
- Signals batch writes in a microtask. Search only updates a bounded suggestion list and keyed catalog; it never replaces the input node.
- Product images are lazy-loaded, have intrinsic dimensions and a reserved aspect ratio. Below-the-fold images do not compete with the hero at first load.
- Shared constructable stylesheets avoid parsing identical card styles repeatedly. A style-element fallback supports browsers without them.
- Effect subscriptions, hook cleanup, route listeners and app event listeners have explicit teardown.
- The current four-item catalog needs no worker or debounce. Larger remote catalogs should use a bounded search endpoint and cancellable requests rather than filtering thousands of DOM nodes.

`npm run test:browser` records local search-update timing, checks responsive overflow and compares the landing page with the approved reference. These are local smoke measurements, **not a guarantee of Core Web Vitals on real devices**. Field INP requires representative real interaction data; the test measures typing-to-result latency as a repeatable proxy. LCP/CLS should be measured against a production build on representative devices before release. The approved hero artwork remains unchanged and is the largest asset; responsive AVIF/WebP variants would be a separate asset pass.

Current checks: no horizontal overflow on the five pages at 320/390/768/1024/1440 px; no runtime errors or failed responses; typed results update under 200 ms locally. Screenshot comparison uses exact computed styles/geometry and a small rasterization tolerance for browser image decoding. The report records observed results rather than promising zero blocking or layout shifts.
