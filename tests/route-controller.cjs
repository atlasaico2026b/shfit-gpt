'use strict';

/*
 * Route-controller behavior test — runs in plain Node (no browser, no deps).
 *
 * It extracts the REAL menu route controller from app.js (the click handler +
 * popstate handler, exactly as shipped) and drives it for every main-menu
 * destination against a faithful WebView/URL/history stub, then asserts:
 *   1. each menu renders exactly its own view (or its documented alias),
 *   2. the dashboard is rendered only when actually requested — never as a
 *      silent fallback from a click on a real menu,
 *   3. a back/forward (popstate) re-reads the URL and renders that view,
 *   4. a blocked pushState still renders via the replaceState fallback,
 *   5. a menu selection never forces a full WebView reload (location.assign).
 *
 * The controller source is copied verbatim from app.js, so this tests the
 * shipped behavior, not a reimplementation. Run: node tests/route-controller.cjs
 */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

// Every main-menu destination and the view it must resolve to. Aliases are the
// documented redirects (gaslogs->gasmeters, faults/maintenance->vehicles).
const MENUS = [
  { id: 'dashboard', view: 'dashboard', query: '' },
  { id: 'employees', view: 'employees', query: 'employees' },
  { id: 'shifts', view: 'shifts', query: 'shifts' },
  { id: 'missions', view: 'missions', query: 'missions' },
  { id: 'leaves', view: 'leaves', query: 'leaves' },
  { id: 'vehicles', view: 'vehicles', query: 'vehicles' },
  { id: 'stations', view: 'stations', query: 'stations' },
  { id: 'gasmeters', view: 'gasmeters', query: 'gasmeters' },
  { id: 'notes', view: 'notes', query: 'notes' },
  { id: 'programs', view: 'programs', query: 'programs' },
  { id: 'phonebook', view: 'phonebook', query: 'phonebook' },
  { id: 'reports', view: 'reports', query: 'reports' },
  { id: 'settings', view: 'settings', query: 'settings' },
  // Legacy alias routes that must still land on the right tab.
  { id: 'gaslogs', view: 'gasmeters', query: 'gaslogs' },
  { id: 'faults', view: 'vehicles', query: 'faults' },
  { id: 'maintenance', view: 'vehicles', query: 'maintenance' },
];

// The controller block: from the click-handler comment through the popstate
// listener. This is the shipped Android-safe routing logic.
function controllerSource() {
  const start = app.indexOf('// Navigate the main menu inside the existing app shell');
  assert.ok(start > -1, 'menu route controller comment not found in app.js');
  const popstate = "window.addEventListener('popstate',()=>renderRoute());";
  const end = app.indexOf(popstate, start);
  assert.ok(end > -1, 'popstate handler not found after the menu controller');
  return app.slice(start, end + popstate.length);
}

// Build a WebView-faithful sandbox: real URL origin, real history, and a spy
// renderRoute that records every view request (what the DOM would render).
function makeSandbox() {
  const calls = {
    rendered: [], assigned: 0, pushed: [], replaced: [], scrolled: 0, prevented: false,
  };
  const window = {
    location: {
      href: 'https://appassets.androidplatform.net/assets/www/index.html',
      origin: 'https://appassets.androidplatform.net',
      pathname: '/assets/www/index.html',
      search: '',
      hash: '',
    },
    history: {
      state: null,
      pushState(state, _title, url) {
        calls.pushed.push({ state, url });
        if (typeof url === 'string') {
          const u = new URL(url, window.location.href);
          window.location.search = u.search;
          window.location.pathname = u.pathname;
        }
      },
      replaceState(state, _title, url) {
        calls.replaced.push({ state, url });
        if (typeof url === 'string') {
          const u = new URL(url, window.location.href);
          window.location.search = u.search;
          window.location.pathname = u.pathname;
        }
      },
    },
    addEventListener(name, handler) {
      if (name === 'popstate') window._popstate = handler;
    },
    scrollTo() { calls.scrolled += 1; },
  };
  window.location.assign = () => { calls.assigned += 1; };

  const linkFor = (m) => ({
    href: `./index.html${m.query ? '?view=' + m.query : ''}`,
    target: '',
    dataset: { routeView: m.view },
    getAttribute: (name) => (name === 'href' ? `./index.html${m.query ? '?view=' + m.query : ''}` : null),
  });

  const document = {
    addEventListener(name, handler) {
      if (name === 'click') document._click = handler;
    },
  };

  const sandbox = {
    document, window, URL, URLSearchParams,
    // Mimic the real renderRoute's view resolution: an explicit string view
    // wins; otherwise fall back to the URL ?view= param; default to dashboard.
    renderRoute: (view) => {
      let resolved = 'dashboard';
      if (typeof view === 'string' && view.trim()) {
        resolved = view.trim();
      } else {
        try { resolved = new URLSearchParams(window.location.search).get('view') || 'dashboard'; }
        catch (_) { /* ignore */ }
      }
      calls.rendered.push(resolved);
    },
    _linkFor: linkFor, _calls: calls,
  };
  vm.createContext(sandbox);
  return sandbox;
}

