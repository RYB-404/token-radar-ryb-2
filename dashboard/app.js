// Token Radar page. One data file, no framework, no network: board, filters and a detail view.
(function () {
  var D = window.RADAR;
  var state = { q: '', category: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };
  var hash = window.location.hash.slice(1);
  if (hash) {
    var params = new URLSearchParams(hash);
    state.q = params.get('q') || '';
    state.category = params.get('category') || 'all';
    state.selected = params.get('p') || null;
  }
  function $(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function usd(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(1) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n;
  }
  function age(n) { return n === null || n === undefined ? 'unknown' : n < 60 ? n + 'd' : (n / 365).toFixed(1) + 'y'; }
  // The page repeats the model in main.ts: TVL, growth, age with no token, chain breadth, category depth.
  function implied(r) {
    var g = Math.min(D.model.growth_cap, Math.max(D.model.growth_floor, r.change_7d || 0));
    var gm = 1 + (g / 100) * D.model.growth_weight;
    var a = r.age_days === null ? D.model.unknown_age_days : r.age_days;
    var m = D.model.maturity_floor + (Math.min(a, D.model.maturity_days) / D.model.maturity_days) * D.model.maturity_range;
    return Math.max(1, Math.round(r.tvl_usd * D.model.base_multiple * gm * m * (r.breadth || 1) * (r.depth || 1)));
  }
  function firstChain(r) { return r.chains && r.chains.length ? r.chains[0] : 'its main chain'; }
  function capital(r) { return r.tvl_usd >= 5e9 ? 250 : r.tvl_usd >= 1e9 ? 150 : r.tvl_usd >= 1e8 ? 100 : 50; }
  function hold(r) { return r.age_days === null ? 30 : r.age_days < 180 ? 60 : r.age_days < 365 ? 45 : 30; }
  function action(r, c) {
    var k = (r.category || '').toLowerCase(), n = r.name, ch = firstChain(r), v = '$' + c;
    if (/lend|cdp|collateral/.test(k)) return 'Supply ' + v + ' of USDC to ' + n + ' on ' + ch + '.';
    if (/dex|yield|farm/.test(k)) return 'Provide ' + v + ' of liquidity to ' + n + ' on ' + ch + '.';
    if (/bridge/.test(k)) return 'Bridge ' + v + ' to ' + ch + ' through ' + n + '.';
    if (/staking|restak/.test(k)) return 'Stake ' + v + ' through ' + n + ' and keep the receipt.';
    if (/perp|deriv/.test(k)) return 'Deposit ' + v + ' margin on ' + n + ' and open one hedge.';
    if (/curator|allocator/.test(k)) return 'Deposit ' + v + ' into a ' + n + ' vault on ' + ch + '.';
    if (/stable|rwa|insurance/.test(k)) return 'Mint or deposit ' + v + ' through ' + n + ' on ' + ch + '.';
    return 'Deposit ' + v + ' of USDC into ' + n + ' on ' + ch + '.';
  }
  function steps(r) {
    var c = capital(r);
    return [
      ['Use a fresh wallet with only the funds you plan to farm and keep its seed offline.', 'under $3 of gas', '5 minutes'],
      [action(r, c), '$' + c + ' capital, about $' + (c >= 150 ? 8 : 4) + ' gas', '15 minutes'],
      ['Make one qualifying action each week: deposit, borrow, swap or vote.', 'about $2 of gas a week', '10 minutes a week'],
      ['Hold the position across ' + hold(r) + ' days so activity spans snapshots.', 'the $' + c + ' stays in place', hold(r) + ' days'],
      ['Claim only from the points or rewards link the protocol publishes.', 'no fee to check', '10 minutes'],
      ['Log the wallet, dates and transactions so the position can be unwound.', 'nothing but the log', '5 minutes']
    ].map(function (s) { return s[0] + ' Cost: ' + s[1] + '. Time: ' + s[2] + '.'; });
  }
  function rows() {
    var list = D.rows.filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      var q = state.q.trim().toLowerCase();
      return !q || [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0;
    });
    var key = state.sort === 'name' ? 'name' : state.sort === 'tvl' ? 'tvl_usd' : state.sort === 'growth' ? 'change_7d' : state.sort === 'age' ? 'age_days' : 'implied_value_usd';
    return list.sort(function (a, b) {
      var x = a[key], y = b[key];
      if (x === null || x === undefined) x = -1;
      if (y === null || y === undefined) y = -1;
      return typeof x === 'string' ? state.dir * x.localeCompare(y) : state.dir * (x - y);
    });
  }
  function writeHash() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.category !== 'all') p.set('category', state.category);
    if (state.selected) p.set('p', state.selected);
    var s = p.toString();
    history.replaceState(null, '', s ? '#' + s : location.pathname);
  }
  function detail(r) {
    var box = $('section', 'detail');
    box.appendChild($('h2', null, r.name));
    box.appendChild($('p', 'sub', r.category || 'Uncategorised'));
    box.appendChild($('p', 'sub', 'Rank ' + r.rank + ' of ' + D.board_size + ' on ' + firstChain(r)));
    var facts = [['TVL', usd(r.tvl_usd)], ['7d change', (r.change_7d || 0).toFixed(2) + '%'], ['Age with no token', age(r.age_days)], ['Growth multiplier', r.growth_multiplier.toFixed(3)], ['Maturity multiplier', r.maturity_multiplier.toFixed(3)], ['Chain breadth', r.breadth.toFixed(2)], ['Category depth', r.depth.toFixed(2)], ['Implied value', usd(r.implied_value_usd)]];
    var dl = $('dl', 'facts');
    facts.forEach(function (f) { dl.appendChild($('dt', null, f[0])); dl.appendChild($('dd', null, f[1])); });
    box.appendChild(dl);
    var v = implied(r);
    box.appendChild($('p', 'sub', 'Model ' + D.model_version + ': the same function scores every protocol. The page recomputes this row as ' + usd(v) + (v === r.implied_value_usd ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' This is an estimate, not a price.'));
    box.appendChild($('h3', null, 'Farm plan'));
    var ol = $('ol', 'plan');
    steps(r).forEach(function (s) { ol.appendChild($('li', null, s)); });
    box.appendChild(ol);
    return box;
  }
  // The value model is stated on the page, not hidden in the source. Every input is a snapshot field.
  function modelPanel() {
    var box = $('section', 'model-note');
    box.appendChild($('h3', null, 'How implied value is computed'));
    var p = $('p', 'sub');
    p.textContent = 'Implied value = TVL x ' + D.model.base_multiple +
      ' x growth multiplier x maturity multiplier x chain breadth x category depth, rounded to whole dollars.';
    box.appendChild(p);
    var ul = $('ul', 'model-list');
    [
      'TVL is the protocol\'s tracked value in the snapshot; it sets the base, never a promise of a launch.',
      'Growth is the signed seven-day TVL change, clamped from ' + D.model.growth_floor + '% to ' + D.model.growth_cap + '%, weighted by ' + D.model.growth_weight + '.',
      'Maturity rises with days since the protocol was first tracked, from ' + D.model.maturity_floor + ' to ' + (D.model.maturity_floor + D.model.maturity_range) + '. Unknown dates use ' + D.model.unknown_age_days + ' days.',
      'Chain breadth adds up to 12% for protocols live on four or more chains; category depth adds up to 20% for categories with many tracked peers.',
      'No protocol name is special-cased. Protocols whose DefiLlama record carries a token are set aside in the Live token view with the market\'s own market cap.',
      'The board is a ranking of claims derived from the snapshot, not a forecast of whether or when a token is issued.'
    ].forEach(function (t) { ul.appendChild($('li', null, t)); });
    box.appendChild(ul);
    return box;
  }
  // A worked example keeps the arithmetic auditable: the reader can check the top row by hand.
  function workedExample() {
    var top = D.rows[0];
    var box = $('section', 'model-note');
    box.appendChild($('h3', null, 'Worked example: rank 1'));
    var p = $('p', 'sub');
    p.textContent = top.name + ' records ' + usd(top.tvl_usd) + ' of TVL and a ' +
      (top.change_7d || 0).toFixed(2) + '% seven-day change on ' + top.listed_at + '.';
    box.appendChild(p);
    var g = Math.min(D.model.growth_cap, Math.max(D.model.growth_floor, top.change_7d || 0));
    var gm = 1 + (g / 100) * D.model.growth_weight;
    var a = top.age_days === null ? D.model.unknown_age_days : top.age_days;
    var mm = D.model.maturity_floor + (Math.min(a, D.model.maturity_days) / D.model.maturity_days) * D.model.maturity_range;
    var factors = [
      ['TVL base', usd(top.tvl_usd) + ' x ' + D.model.base_multiple],
      ['Growth', (g >= 0 ? '+' : '') + g.toFixed(2) + '% x ' + D.model.growth_weight + ' = ' + gm.toFixed(3)],
      ['Maturity', a + ' days -> ' + mm.toFixed(3)],
      ['Chain breadth', top.chains.length + ' chains -> ' + top.breadth.toFixed(3)],
      ['Category depth', (top.category || 'none') + ' -> ' + top.depth.toFixed(3)],
      ['Implied value', usd(Math.max(1, Math.round(top.tvl_usd * D.model.base_multiple * gm * mm * top.breadth * top.depth)))]
    ];
    var dl = $('dl', 'facts');
    factors.forEach(function (f) { dl.appendChild($('dt', null, f[0])); dl.appendChild($('dd', null, f[1])); });
    box.appendChild(dl);
    return box;
  }
  function render() {
    var main = document.getElementById('board');
    main.innerHTML = '';
    var head = $('header', 'top');
    var brand = $('div', 'brand');
    brand.appendChild($('span', 'mark'));
    brand.appendChild($('span', 'brand-name', 'Token Radar'));
    head.appendChild(brand);
    head.appendChild($('span', 'meta', 'Snapshot ' + D.as_of + '  /  ' + D.model_version + ' model'));
    main.appendChild(head);
    var lede = $('section', 'lede');
    var left = $('div');
    left.appendChild($('h1', null, D.watchlist_size + ' watchlist protocols, ranked by implied value'));
    left.appendChild($('p', null, 'Every watchlist protocol is on the board. The early radar adds ' + D.early_size + ' pre-token protocols below the floor. Implied value is a model, not a promise.'));
    lede.appendChild(left);
    var f = $('dl', 'facts');
    [['Watchlist covered', D.watchlist_size + ' / ' + D.watchlist_size], ['Pre-token rows', D.board_size], ['Early rows below floor', D.early_size], ['Live tokens set aside', D.live_size]].forEach(function (x) { f.appendChild($('dt', null, x[0])); f.appendChild($('dd', null, x[1])); });
    lede.appendChild(f);
    main.appendChild(lede);
    var controls = $('section', 'controls');
    var search = $('input'); search.placeholder = 'Search name, category or chain'; search.value = state.q;
    search.oninput = function () { state.q = search.value; writeHash(); render(); };
    var sel = $('select');
    ['all'].concat(Array.from(new Set(D.rows.map(function (r) { return r.category || 'Other'; }))).sort()).forEach(function (c) {
      var o = $('option', null, c === 'all' ? 'All categories' : c); o.value = c; sel.appendChild(o);
    });
    sel.value = state.category;
    sel.onchange = function () { state.category = sel.value; writeHash(); render(); };
    ['pre-token', 'live'].forEach(function (t) {
      var b = $('button', state.tab === t ? 'primary' : null, t === 'pre-token' ? 'Pre-token' : 'Live token');
      b.onclick = function () { state.tab = t; render(); }; controls.appendChild(b);
    });
    controls.insertBefore(sel, controls.children[1]);
    controls.insertBefore(search, controls.children[1]);
    main.appendChild(controls);
    main.appendChild(modelPanel());
    main.appendChild(workedExample());
    var table = $('table'), thead = $('thead'), hr = $('tr');
    ['Rank', 'Protocol', 'TVL', '7d', 'Age', 'Implied value'].forEach(function (h) { hr.appendChild($('th', null, h)); });
    thead.appendChild(hr); table.appendChild(thead);
    var body = $('tbody');
    var data = state.tab === 'live' ? D.live.map(function (r) { return { rank: 0, name: r.name, slug: r.slug, category: r.category, tvl_usd: r.tvl_usd, change_7d: r.change_7d, age_days: null, implied_value_usd: r.mcap_usd || 0, breadth: 1, depth: 1, growth_multiplier: 1, maturity_multiplier: 1 }; }) : rows();
    data.slice(0, 200).forEach(function (r) {
      var tr = $('tr');
      [r.rank || '—', r.name + ' · ' + (r.category || 'Other'), usd(r.tvl_usd), (r.change_7d || 0).toFixed(2) + '%', age(r.age_days), usd(r.implied_value_usd)].forEach(function (v) { tr.appendChild($('td', null, v)); });
      tr.onclick = function () { if (state.tab !== 'live') { state.selected = r.slug; writeHash(); render(); } };
      body.appendChild(tr);
    });
    table.appendChild(body); main.appendChild(table);
    var sel2 = D.rows.filter(function (r) { return r.slug === state.selected; })[0];
    if (sel2) {
      var panel = $('aside', 'panel');
      panel.appendChild(detail(sel2));
      var close = $('button', 'close', 'Close');
      close.onclick = function () { state.selected = null; writeHash(); render(); };
      panel.insertBefore(close, panel.firstChild);
      main.appendChild(panel);
    }
  }
  render();
})();
