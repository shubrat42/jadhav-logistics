/* ==========================================================================
   Jadhav Logistics — shared site behaviour
   Vanilla JS: menu dialog, placeholder links, gallery filters + lightbox,
   project detail dialog, contact form validation, toast.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var $ = function (sel, root) { return (root || doc).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); };

  /* ---------- Toast ---------- */
  var toastEl = null;
  var toastTimer = 0;

  function toast(message) {
    if (!toastEl) {
      toastEl = doc.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      doc.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add('is-on');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('is-on');
    }, 3600);
  }

  /* ---------- Full-screen menu dialog ---------- */
  var menu = $('#site-menu');
  if (menu && typeof menu.showModal === 'function') {
    var openMenu = function () {
      if (!menu.open) {
        menu.showModal();
        doc.documentElement.classList.add('menu-open');
      }
    };
    var closeMenu = function () {
      if (menu.open) menu.close();
    };

    $$('[data-menu-open]').forEach(function (btn) {
      btn.addEventListener('click', openMenu);
    });
    $$('[data-menu-close]', menu).forEach(function (btn) {
      btn.addEventListener('click', closeMenu);
    });
    menu.addEventListener('click', function (e) {
      if (e.target === menu) closeMenu();
    });
    $$('.menu-list a, .menu-foot a, .menu-top a', menu).forEach(function (a) {
      a.addEventListener('click', function () {
        doc.documentElement.classList.remove('menu-open');
      });
    });
    menu.addEventListener('close', function () {
      doc.documentElement.classList.remove('menu-open');
    });
  }

  /* ---------- Placeholder links (social profiles) ---------- */
  doc.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-placeholder]') : null;
    if (!el) return;
    e.preventDefault();
    toast('Placeholder link: add the real ' + el.getAttribute('data-placeholder') + ' before launch.');
  });

  /* ---------- Gallery filters + lightbox ---------- */
  var lb = $('#lightbox');
  if (lb && typeof lb.showModal === 'function') {
    var items = $$('.gal-item');
    var filters = $$('.filter');
    var countEl = $('#gal-count');
    var lbImg = $('#lb-img');
    var lbTitle = $('#lb-title');
    var lbMeta = $('#lb-meta');
    var lbCount = $('#lb-count');
    var active = [];
    var index = 0;
    var lastTrigger = null;

    function updateCount() {
      if (!countEl) return;
      countEl.textContent = active.length + (active.length === 1 ? ' image' : ' images');
    }

    function applyFilter(filter) {
      active = [];
      items.forEach(function (item) {
        var show = filter === 'all' || item.getAttribute('data-cat') === filter;
        item.hidden = !show;
        item.classList.remove('is-in');
        if (show) {
          active.push(item);
          /* restart the short fade for the newly visible items */
          void item.offsetWidth;
          item.classList.add('is-in');
        }
      });
      filters.forEach(function (f) {
        f.setAttribute('aria-pressed', f.getAttribute('data-filter') === filter ? 'true' : 'false');
      });
      updateCount();
    }

    filters.forEach(function (f) {
      f.addEventListener('click', function () {
        applyFilter(f.getAttribute('data-filter') || 'all');
      });
    });

    function renderLightbox() {
      var item = active[index];
      if (!item) return;
      var btn = $('.gal-btn', item);
      var img = $('img', item);
      var title = $('.gal-cap strong', item);
      var cat = $('.gal-cap span', item);
      lbImg.src = img.getAttribute('data-full') || img.getAttribute('src');
      lbImg.alt = img.getAttribute('alt') || '';
      lbTitle.textContent = title ? title.textContent : '';
      lbMeta.textContent = cat ? cat.textContent + ' · Representative illustration' : '';
      lbCount.textContent = pad2(index + 1) + ' / ' + pad2(active.length);
    }

    function pad2(n) {
      return (n < 10 ? '0' : '') + n;
    }

    function openLightbox(item) {
      active = items.filter(function (i) { return !i.hidden; });
      index = Math.max(0, active.indexOf(item));
      lastTrigger = $('.gal-btn', item);
      renderLightbox();
      lb.showModal();
    }

    function step(dir) {
      if (!active.length) return;
      index = (index + dir + active.length) % active.length;
      renderLightbox();
    }

    items.forEach(function (item) {
      var btn = $('.gal-btn', item);
      if (!btn) return;
      btn.addEventListener('click', function () {
        openLightbox(item);
      });
    });

    $$('[data-lb-close]', lb).forEach(function (b) {
      b.addEventListener('click', function () { lb.close(); });
    });
    $$('[data-lb-prev]', lb).forEach(function (b) {
      b.addEventListener('click', function () { step(-1); });
    });
    $$('[data-lb-next]', lb).forEach(function (b) {
      b.addEventListener('click', function () { step(1); });
    });
    lb.addEventListener('click', function (e) {
      if (e.target === lb) lb.close();
    });
    lb.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    });
    lb.addEventListener('close', function () {
      if (lastTrigger && doc.contains(lastTrigger)) lastTrigger.focus();
    });

    /* start on "All" */
    var initial = $('.filter[aria-pressed="true"]');
    applyFilter(initial ? initial.getAttribute('data-filter') : 'all');
  }

  /* ---------- Project detail dialog (work page) ---------- */
  var PROJECTS = {
    'p-industrial': {
      cat: 'Industrial equipment',
      title: 'Machine lines moved to a new plant',
      img: 'assets/img/proj-industrial.webp',
      alt: 'A heavy production machine secured on a low-bed trailer outside a clean factory.',
      overview: [
        'This illustrative example covers a plant relocation in three stages: the smaller machines and tooling first, the main production line next, and the ancillary equipment last. Each stage is planned around the installation team so that unloading and positioning happen in the right order.',
        'Before the move, every item is weighed and measured, lifting points are marked and the trailer type is chosen per machine. On the day, the load is braced and strapped to a written securing plan, and condition notes are taken at both ends.'
      ],
      scope: [
        'Pre-move survey and load schedule',
        'Weight, dimension and lifting-point checks',
        'Trailer selection for each machine type',
        'Delivery sequencing to match the installation team'
      ],
      coord: [
        'Access checks at the old plant and the new site',
        'Loading and unloading supervision windows',
        'Condition checks and signed handovers at every stage'
      ]
    },
    'p-container': {
      cat: 'Container transportation',
      title: 'Container loads handed to road',
      img: 'assets/img/proj-container.webp',
      alt: 'A teal reach stacker lowering a navy container onto a black semi-truck trailer.',
      overview: [
        'In this sample project, import containers are collected from a terminal and delivered to a distribution centre on booked time slots. Container numbers, seals and condition are checked at collection and again at delivery, so any damage is recorded before the doors are opened.',
        'Slots are booked around the receiving dock, not the other way round. If a terminal release is delayed, the coordinator rebooks the slot and tells the warehouse before the truck is due.'
      ],
      scope: [
        'Collection from the terminal on booked slots',
        'Seal and condition checks at both ends',
        'Trailer matching for container size and weight',
        'Delivery slot booked with the receiving dock'
      ],
      coord: [
        'Release and document checks before dispatch',
        'Delay updates to the warehouse team',
        'Empty return or repositioning as a separate step'
      ]
    },
    'p-warehouse': {
      cat: 'Warehouse and distribution',
      title: 'Distribution hub with scheduled dispatch',
      img: 'assets/img/proj-warehouse.webp',
      alt: 'A distribution centre with loading bays and black trucks docked beside staged pallets.',
      overview: [
        'This sample operation combines receiving, storage and daily dispatch for a mixed stock profile. Inbound loads are counted and checked on arrival, stock is put away by turnover and handling need, and orders are picked, packed and staged for set departure times.',
        'Dispatch slots are matched to vehicle capacity and route order so that freight is loaded once, in the right sequence, and leaves without waiting at the bay.'
      ],
      scope: [
        'Receiving, counting and condition checks',
        'Put-away and stock location records',
        'Pick, pack and labelling for dispatch',
        'Daily dispatch schedule matched to routes'
      ],
      coord: [
        'Dock booking for inbound and outbound vehicles',
        'Stock records updated at every movement',
        'Handover from warehouse team to driver'
      ]
    },
    'p-commercial': {
      cat: 'Commercial freight',
      title: 'Weekly freight for a growing distributor',
      img: 'assets/img/proj-commercial.webp',
      alt: 'A row of black box trucks and semi-trucks lined up at a freight depot in morning light.',
      overview: [
        'This illustrative lane shows a recurring part truckload service for a distributor whose volumes sit between a pallet and a full trailer. Smaller consignments are combined into scheduled weekly departures, with each shipment labelled, separated and accounted for on the load plan.',
        'Volumes are reviewed each month. When the lane grows past a sensible threshold, the plan moves to full truckload; when it dips, the shared service keeps freight moving without paying for empty space.'
      ],
      scope: [
        'Consolidation of compatible consignments',
        'Load planning by weight, size and drop order',
        'Scheduled weekly departures on one lane',
        'Per-consignment tracking through every transfer'
      ],
      coord: [
        'Booking window and cut-off times with the shipper',
        'Loading order agreed with each receiving site',
        'Monthly review of volumes and transit times'
      ]
    },
    'p-special': {
      cat: 'Large or specialised cargo',
      title: 'Heavy module moved to a site foundation',
      img: 'assets/img/proj-special.webp',
      alt: 'A mobile crane lowering a heavy steel module onto a low-bed trailer at a construction site.',
      overview: [
        'This sample move covers a heavy steel module travelling from a fabrication yard to a construction site. The plan starts with the drawing: weight, centre of gravity, lifting points and final orientation on the foundation all shape the trailer, the crane and the delivery sequence.',
        'The route is reviewed for width, turning space and site access, and the delivery is timed to meet the lifting crew on site so the module can be lifted straight from the trailer.'
      ],
      scope: [
        'Load assessment from drawings, photos and weights',
        'Low-bed trailer and handling equipment selection',
        'Route review for limits, access and unloading space',
        'Securing and bracing plan for the module'
      ],
      coord: [
        'Lifting points and orientation agreed with the site team',
        'Delivery window matched to the crane crew',
        'Condition checks before loading and after arrival'
      ]
    },
    'p-regional': {
      cat: 'Regional transportation',
      title: 'Multi-drop deliveries across a region',
      img: 'assets/img/proj-regional.webp',
      alt: 'Two black semi-trucks with silver trailers on an open highway through rolling hills.',
      overview: [
        'This sample project links a central warehouse with shops and sites across a wider region. Orders are grouped by delivery window and access, loaded in drop order, and despatched on scheduled runs so that the final drop is as organised as the first.',
        'Each stop is confirmed with a signature or photo record, and any failed delivery is returned to the hub the same day with a clear next step for the customer.'
      ],
      scope: [
        'Route and delivery-window planning',
        'Drop-order loading at the central warehouse',
        'Scheduled regional runs and final-leg delivery',
        'Signature or photo proof for every drop'
      ],
      coord: [
        'Delivery notifications ahead of arrival',
        'Returns and failed deliveries followed up the same day',
        'Weekly route review as volumes change'
      ]
    }
  };

  var detail = $('#project-dialog');
  if (detail && typeof detail.showModal === 'function') {
    var dImg = $('#project-dialog-img');
    var dCat = $('#project-dialog-cat');
    var dTitle = $('#project-dialog-title');
    var dOverview = $('#project-dialog-overview');
    var dScope = $('#project-dialog-scope');
    var dCoord = $('#project-dialog-coord');
    var detailTrigger = null;

    var fillList = function (ul, list) {
      ul.innerHTML = '';
      list.forEach(function (text) {
        var li = doc.createElement('li');
        li.textContent = text;
        ul.appendChild(li);
      });
    };

    var openProject = function (key, trigger) {
      var p = PROJECTS[key];
      if (!p) return false;
      detailTrigger = trigger || null;
      dImg.src = p.img;
      dImg.alt = p.alt;
      dCat.textContent = p.cat;
      dTitle.textContent = p.title;
      dOverview.innerHTML = '';
      p.overview.forEach(function (text) {
        var para = doc.createElement('p');
        para.textContent = text;
        dOverview.appendChild(para);
      });
      fillList(dScope, p.scope);
      fillList(dCoord, p.coord);
      detail.setAttribute('data-project', key);
      if (!detail.open) detail.showModal();
      detail.scrollTop = 0;
      return true;
    };

    $$('.proj-open').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openProject(btn.getAttribute('data-project'), btn);
      });
    });
    $$('[data-detail-close]', detail).forEach(function (b) {
      b.addEventListener('click', function () { detail.close(); });
    });
    detail.addEventListener('click', function (e) {
      if (e.target === detail) detail.close();
    });
    detail.addEventListener('close', function () {
      var key = detail.getAttribute('data-project');
      if (key && window.location.hash === '#' + key && window.history && history.replaceState) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      if (detailTrigger && doc.contains(detailTrigger)) detailTrigger.focus();
      else if (!detailTrigger) {
        var fallback = key ? $('.proj-open[data-project="' + key + '"]') : null;
        if (fallback) fallback.focus();
      }
    });

    /* deep link from the home page and same-page hash changes: work.html#p-industrial */
    var openFromHash = function () {
      var hash = window.location.hash.replace('#', '');
      if (hash && PROJECTS[hash] && !detail.open) {
        openProject(hash, $('.proj-open[data-project="' + hash + '"]'));
      }
    };
    window.addEventListener('hashchange', openFromHash);
    if (window.location.hash.length > 1) {
      window.setTimeout(openFromHash, 60);
    }
  }

  /* ---------- Contact form: front-end validation only ---------- */
  var form = $('#enquiry-form');
  if (form) {
    var success = $('#form-success');
    var serviceSelect = $('#f-service');
    var emailRx = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var phoneRx = /^[0-9+()\-.\s]{7,}$/;

    /* Pre-select a service from ?service= links on the Services page */
    try {
      var params = new URLSearchParams(window.location.search);
      var wanted = params.get('service');
      if (wanted && serviceSelect) {
        var match = $$('option', serviceSelect).some(function (o) { return o.value === wanted; });
        if (match) serviceSelect.value = wanted;
      }
    } catch (e) { /* URLSearchParams not available: ignore */ }

    var rules = {
      name: function (v) {
        if (!v.trim()) return 'Enter your name.';
        if (v.trim().length < 2) return 'Enter your name using at least 2 characters.';
        return '';
      },
      email: function (v) {
        if (!v.trim()) return 'Enter your email address.';
        if (!emailRx.test(v.trim())) return 'Enter an email address in the format name@company.com.';
        return '';
      },
      phone: function (v) {
        if (!v.trim()) return '';
        var digits = v.replace(/\D/g, '');
        if (!phoneRx.test(v.trim()) || digits.length < 7) return 'Enter a phone number with at least 7 digits, or leave this field empty.';
        return '';
      },
      service: function (v) {
        if (!v) return 'Choose a service so we can route your enquiry.';
        return '';
      },
      message: function (v) {
        if (!v.trim()) return 'Tell us what needs to move.';
        if (v.trim().length < 12) return 'Add a little more detail (at least 12 characters).';
        return '';
      }
    };

    var fieldOf = function (input) { return input.closest('.field'); };
    var errorOf = function (input) {
      var f = fieldOf(input);
      return f ? $('.field-err', f) : null;
    };

    var setError = function (input, message) {
      var f = fieldOf(input);
      var err = errorOf(input);
      if (!f || !err) return;
      if (message) {
        f.classList.add('is-invalid');
        input.setAttribute('aria-invalid', 'true');
        err.textContent = message;
        err.setAttribute('role', 'alert');
      } else {
        f.classList.remove('is-invalid');
        input.removeAttribute('aria-invalid');
        err.textContent = '';
        err.removeAttribute('role');
      }
    };

    var validateField = function (input) {
      var rule = rules[input.name];
      if (!rule) return true;
      var message = rule(input.value);
      setError(input, message);
      return !message;
    };

    Object.keys(rules).forEach(function (name) {
      var input = form.elements[name];
      if (!input) return;
      input.addEventListener('blur', function () {
        /* only show an error on blur when the user has typed something, or the field is required */
        if (input.value.trim() !== '' || input.hasAttribute('required')) validateField(input);
      });
      input.addEventListener('input', function () {
        if (fieldOf(input) && fieldOf(input).classList.contains('is-invalid')) validateField(input);
      });
      if (input.tagName === 'SELECT') {
        input.addEventListener('change', function () { validateField(input); });
      }
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var firstInvalid = null;
      Object.keys(rules).forEach(function (name) {
        var input = form.elements[name];
        if (!input) return;
        var ok = validateField(input);
        if (!ok && !firstInvalid) firstInvalid = input;
      });

      if (firstInvalid) {
        firstInvalid.focus();
        toast('Check the highlighted fields and try again.');
        return;
      }

      /* No backend or email service is connected: show an honest success state only. */
      form.hidden = true;
      if (success) {
        success.hidden = false;
        var heading = $('h3', success);
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus();
        }
        success.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    });

    var again = $('#form-again');
    if (again) {
      again.addEventListener('click', function () {
        form.reset();
        Object.keys(rules).forEach(function (name) {
          var input = form.elements[name];
          if (input) setError(input, '');
        });
        if (success) success.hidden = true;
        form.hidden = false;
        var nameInput = form.elements.name;
        if (nameInput) nameInput.focus();
      });
    }
  }
})();