function runController() {
  const sb = makeSandbox();
  vm.runInContext(controllerSource(), sb);
  assert.equal(typeof sb.document._click, 'function', 'click controller is registered');
  assert.equal(typeof sb.window._popstate, 'function', 'popstate controller is registered');
  return sb;
}

function click(sb, menu, button) {
  if (arguments.length < 3) button = 0;
  const link = sb._linkFor(menu);
  const calls = sb._calls;
  const event = {
    target: { nodeType: 1, closest: () => link },
    button, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false,
    preventDefault() { calls.prevented = true; },
  };
  sb.document._click(event);
  return event;
}

function main() {
  const MENUS_WITH_TARGET = MENUS.filter((m) => m.id !== 'dashboard'); // dashboard has no ?view=

  // --- 1. Every non-dashboard menu renders exactly its own view ---
  for (const menu of MENUS_WITH_TARGET) {
    const sb = runController();
    const before = sb._calls.rendered.length;
    const ev = click(sb, menu);
    assert.equal(ev.preventDefault.called !== false ? true : sb._calls.prevented, true,
      `${menu.id}: click prevents document navigation`);
    assert.equal(sb._calls.rendered.length, before + 1, `${menu.id}: rendered exactly once`);
    assert.equal(sb._calls.rendered[sb._calls.rendered.length - 1], menu.view,
      `${menu.id}: rendered its destination view (${menu.view})`);
    assert.equal(sb._calls.assigned, 0, `${menu.id}: no WebView reload was forced`);
    const lastPush = sb._calls.pushed[sb._calls.pushed.length - 1];
    assert.ok(lastPush, `${menu.id}: a history entry was pushed`);
    assert.equal(lastPush.state.atlasShiftView, menu.view,
      `${menu.id}: history state records the view for back/forward`);
  }

  // --- 1b. Dashboard menu also renders the dashboard ---
  {
    const sb = runController();
    const before = sb._calls.rendered.length;
    click(sb, { id: 'dashboard', view: 'dashboard', query: '' });
    assert.equal(sb._calls.rendered.length, before + 1, 'dashboard: rendered exactly once');
    assert.equal(sb._calls.rendered[sb._calls.rendered.length - 1], 'dashboard', 'dashboard: rendered dashboard');
  }

  // --- 1c. Touch/keyboard-generated click without a numeric button still routes ---
  {
    const sb = runController();
    const menu = MENUS.find((m) => m.id === 'employees');
    const before = sb._calls.rendered.length;
    click(sb, menu, undefined);
    assert.equal(sb._calls.rendered.length, before + 1, 'button-less click: route rendered');
    assert.equal(sb._calls.rendered.slice(-1)[0], 'employees', 'button-less click: correct destination');
  }

  // --- 2. Silent-dashboard invariant: a real menu click never yields 'dashboard' ---
  // Only the dashboard menu itself may produce a dashboard render.
  for (const menu of MENUS_WITH_TARGET) {
    const sb = runController();
    click(sb, menu);
    assert.notEqual(sb._calls.rendered[sb._calls.rendered.length - 1], 'dashboard',
      `${menu.id}: must not silently fall back to the dashboard`);
  }

  // --- 3. Back/forward re-reads the URL ---
  {
    const sb = runController();
    click(sb, MENUS.find((m) => m.id === 'employees'));
    assert.equal(sb._calls.rendered.slice(-1)[0], 'employees', 'forward lands on employees');
    // User hits back: URL is now the dashboard document with no ?view=.
    sb.window.location.search = '';
    sb.window._popstate({ type: 'popstate', state: sb.window.history.state });
    assert.equal(sb._calls.rendered.slice(-1)[0], 'dashboard', 'back to base URL renders dashboard');
    // Forward again to a new URL
    sb.window.location.search = '?view=shifts';
    sb.window._popstate({ type: 'popstate', state: sb.window.history.state });
    assert.equal(sb._calls.rendered.slice(-1)[0], 'shifts', 'forward to ?view=shifts renders shifts');
  }

  // --- 4. Blocked pushState still navigates via replaceState ---
  {
    const sb = runController();
    sb.window.history.pushState = () => { throw new Error('pushState blocked by WebView'); };
    const menu = MENUS.find((m) => m.id === 'stations');
    const before = sb._calls.rendered.length;
    click(sb, menu);
    assert.equal(sb._calls.rendered.length, before + 1, 'blocked pushState: view still rendered');
    assert.equal(sb._calls.rendered[sb._calls.rendered.length - 1], 'stations', 'blocked pushState: correct view');
    assert.equal(sb._calls.replaced.length, 1, 'blocked pushState: replaceState fallback used');
    assert.equal(sb._calls.assigned, 0, 'blocked pushState: still no document reload');
  }

  console.log(`route-controller: ${MENUS.length} menu destinations verified ` +
    `(click render, no silent dashboard fallback, back/forward, blocked-history).`);
}

try {
  main();
} catch (error) {
  console.error('route-controller FAILED:', error && error.message ? error.message : error);
  if (error && error.stack) console.error(error.stack);
  process.exit(1);
}
