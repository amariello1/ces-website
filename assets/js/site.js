/* CES — motion & interaction.
   Everything here degrades to a working page if JS never runs. */
(function () {
  'use strict';

  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- header: hairline appears once you leave the top ---------- */
  var hdr = document.querySelector('.hdr');
  if (hdr) {
    var onScroll = function () {
      hdr.classList.toggle('is-stuck', window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- mobile nav ---------- */
  var burger = document.querySelector('.burger');
  var mnav = document.querySelector('.mnav');
  if (burger && mnav) {
    burger.addEventListener('click', function () {
      var open = burger.getAttribute('aria-expanded') === 'true';
      burger.setAttribute('aria-expanded', String(!open));
      mnav.classList.toggle('is-open', !open);
      document.documentElement.classList.toggle('mnav-open', !open);
      document.documentElement.style.overflow = !open ? 'hidden' : '';
      document.dispatchEvent(new Event('ces:mnav'));
    });
    mnav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        burger.setAttribute('aria-expanded', 'false');
        mnav.classList.remove('is-open');
        document.documentElement.classList.remove('mnav-open');
        document.documentElement.style.overflow = '';
        document.dispatchEvent(new Event('ces:mnav'));
      }
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && mnav.classList.contains('is-open')) burger.click();
    });
  }


  /* ---------- nav dropdowns: keyboard + tap on touch ---------- */
  document.querySelectorAll('.nav__group').forEach(function (grp) {
    var top = grp.querySelector('.nav__top');
    var menu = grp.querySelector('.nav__menu');
    if (!top || !menu) return;

    // touch/click on the parent opens the menu instead of navigating,
    // but only on coarse pointers (real phones/tablets); mouse users get hover + click-through
    top.addEventListener('click', function (e) {
      if (window.matchMedia('(hover: none)').matches) {
        var open = grp.classList.contains('is-open');
        document.querySelectorAll('.nav__group.is-open').forEach(function (g) { g.classList.remove('is-open'); });
        if (!open) { grp.classList.add('is-open'); e.preventDefault(); }
      }
    });
    top.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        var first = menu.querySelector('a');
        if (first) {
          e.preventDefault();
          grp.classList.add('is-open');
          top.setAttribute('aria-expanded', 'true');
          requestAnimationFrame(function () { first.focus(); });
        }
      }
    });
    grp.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { grp.classList.remove('is-open'); top.focus(); }
    });
  });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.nav__group')) {
      document.querySelectorAll('.nav__group.is-open').forEach(function (g) { g.classList.remove('is-open'); });
    }
  });

  /* ---------- scroll reveal ---------- */
  var rv = document.querySelectorAll('[data-rv]');
  if (!('IntersectionObserver' in window) || calm) {
    rv.forEach(function (el) { el.classList.add('rv-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('rv-in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.1 });
    rv.forEach(function (el) { io.observe(el); });
  }

  /* ---------- count up ---------- */
  var nums = document.querySelectorAll('[data-count]');
  if (nums.length) {
    var run = function (el) {
      var target = parseFloat(el.getAttribute('data-count'));
      var suffix = el.getAttribute('data-suffix') || '';
      var prefix = el.getAttribute('data-prefix') || '';
      if (calm) { el.textContent = prefix + target + suffix; return; }
      var t0 = null, dur = 1400;
      var step = function (t) {
        if (!t0) t0 = t;
        var p = Math.min((t - t0) / dur, 1);
        var eased = 1 - Math.pow(1 - p, 3);
        el.textContent = prefix + Math.round(target * eased) + suffix;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if ('IntersectionObserver' in window) {
      var io2 = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { run(en.target); io2.unobserve(en.target); }
        });
      }, { threshold: 0.6 });
      nums.forEach(function (n) { io2.observe(n); });
    } else {
      nums.forEach(run);
    }
  }

  /* ---------- hero parallax: the two photos drift apart a little ---------- */
  var stack = document.querySelector('[data-parallax]');
  if (stack && !calm && window.matchMedia('(min-width: 881px)').matches) {
    var main = stack.querySelector('.stack__main');
    var sub = stack.querySelector('.stack__sub');
    var ticking = false;
    var move = function () {
      var y = window.scrollY;
      if (y < 900) {
        if (main) main.style.transform = 'translate3d(0,' + (y * -0.035) + 'px,0)';
        if (sub) sub.style.transform = 'translate3d(0,' + (y * 0.055) + 'px,0)';
      }
      ticking = false;
    };
    window.addEventListener('scroll', function () {
      if (!ticking) { requestAnimationFrame(move); ticking = true; }
    }, { passive: true });
  }

  /* ---------- marquee: duplicate the group so the loop is seamless ---------- */
  document.querySelectorAll('.marquee__track').forEach(function (track) {
    var grp = track.querySelector('.marquee__grp');
    if (grp) track.appendChild(grp.cloneNode(true));
  });


  /* ---------- Instagram: hydrate the grid from Behold's JSON feed ----------
     Progressive enhancement. If no feed id is set, or the fetch fails, the
     server-rendered curated tiles stay exactly as they are. */
  document.querySelectorAll('[data-ig-grid]').forEach(function (grid) {
    var feedId = grid.getAttribute('data-ig-feed');
    if (!feedId) return;                       // not connected yet — keep fallback
    var count = parseInt(grid.getAttribute('data-ig-count'), 10) || 12;

    fetch('https://feeds.behold.so/' + feedId)
      .then(function (r) { if (!r.ok) throw new Error('feed ' + r.status); return r.json(); })
      .then(function (data) {
        var posts = (data && (data.posts || data)) || [];
        if (!Array.isArray(posts) || !posts.length) return;   // keep fallback

        var frag = document.createDocumentFragment();
        posts.slice(0, count).forEach(function (p) {
          var permalink = p.permalink || p.link || 'https://www.instagram.com/cesmaine/';
          var img = p.sizes && p.sizes.medium && p.sizes.medium.mediaUrl
                    ? p.sizes.medium.mediaUrl
                    : (p.mediaUrl || p.thumbnailUrl || p.image);
          if (!img) return;
          var caption = (p.prunedCaption || p.caption || 'CES on Instagram')
                          .toString().slice(0, 120);

          var a = document.createElement('a');
          a.className = 'ig__tile';
          a.href = permalink;
          a.target = '_blank';
          a.rel = 'noopener';
          a.setAttribute('aria-label', 'Instagram post: ' + caption);

          var im = document.createElement('img');
          im.src = img;
          im.alt = caption;
          im.loading = 'lazy';

          var glyph = document.createElement('span');
          glyph.className = 'ig__glyph';
          glyph.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></svg>';

          var cap = document.createElement('span');
          cap.className = 'ig__cap';
          cap.textContent = caption;

          a.appendChild(im);
          a.appendChild(glyph);
          a.appendChild(cap);
          frag.appendChild(a);
        });

        if (frag.childNodes.length) {
          grid.innerHTML = '';
          grid.appendChild(frag);
          var note = grid.parentNode.querySelector('[data-ig-note]');
          if (note) note.hidden = false;
        }
      })
      .catch(function () { /* network/feed error — curated fallback stays */ });
  });


  /* ---------- video story modal ---------- */
  (function () {
    var modal = document.getElementById('vmodal');
    if (!modal) return;
    var player = document.getElementById('vplayer');
    var capName = document.getElementById('vcap-name');
    var capRole = document.getElementById('vcap-role');
    var lastFocus = null;

    function open(btn) {
      lastFocus = btn;
      var src = btn.getAttribute('data-video');
      player.src = src;
      capName.textContent = btn.getAttribute('data-name') || '';
      capRole.textContent = btn.getAttribute('data-role') || '';
      modal.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      var closeBtn = modal.querySelector('.vmodal__close');
      if (closeBtn) closeBtn.focus();
      // try to play; ignore autoplay rejection
      var p = player.play();
      if (p && p.catch) p.catch(function () {});
    }
    function close() {
      player.pause();
      player.removeAttribute('src');
      player.load();
      modal.hidden = true;
      document.documentElement.style.overflow = '';
      if (lastFocus) lastFocus.focus();
    }

    document.querySelectorAll('.vid--play').forEach(function (btn) {
      btn.addEventListener('click', function () { open(btn); });
    });
    modal.querySelectorAll('[data-vclose]').forEach(function (el) {
      el.addEventListener('click', close);
    });
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) close();
    });
  })();


  /* ---------- Shopify: live product grid + cart ----------
     Progressive enhancement. postbuild.py puts the store domain, the public
     Storefront API token and the collection handles on [data-shop-grid].
     With no token the curated fallback stays and this does nothing.
     With a token we read products straight from Shopify, render them in the
     site's own card design with CES badges, and keep a cart here on the page.
     Only payment happens on Shopify (checkoutUrl). */
  (function () {
    var mount = document.querySelector('[data-shop-grid]');
    if (!mount) return;
    var domain = mount.getAttribute('data-shop-domain');
    var token = mount.getAttribute('data-shop-token');
    if (!domain || !token) return;  // not connected: fallback stays

    var version = mount.getAttribute('data-shop-version') || '2026-07';
    var handles = (mount.getAttribute('data-shop-collections') || '').split(',').filter(Boolean);
    var youthHandle = mount.getAttribute('data-shop-youth') || '';
    var shopUrl = (mount.getAttribute('data-shop-url') || ('https://' + domain + '/')).replace(/\/?$/, '/');
    var live = document.querySelector('[data-shop-live]');
    var chipsEl = document.querySelector('[data-shop-chips]');
    var countEl = document.querySelector('[data-shop-count]');
    var fallback = document.querySelector('[data-shop-fallback]');
    var liveNote = document.querySelector('[data-shop-note]');
    var fbNote = document.querySelector('[data-shop-fallback-note]');
    var endpoint = 'https://' + domain + '/api/' + version + '/graphql.json';
    var CART_KEY = 'ces-cart-id';

    var BADGES = [
      ['youth', 'Youth-Made'], ['grown', 'Grown at CES'], ['maine', 'Maine-Made'],
      ['sourced', 'Ethically Sourced'], ['fair', 'Fair Trade Certified'],
      ['merch', 'CES Merch'], ['reclaimed', 'Recycled & Reclaimed']
    ];
    // Badge assignments made from product descriptions (21 Oct 2026). Same list as the Shopify theme
    // (snippets/ces-badge-map.liquid). Works alongside badge-xxx tags.
    var BADGE_MAP = {"reclaimed":["icons-series-dog-paw","icon-series-dragonfly","artisan-series-round","dte-pottery-heart-dish","dte-pottery-candle-holder","icon-series-pine-tree","icon-dish-mushroom","icon-series-moose","icon-dish-heart","dish-candle-holder-dragonfly","dish-candle-holder-loon","icon-dish-bumblebee","icon-series-bear-claw","icon-series-black-bear","icon-series-maple-leaf","dte-pottery-little-dish","this-way-to-the-lake-sign-copy","roll-my-eyes-what-a-hoot-card","heart-once-owned-sympathy-card","apple-a-day-get-well-card","three-wise-women-holiday-card","life-beautifully-lived-sympathy-card","sit-stay-heal-get-well-card","laughter-best-medicine-get-well-card","dreaming-of-white-holiday-card","mere-sense-of-living-holiday-card","naughty-list-holiday-card","christmahanakwanzika-holiday-card","north-pole-back-holiday-card","buy-my-own-gifts-holiday-card","my-wish-for-you-holiday-card","whole-heart-anniversary-card","full-heart-thank-you-card","pick-and-ship-atlanta-glove","cashmere-hand-warmers-xoxo","cashmere-hand-warmers-f-ck-cancer","cashmere-hand-warmers-skull","cashmere-hand-warmers-vine","cashmere-hand-warmers-f-ck","cashmere-hand-warmers-cat","cashmere-hand-warmers-bee-flower","cashmere-hand-warmers-yellow-flower","cashmere-hand-warmers-mushroom","cashmere-hand-warmers-love","greeting-card-happy-anniversary-nine-lives","hooray-sparkler-congratulations-card","adirondack-chair-retirement-card","sorry-cats-pet-sympathy-card","champagne-congratulations-card","thank-you-for-making-a-difference-goodbye-card","lawn-chair-retirement-card","sorry-dogs-pet-sympathy-card","champagne-toast-to-you-congratulations-card","raccoon-with-sparklers-new-job-congratulations-card","mojito-beach-chair-retirement-card","lily-of-the-valley-bouquet-wedding-card","greeting-card-destined-for-greatness-graduation","floral-happy-wedding-day-card","queen-for-one-day-birthday-card","ralph-waldo-emerson-quote-graduation-card","girl-should-be-quote-graduation-card","hero-dad-birthday-card","floral-anniversary-card","super-mom-birthday-card","number-twenty-first-21st-birthday-card","floral-birthday-mom-card","lost-count-birthday-card","wedding-cake-wedding-card","worlds-best-grandma-birthday-card","toni-morrison-quote-encourage-congratulations-card","worlds-best-grandpa-birthday-card","mark-twain-quote-graduation-card","julia-child-best-people-quote-card","number-eighteenth-18th-birthday-card","f-scott-fitzgerald-understatement-quote-anniversary-card","number-30-thirtieth-birthday-card","ice-pack-dog-pawsitively-get-well-card","happy-wedding-day-green-floral-wedding-card","mahatma-gandhi-quote-graduation-card","number-90-ninetieth-birthday-card","king-for-one-day-birthday-card","lily-of-the-valley-sympathy-card","super-proud-owl-graduation-card","ernest-hemingway-be-together-quote-anniversary-card","rocket-birthday-card","stars-in-the-sky-proverb-sympathy-card","number-40-fortieth-birthday-card","healing-crystals-get-well-support-card","this-is-huge-graduation-card","trophy-husband-of-all-husbands-birthday-card","number-80-eightieth-birthday-card","stellar-birthday-card","maya-angelou-great-soul-quote-sympathy-card","old-school-mix-tape-birthday-card","sweet-sixteen-16th-birthday-card","happy-first-birthday-boy-teal-card","happy-first-birthday-girl-pink-card","number-70-seventieth-birthday-card","number-sixteen-16th-birthday-card-teal","number-60-sixtieth-birthday-card","recuperating-black-cat-get-well-card","happy-couple-floral-wedding-engagement-card","toni-morrison-quote-sympathy-card","yellowstone-quill-bullet-earrings","curly-driftwood-angel","recycled-pine-wood-tea-light-candle-tray-6-candles-21-x-3-x-2","being-different-isnt-a-bad-thing-j-k-rowling-handmade-paper-print","handmade-paper-print-she-was-beautiful-12-x16","what-do-you-want-its-a-wonderful-life-handmade-paper","bookmark-mushroom","patch-rainbow-pride-flag","patch-maine-1901-flag","toy-recycled-aluminum-airplane","toy-recycled-aluminum-volkswagen-van","toy-recycled-aluminum-volkswagen-bug","toy-recycled-aluminum","bracelet-flip-flop-bangles","blown-glass-heart-cobalt-blue-small","blown-glass-heart-cobalt-blue-medium","pendleton-sunglasses-coby-navy-crystal-oxbow","pendleton-sunglasses-coby-grey-crystal-oxbow","pendleton-sunglasses-kegon-orange-crystal","pendleton-sunglasses-gabe-black-chief-joseph","pendleton-sunglasses-gabe-grey-crystal-oxbow","pendleton-sunglasses-rylahn-grey-crystal-papago","pendleton-sunglasses-rylahn-teal-crystal-nehalem","pendleton-sunglasses-rylahn-brown-crystal-mission-trail","charcuterie-cheese-spatula","salvaged-teak-root-oval-rustic-bowls-hand-carved-large","small-live-edge-salvaged-teak-bowl-hand-carved-wood-bowl-single-bowl","salvaged-teak-root-oval-rustic-bowls-hand-carved-medium","large-live-edge-salvaged-teak-bowl-hand-carved-wood-bowl","rectangle-bowl-medium","kalalou-rug-sea-grass-sm","kalalou-rug-sea-grass-lg","lou-xbody-bag-kitty-r-bl","geotoys-6-geopuzzles","sb-bag-canvas-eco","reclaimed-canvas-tote-bag"],"maine":["mims-amazing-magic-1-oz","wall-art-clearwater-lake","wall-art-titcomb-mountain","pillow-embroidered-balsam-maine-map","wildlife-mini-travel-cribbage-board-custom-pegs-set","maine-mini-travel-cribbage-board-set-custom-pegs-select-best-pegs-for-us","paine-pillow-various"],"sourced":["tall-cauldron-with-lid-1","blown-glass-heart-cobalt-blue-medium","silver-8-figure-toe-ring","leather-round-trays"],"youth":["ghost-mini-figures-copy","ghost-mini-figures","candle-holder-lg-witches-legs-with-stocking-and-black-shoes-copy","candle-holder-witches-legs-with-stocking-and-black-shoes-copy","candle-holder-witches-legs-with-stocking-and-black-shoes","3d-five-valve-stems-storm-trooper","3d-four-valve-stems-storm-trooper","fidget-ring-red-beads","sun-sparkles-ces-changemaker","jazz-eucalyptus-aroma-stones","jazz-cozy-cabin","jazz-lemon","sword-thru-finger-trick-toy","bau-bun-figet","fidget-shifter","cosmic-ray","maine-magnets","makerspace-ornaments","bat-earrings-ces","ces-changemaker-sand-dollar","makerspace-leather-me-earring","rubber-chicken-earrings","right-handcrafted-earrings","digital-puppet-bookmarks-fish-bowl","digital-puppet-bookmarks-butterfly-music","digital-puppet-bookmarks-crazy-smiles","digital-puppet-bookmarks-greaser-floor-sign","fidget-ring-white-bead","calm-down-tools","f22-raptor-3d-printed-copy","phonetic-alphabet-card","morse-code-card","bou-bun-fidget-copy","gear-spinner","vortex-fidget","the-disappearing-coin","phonetic-alphabet-card-copy","helicopter-spinner-copy","blue-angels-display-copy","blue-angels-display","resin-deer-design","resin-sterling-silver-earrings","resin-sterling-silver-necklace","earrings-pride-collection","earrings-wooden-and-clay-layla","earrings-shells-layla","earrings-leather-layla","earrings-ladybugs","earrings-farm-animals"]};
    var LABEL = {};
    BADGES.forEach(function (b) { LABEL[b[0]] = b[1]; });

    function esc(str) {
      return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function money(m) {
      if (!m) return '';
      var n = parseFloat(m.amount);
      try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: m.currencyCode || 'USD' }).format(n); }
      catch (e) { return '$' + n.toFixed(2); }
    }
    // Youth-made sellers are entered in Shopify with a leading "*" (e.g. "*Digital Puppet").
    // Strip it for display.
    function cleanTitle(t) { return String(t || '').replace(/^\*\s*/, ''); }

    function gql(query, variables) {
      return fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': token },
        body: JSON.stringify({ query: query, variables: variables || {} })
      }).then(function (r) {
        if (!r.ok) throw new Error('Shopify ' + r.status);
        return r.json();
      }).then(function (j) {
        if (j.errors && j.errors.length) throw new Error(j.errors.map(function (e) { return e.message; }).join('; '));
        return j.data;
      });
    }

    /* ---- products ---- */
    function productQuery(withTags) {
      return 'query($handle:String!){collection(handle:$handle){handle title products(first:60, sortKey:BEST_SELLING){nodes{' +
        'id title handle vendor availableForSale isGiftCard ' + (withTags ? 'tags ' : '') +
        'priceRange{minVariantPrice{amount currencyCode}} ' +
        'featuredImage{url(transform:{maxWidth:640, maxHeight:640}) altText} ' +
        'variants(first:25){nodes{id title availableForSale price{amount currencyCode}}}' +
        '}}}}';
    }
    function loadCollection(handle, withTags) {
      return gql(productQuery(withTags), { handle: handle }).then(function (d) { return d.collection; });
    }
    function loadAll(withTags) {
      return Promise.all(handles.map(function (h) { return loadCollection(h, withTags); }));
    }

    function badgesFor(p, collHandle) {
      var tags = (p.tags || []).map(function (t) { return String(t).toLowerCase(); });
      var out = [];
      BADGES.forEach(function (b) {
        var on = tags.indexOf('badge-' + b[0]) !== -1;
        if (BADGE_MAP[b[0]] && BADGE_MAP[b[0]].indexOf(p.handle) !== -1) on = true;
        if (b[0] === 'youth' && youthHandle && collHandle === youthHandle && !p.isGiftCard) on = true;
        if (on && out.length < 2) out.push(b[0]);
      });
      return out;
    }

    var products = [];   // flattened, de-duplicated
    function collect(collections) {
      var seen = {};
      collections.forEach(function (c) {
        if (!c) return;
        c.products.nodes.forEach(function (p) {
          var b = badgesFor(p, c.handle);
          if (seen[p.id]) {  // product in two collections: merge badges
            b.forEach(function (x) { if (seen[p.id].badges.indexOf(x) === -1 && seen[p.id].badges.length < 2) seen[p.id].badges.push(x); });
            return;
          }
          p.badges = b;
          seen[p.id] = p;
          products.push(p);
        });
      });
    }

    // Same order as the Shopify theme: first in-stock product from each maker (Vendor),
    // then the second from each, and so on. Sold-out items go last.
    function mixByMaker(list) {
      var groups = {}, order = [], sold = [];
      list.forEach(function (p) {
        if (!p.availableForSale) { sold.push(p); return; }
        var v = p.vendor || '';
        if (!groups[v]) { groups[v] = []; order.push(v); }
        groups[v].push(p);
      });
      var out = [], more = true;
      for (var i = 0; more; i++) {
        more = false;
        order.forEach(function (v) { if (groups[v][i]) { out.push(groups[v][i]); more = true; } });
      }
      return out.concat(sold);
    }

    function cardHTML(p) {
      var title = cleanTitle(p.title);
      var url = shopUrl + 'products/' + encodeURIComponent(p.handle);
      var variants = p.variants.nodes;
      var multi = variants.length > 1;
      var img = p.featuredImage
        ? '<img src="' + esc(p.featuredImage.url) + '" alt="' + esc(p.featuredImage.altText || title) + '" loading="lazy" width="640" height="640">'
        : '<span class="prod__noimg" aria-hidden="true">CES</span>';
      var seals = p.badges.map(function (b) { return '<img src="assets/img/seals/ces-seal-' + b + '.svg" alt="' + LABEL[b] + '" width="64" height="64" loading="lazy">'; }).join('');
      var picker = '';
      if (multi) {
        picker = '<label class="prod__opt"><span class="sr-only">Option for ' + esc(title) + '</span><select data-variant>' +
          variants.map(function (v) {
            return '<option value="' + esc(v.id) + '"' + (v.availableForSale ? '' : ' disabled') + '>' + esc(v.title) + (v.availableForSale ? '' : ' (sold out)') + '</option>';
          }).join('') + '</select></label>';
      }
      var firstAvail = variants.filter(function (v) { return v.availableForSale; })[0];
      var btn = p.availableForSale && firstAvail
        ? '<button class="btn btn--buoy btn--sm prod__btn" type="button" data-add="' + esc(firstAvail.id) + '">Add to cart</button>'
        : '<span class="prod__sold">Sold out</span>';
      return '<article class="prod" data-badges="' + p.badges.join(' ') + '">' +
        '<a class="prod__media" href="' + esc(url) + '" target="_blank" rel="noopener" aria-label="' + esc(title) + ', details on the CES store">' + img + (seals ? '<span class="sseals">' + seals + '</span>' : '') + '</a>' +
        '<div class="prod__body">' +
          '<h3 class="prod__t">' + esc(title) + '</h3>' +
          '<span class="prod__price">' + (multi ? 'From ' : '') + money(p.priceRange.minVariantPrice) + '</span>' +
          picker + btn +
        '</div></article>';
    }

    var activeFilter = 'all';
    function applyFilter() {
      var cards = mount.querySelectorAll('.prod');
      var n = 0;
      cards.forEach(function (c) {
        var show = activeFilter === 'all' || (' ' + c.getAttribute('data-badges') + ' ').indexOf(' ' + activeFilter + ' ') !== -1;
        c.hidden = !show;
        if (show) n++;
      });
      if (countEl) countEl.textContent = n + (n === 1 ? ' product' : ' products');
      if (chipsEl) chipsEl.querySelectorAll('.gfilter').forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-filter') === activeFilter ? 'true' : 'false');
      });
    }
    function renderChips() {
      if (!chipsEl) return;
      var present = {};
      products.forEach(function (p) { p.badges.forEach(function (b) { present[b] = (present[b] || 0) + 1; }); });
      var keys = BADGES.map(function (b) { return b[0]; }).filter(function (k) { return present[k]; });
      // Only worth showing when there's something to choose between.
      if (keys.length < 2) { chipsEl.hidden = true; return; }
      chipsEl.innerHTML = '<button class="gfilter" type="button" data-filter="all" aria-pressed="true">All</button>' +
        keys.map(function (k) { return '<button class="gfilter gfilter--seal" type="button" data-filter="' + k + '" aria-pressed="false"><img src="assets/img/seals/ces-seal-' + k + '.svg" alt="" width="22" height="22">' + LABEL[k] + '</button>'; }).join('');
      chipsEl.hidden = false;
      chipsEl.addEventListener('click', function (e) {
        var b = e.target.closest('.gfilter');
        if (!b) return;
        activeFilter = b.getAttribute('data-filter');
        applyFilter();
      });
    }

    function render() {
      mount.innerHTML = products.map(cardHTML).join('');
      renderChips();
      applyFilter();
      live.hidden = false;
      if (fallback) fallback.hidden = true;
      if (liveNote) liveNote.hidden = false;
      if (fbNote) fbNote.hidden = true;
    }

    mount.addEventListener('change', function (e) {
      var sel = e.target.closest('select[data-variant]');
      if (!sel) return;
      var btn = sel.closest('.prod').querySelector('[data-add]');
      if (btn) btn.setAttribute('data-add', sel.value);
    });
    mount.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-add]');
      if (!btn) return;
      btn.disabled = true;
      var label = btn.textContent;
      btn.textContent = 'Adding…';
      addLine(btn.getAttribute('data-add')).then(function () {
        btn.textContent = 'Added';
        openCart();
        setTimeout(function () { btn.textContent = label; btn.disabled = false; }, 1400);
      }).catch(function () {
        btn.textContent = 'Try again';
        btn.disabled = false;
      });
    });

    /* ---- cart (Storefront Cart API) ---- */
    var CART_FIELDS = 'id checkoutUrl totalQuantity cost{subtotalAmount{amount currencyCode}} ' +
      'lines(first:50){nodes{id quantity merchandise{... on ProductVariant{id title ' +
      'image{url(transform:{maxWidth:160, maxHeight:160}) altText} price{amount currencyCode} product{title}}}}}';
    var cart = null;

    function store(id) { try { if (id) localStorage.setItem(CART_KEY, id); else localStorage.removeItem(CART_KEY); } catch (e) {} }
    function stored() { try { return localStorage.getItem(CART_KEY); } catch (e) { return null; } }

    function setCart(c) { cart = c; store(c ? c.id : null); renderCart(); }

    function restoreCart() {
      var id = stored();
      if (!id) return Promise.resolve();
      return gql('query($id:ID!){cart(id:$id){' + CART_FIELDS + '}}', { id: id })
        .then(function (d) { setCart(d.cart || null); })
        .catch(function () { setCart(null); });
    }
    function addLine(variantId) {
      var lines = [{ merchandiseId: variantId, quantity: 1 }];
      var op = cart
        ? gql('mutation($id:ID!,$lines:[CartLineInput!]!){cartLinesAdd(cartId:$id,lines:$lines){cart{' + CART_FIELDS + '} userErrors{message}}}', { id: cart.id, lines: lines })
            .then(function (d) { return d.cartLinesAdd; })
        : gql('mutation($lines:[CartLineInput!]!){cartCreate(input:{lines:$lines}){cart{' + CART_FIELDS + '} userErrors{message}}}', { lines: lines })
            .then(function (d) { return d.cartCreate; });
      return op.then(function (r) {
        if (r.userErrors && r.userErrors.length) throw new Error(r.userErrors[0].message);
        setCart(r.cart);
      });
    }
    function updateLine(lineId, qty) {
      return gql('mutation($id:ID!,$lines:[CartLineUpdateInput!]!){cartLinesUpdate(cartId:$id,lines:$lines){cart{' + CART_FIELDS + '} userErrors{message}}}',
        { id: cart.id, lines: [{ id: lineId, quantity: qty }] })
        .then(function (d) { setCart(d.cartLinesUpdate.cart); });
    }

    // Cart UI: a floating button + slide-in panel, built once.
    var ui = document.createElement('div');
    ui.className = 'scart';
    ui.innerHTML =
      '<button class="scart__fab" type="button" aria-label="Open cart" data-cart-open hidden>' +
        '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6h15l-1.5 9h-12z"/><path d="M6 6 5 2H2"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/></svg>' +
        '<span>Cart</span><b data-cart-count>0</b></button>' +
      '<div class="scart__scrim" data-cart-close hidden></div>' +
      '<aside class="scart__panel" role="dialog" aria-modal="true" aria-label="Your cart" hidden>' +
        '<div class="scart__head"><h2>Your cart</h2><button type="button" class="scart__x" data-cart-close aria-label="Close cart">&times;</button></div>' +
        '<ul class="scart__lines" data-cart-lines></ul>' +
        '<div class="scart__foot">' +
          '<div class="scart__sub"><span>Subtotal</span><b data-cart-sub>$0.00</b></div>' +
          '<p class="scart__fine">Checkout is on Shopify\'s secure page. Choose Pickup there for free pickup at 156 Main Street, Farmington.</p>' +
          '<a class="btn btn--buoy scart__go" data-cart-checkout href="#">Check out securely</a>' +
        '</div>' +
      '</aside>';
    document.body.appendChild(ui);
    var fab = ui.querySelector('.scart__fab');
    var panel = ui.querySelector('.scart__panel');
    var scrim = ui.querySelector('.scart__scrim');

    function openCart() { panel.hidden = false; scrim.hidden = false; document.documentElement.classList.add('scart-open'); panel.querySelector('.scart__x').focus(); }
    function closeCart() { panel.hidden = true; scrim.hidden = true; document.documentElement.classList.remove('scart-open'); }
    ui.addEventListener('click', function (e) {
      if (e.target.closest('[data-cart-open]')) openCart();
      else if (e.target.closest('[data-cart-close]')) closeCart();
      var q = e.target.closest('[data-qty]');
      if (q && cart) {
        q.disabled = true;
        updateLine(q.getAttribute('data-line'), parseInt(q.getAttribute('data-qty'), 10)).catch(function () { q.disabled = false; });
      }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) closeCart(); });

    function renderCart() {
      var n = cart ? cart.totalQuantity : 0;
      ui.querySelector('[data-cart-count]').textContent = n;
      fab.hidden = n === 0;
      var lines = cart ? cart.lines.nodes : [];
      ui.querySelector('[data-cart-lines]').innerHTML = lines.length ? lines.map(function (l) {
        var m = l.merchandise || {};
        var name = cleanTitle(m.product ? m.product.title : '');
        var opt = m.title && m.title !== 'Default Title' ? '<small>' + esc(m.title) + '</small>' : '';
        var img = m.image ? '<img src="' + esc(m.image.url) + '" alt="" width="64" height="64">' : '<span class="scart__noimg"></span>';
        return '<li>' + img + '<div class="scart__info"><b>' + esc(name) + '</b>' + opt +
          '<span class="scart__qty"><button type="button" data-line="' + esc(l.id) + '" data-qty="' + (l.quantity - 1) + '" aria-label="One fewer">&minus;</button>' +
          '<span>' + l.quantity + '</span>' +
          '<button type="button" data-line="' + esc(l.id) + '" data-qty="' + (l.quantity + 1) + '" aria-label="One more">+</button></span></div>' +
          '<span class="scart__price">' + money(m.price) + '</span></li>';
      }).join('') : '<li class="scart__empty">Your cart is empty.</li>';
      ui.querySelector('[data-cart-sub]').textContent = cart ? money(cart.cost.subtotalAmount) : '$0.00';
      var go = ui.querySelector('[data-cart-checkout]');
      go.href = cart && n ? cart.checkoutUrl : '#';
      go.classList.toggle('is-off', !(cart && n));
    }
    renderCart();

    /* ---- go ---- */
    if (!handles.length) return;
    loadAll(true)
      .catch(function (err) {
        // Token without the "read product tags" permission: retry without tags
        // (badges then come only from the youth collection).
        if (/tags|access denied/i.test(String(err && err.message))) return loadAll(false);
        throw err;
      })
      .then(function (cols) {
        collect(cols);
        products = mixByMaker(products);
        if (!products.length) return;   // nothing published to this channel: keep fallback
        render();
        return restoreCart();
      })
      .catch(function () { /* API unreachable: leave the curated fallback as-is */ });
  })();


  /* ---------- press archive filter ---------- */
  (function () {
    var list = document.querySelector('[data-press-list]');
    if (!list) return;
    var filters = document.querySelectorAll('.pfilter');
    var rows = list.querySelectorAll('.prow');
    filters.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cat = btn.getAttribute('data-filter');
        filters.forEach(function (f) { f.setAttribute('aria-pressed', f === btn ? 'true' : 'false'); });
        rows.forEach(function (row) {
          var show = (cat === 'All') || row.getAttribute('data-cat') === cat;
          row.hidden = !show;
        });
      });
    });
  })();


  /* ---------- gallery filter ---------- */
  (function () {
    var grid = document.querySelector('[data-gallery]');
    if (!grid) return;
    var filters = document.querySelectorAll('.gfilter');
    var tiles = grid.querySelectorAll('.gtile');
    filters.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cat = btn.getAttribute('data-filter');
        filters.forEach(function (f) { f.setAttribute('aria-pressed', f === btn ? 'true' : 'false'); });
        tiles.forEach(function (tile) {
          var show = (cat === 'All') || tile.getAttribute('data-cat') === cat;
          tile.hidden = !show;
        });
      });
    });
  })();


  /* ---------- Farmington film: autoplay muted on scroll ---------- */
  (function () {
    var iframe = document.querySelector('[data-film-autoplay]');
    if (!iframe) return;

    function boot(Player) {
      var player = new Player(iframe);
      player.setVolume(0);           // ensure muted (belt and suspenders)
      var playing = false;
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting && e.intersectionRatio >= 0.4) {
            if (!playing) { player.play().catch(function () {}); playing = true; }
          } else {
            if (playing) { player.pause().catch(function () {}); playing = false; }
          }
        });
      }, { threshold: [0, 0.4] });
      io.observe(iframe);
    }

    if (window.Vimeo && window.Vimeo.Player) {
      boot(window.Vimeo.Player);
    } else {
      var tag = document.createElement('script');
      tag.src = 'https://player.vimeo.com/api/player.js';
      tag.async = true;
      tag.onload = function () { if (window.Vimeo && window.Vimeo.Player) boot(window.Vimeo.Player); };
      document.head.appendChild(tag);
    }
  })();


  /* ---------- inline story video (homepage Rosie) ---------- */
  (function () {
    document.querySelectorAll('[data-inline-video]').forEach(function (wrap) {
      var video = wrap.querySelector('.story-vid__el');
      var cover = wrap.querySelector('.story-vid__cover');
      if (!video || !cover) return;
      cover.addEventListener('click', function () {
        wrap.classList.add('is-playing');
        var p = video.play();
        if (p && p.catch) p.catch(function () {});
      });
      // if the user pauses back to the very start, bring the cover back
      video.addEventListener('pause', function () {
        if (video.currentTime === 0 || video.ended) wrap.classList.remove('is-playing');
      });
      video.addEventListener('ended', function () {
        wrap.classList.remove('is-playing');
        video.currentTime = 0;
      });
    });
  })();


  /* ---------- floating Support CES button ----------
     Shows after the first screen. Steps aside when:
     - the mobile menu is open (the menu has its own Support button),
     - the footer or any other "Support CES"/donate button on the page is on screen,
     - on phones, while the reader is scrolling down (it comes back on scroll up or a pause). */
  (function () {
    var floater = document.querySelector('.floater');
    if (!floater || floater.classList.contains('floater--off')) return;
    var threshold = 320;
    var lastY = window.scrollY, goingDown = false, pauseT = null, inView = 0;
    var phone = window.matchMedia('(max-width: 749px)');
    function update() {
      var show = window.scrollY > threshold && inView === 0 &&
        !document.documentElement.classList.contains('mnav-open') &&
        !(phone.matches && goingDown);
      floater.classList.toggle('is-visible', show);
    }
    window.addEventListener('scroll', function () {
      var y = window.scrollY;
      if (Math.abs(y - lastY) > 6) { goingDown = y > lastY; lastY = y; }
      clearTimeout(pauseT);
      pauseT = setTimeout(function () { goingDown = false; update(); }, 900);
      update();
    }, { passive: true });
    if ('IntersectionObserver' in window) {
      var seen = new WeakMap();
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var was = seen.get(en.target) || false;
          if (en.isIntersecting !== was) { inView += en.isIntersecting ? 1 : -1; seen.set(en.target, en.isIntersecting); }
        });
        update();
      });
      var targets = Array.prototype.slice.call(document.querySelectorAll('main a[href="donate.html"], main a[href^="donate.html#"], footer, .site-footer'));
      targets.forEach(function (t) { if (!t.closest('.floater')) io.observe(t); });
    }
    document.addEventListener('ces:mnav', update);
    update();
  })();


  /* ---------- mail chooser: intercept mailto: clicks ---------- */
  (function () {
    var chooser = document.getElementById('mchooser');
    if (!chooser) return;
    var box = chooser.querySelector('.mchooser__box');
    var toast = chooser.querySelector('[data-mtoast]');
    var addrEl = chooser.querySelector('.mchooser__addr');
    var current = null; // { to, subject, body, originalHref }
    var lastFocused = null;

    function parseMailto(href) {
      // Accepts "mailto:foo@bar.com?subject=Hi&body=Hello"
      try {
        var u = new URL(href);
        var params = new URLSearchParams(u.search);
        return {
          to: decodeURIComponent(u.pathname || ''),
          subject: params.get('subject') || '',
          body: params.get('body') || '',
          originalHref: href
        };
      } catch (e) {
        return null;
      }
    }

    function open(mail, focusEl) {
      current = mail;
      lastFocused = focusEl;
      addrEl.textContent = mail.to;
      toast.hidden = true;
      chooser.hidden = false;
      document.body.classList.add('mchooser-open');
      // move focus into the modal
      var firstOpt = chooser.querySelector('.mchooser__opt');
      if (firstOpt) firstOpt.focus();
    }
    function close() {
      chooser.hidden = true;
      document.body.classList.remove('mchooser-open');
      current = null;
      if (lastFocused && lastFocused.focus) lastFocused.focus();
    }

    // Intercept clicks on any mailto: link, anywhere on the page
    document.addEventListener('click', function (e) {
      // only left-clicks, no modifier keys (let cmd/ctrl-click work normally)
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var link = e.target.closest('a[href^="mailto:"]');
      if (!link) return;
      var mail = parseMailto(link.getAttribute('href'));
      if (!mail) return;
      e.preventDefault();
      open(mail, link);
    });

    // Close on backdrop, close button, or Escape
    chooser.addEventListener('click', function (e) {
      if (e.target.matches('[data-mclose]') || e.target.closest('[data-mclose]')) close();
    });
    document.addEventListener('keydown', function (e) {
      if (chooser.hidden) return;
      if (e.key === 'Escape') close();
    });

    // Handle option picks
    chooser.addEventListener('click', function (e) {
      var opt = e.target.closest('.mchooser__opt');
      if (!opt || !current) return;
      var svc = opt.dataset.mservice;
      var to = encodeURIComponent(current.to);
      var subject = encodeURIComponent(current.subject);
      var body = encodeURIComponent(current.body);
      var url = null;
      if (svc === 'gmail') {
        url = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + to +
              '&su=' + subject + '&body=' + body;
      } else if (svc === 'outlook') {
        url = 'https://outlook.live.com/mail/deeplink/compose?to=' + to +
              '&subject=' + subject + '&body=' + body;
      } else if (svc === 'yahoo') {
        url = 'https://compose.mail.yahoo.com/?to=' + to +
              '&subject=' + subject + '&body=' + body;
      } else if (svc === 'default') {
        // fire the original mailto: — works if the user has a mail client configured
        window.location.href = current.originalHref;
        close();
        return;
      } else if (svc === 'copy') {
        // copy the email address to the clipboard, show toast, keep modal open
        var addr = current.to;
        var ok = false;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(addr).then(function () {
            toast.textContent = 'Copied: ' + addr;
            toast.hidden = false;
          }, function () {
            toast.textContent = 'Copy failed — the address is ' + addr;
            toast.hidden = false;
          });
        } else {
          // fallback for very old browsers
          var ta = document.createElement('textarea');
          ta.value = addr;
          document.body.appendChild(ta);
          ta.select();
          try { ok = document.execCommand('copy'); } catch (err) {}
          document.body.removeChild(ta);
          toast.textContent = ok ? ('Copied: ' + addr) : ('Copy failed — the address is ' + addr);
          toast.hidden = false;
        }
        return;
      }
      if (url) {
        window.open(url, '_blank', 'noopener');
        close();
      }
    });
  })();

  /* ---------- current year ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------- interactive gift calculator ---------- */
  (function () {
    var calc = document.querySelector('.gcalc');
    if (!calc) return;
    var range = calc.querySelector('.gcalc__range');
    var valEl = calc.querySelector('.gcalc__val');
    var perEl = calc.querySelector('.gcalc__per');
    var outEl = calc.querySelector('.gcalc__out');
    var noteEl = calc.querySelector('.gcalc__note');
    var btn = calc.querySelector('.gcalc__cta .btn');
    var tabs = calc.querySelectorAll('.gcalc__tab');
    var href = calc.getAttribute('data-give') || '#give-form';
    var mode = 'once';

    // Outcome bands keyed by the annual value of the gift. Copy matches the
    // donation tiers already on this page — no new claims.
    var bands = [
      { min: 0,    text: 'Supplies for a young maker to turn into inventory that sells.' },
      { min: 25,   text: 'Materials and stock that keep a young maker working and selling.' },
      { min: 75,   text: 'A skill-building workshop, from essential oils to CAD design.' },
      { min: 250,  text: 'A full season for one young person: materials, mentorship, safety, and a place in the program.' },
      { min: 1000, text: 'A whole cohort project, start to finish, for a group of young people.' }
    ];
    function bandFor(annual) {
      var b = bands[0];
      for (var i = 0; i < bands.length; i++) { if (annual >= bands[i].min) b = bands[i]; }
      return b.text;
    }
    function money(n) { return n.toLocaleString('en-US'); }

    function render() {
      var v = parseInt(range.value, 10);
      var annual = mode === 'monthly' ? v * 12 : v;
      valEl.textContent = money(v);
      perEl.textContent = mode === 'monthly' ? '/mo' : '';
      outEl.textContent = bandFor(annual);
      btn.textContent = '';
      btn.appendChild(document.createTextNode(
        mode === 'monthly' ? ('Give $' + money(v) + '/mo ') : ('Give $' + money(v) + ' ')));
      var arw = document.createElement('span'); arw.className = 'arw'; arw.setAttribute('aria-hidden', 'true');
      arw.innerHTML = '&rarr;'; btn.appendChild(arw);
      btn.setAttribute('href', href);
      noteEl.textContent = mode === 'monthly'
        ? ('That\u2019s $' + money(annual) + ' a year.')
        : '';
      // fill the track up to the thumb
      var pct = (v - range.min) / (range.max - range.min) * 100;
      range.style.setProperty('--fill', pct + '%');
    }

    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        tabs.forEach(function (x) { x.classList.remove('is-active'); x.setAttribute('aria-pressed', 'false'); });
        t.classList.add('is-active'); t.setAttribute('aria-pressed', 'true');
        mode = t.getAttribute('data-mode');
        render();
      });
    });
    range.addEventListener('input', render);
    render();
  })();

  /* ---------- gallery lightbox ---------- */
  (function () {
    var grid = document.querySelector('[data-gallery]');
    if (!grid) return;
    var tiles = Array.prototype.slice.call(grid.querySelectorAll('.gtile'));
    var imgs = tiles.map(function (t) { return t.querySelector('img'); });
    if (!imgs.some(Boolean)) return;

    var box = document.createElement('div');
    box.className = 'lbox'; box.hidden = true;
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Photo viewer');
    box.innerHTML =
      '<button class="lbox__close" type="button" aria-label="Close">\u00d7</button>' +
      '<button class="lbox__nav lbox__prev" type="button" aria-label="Previous photo">\u2039</button>' +
      '<figure class="lbox__fig"><img class="lbox__img" alt=""><figcaption class="lbox__cap"></figcaption></figure>' +
      '<button class="lbox__nav lbox__next" type="button" aria-label="Next photo">\u203a</button>';
    document.body.appendChild(box);
    var imgEl = box.querySelector('.lbox__img'), capEl = box.querySelector('.lbox__cap');
    var cur = 0, lastFocus = null;

    function visible() { var v = []; tiles.forEach(function (t, i) { if (!t.hidden && imgs[i]) v.push(i); }); return v; }
    function show(i) {
      var im = imgs[i]; if (!im) return;
      cur = i;
      imgEl.src = im.currentSrc || im.src; imgEl.alt = im.alt || '';
      capEl.textContent = tiles[i].getAttribute('data-cat') || im.alt || '';
    }
    function open(i) { lastFocus = document.activeElement; show(i); box.hidden = false; document.documentElement.style.overflow = 'hidden'; box.querySelector('.lbox__close').focus(); }
    function close() { box.hidden = true; document.documentElement.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
    function step(dir) { var v = visible(); if (!v.length) return; var p = v.indexOf(cur); if (p === -1) p = 0; show(v[(p + dir + v.length) % v.length]); }

    tiles.forEach(function (t, i) {
      var im = imgs[i]; if (!im) return;
      im.style.cursor = 'zoom-in';
      t.classList.add('gtile--zoom');
      im.addEventListener('click', function () { open(i); });
    });
    box.querySelector('.lbox__close').addEventListener('click', close);
    box.querySelector('.lbox__prev').addEventListener('click', function () { step(-1); });
    box.querySelector('.lbox__next').addEventListener('click', function () { step(1); });
    box.addEventListener('click', function (e) { if (e.target === box) close(); });
    document.addEventListener('keydown', function (e) {
      if (box.hidden) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    });
  })();
})();
