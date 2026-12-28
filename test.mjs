// Serves a stand-in for App Store Connect that runs the real bookmarklet and drives it. Prints the results the page posts back.
// node test.mjs [port]; then open http://localhost:PORT/loop and http://localhost:PORT/trio in the browser under test. Nothing here contacts Apple or GitHub.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
// Written out here, not taken from apps.mjs, so a wrong value there fails.
const expected = {
  loop: { name: 'Loop', fork: 'LoopWorkspace', bundle: 'com.ABCDE12345.loopkit.Loop', container: 'LoopWorkspace.xcworkspace', scheme: 'LoopWorkspace', minIOS: '17.6', variables: {} },
  trio: { name: 'Trio', fork: 'Trio', bundle: 'org.nightscout.ABCDE12345.trio', container: 'Trio.xcworkspace', scheme: 'Trio', minIOS: '17.6', variables: {} },
};
const bookmark = key => readFileSync(new URL(`bookmarklet-${key}.txt`, import.meta.url), 'utf8').replace("'appstoreconnect.apple.com'", "'localhost'").replace(encodeURIComponent("'appstoreconnect.apple.com'"), encodeURIComponent("'localhost'"));
function page(mark, app) {
  const calls = []; let mode = 'ok', failOnce = null, product = null, flow = {};
  const T = '/ci/api/teams/t1', reply = (s, b) => new Response(b === undefined ? '' : JSON.stringify(b), { status: s });
  const real = window.fetch;
  // The page's own fetch hangs, as on Apple's page; the form must use the frame's.
  window.fetch = (url, o) => url === '/result' ? real(url, o) : new Promise(() => {});
  Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', { get: () => ({ fetch: mock }) });
  const mock = async (url, o = {}) => {
    url = url.replace(location.origin, '');
    const m = o.method || 'GET', body = o.body && JSON.parse(o.body), p = url.replace(T, '');
    if (!url.startsWith('/')) out.push('FAIL contacted ' + url);
    if (m !== 'GET') calls.push({ m, p, body });
    if (failOnce && p.includes(failOnce)) { failOnce = null; return reply(500, 'boom'); }
    if (url.startsWith('/iris/v1/')) return mode === 'nolookup' ? reply(403) : reply(200, { data: url.includes('/apps?') ? [{ id: '9', attributes: { bundleId: app.bundle } }] : ['9', '57', '12.1'].map(version => ({ attributes: { version } })) });
    if (mode === 'signedout') return reply(401);
    if (url === '/ci/api/teams-v2') return reply(200, [{ id: 't1', name: 'Test', wwdr_team_id: 'ABCDE12345', links: { scm_setup_link: 'https://example.com/connect' } }]);
    if (p.startsWith('/apps/find')) return mode === 'noapp' ? reply(404) : reply(200, { name: app.name + ' ABC', primary_locale: 'en-US', sku: 'S' });
    if (p.startsWith('/products-v5')) return reply(200, { items: ['exists', 'otherflow', 'halfway'].includes(mode) || product?.linked ? [{ id: 'p9', name: app.name, app_id: '1', bundle_id: app.bundle }] : product ? [{ id: 'abc-0', name: app.name }] : [] });
    if (p === '/setup-flow/scm-repositories') return reply(200, ['noconnect', 'nolink'].includes(mode) ? [] : [{ repo_handle: { h: 1 } }]);
    if (p.startsWith('/setup-flow/scm-providers?')) return /[?&]redirectAfterSuccessUri=https/.test(url) && new URL(url, 'https://x').searchParams.get('git_clone_url') === `https://github.com/me/${app.fork}.git` ? reply(200, { state: 'x', web_url: mode === 'nolink' ? null : 'https://example.com/repo-connect' }) : reply(400);
    if (p === '/onboarding-preflight-v2') return reply(200, { issues: mode === 'issues' ? ['bad'] : [] });
    if (p === '/onboard-target') { product = {}; return reply(200, { onboard_result: { target_id: 'abc-0' } }); }
    if (p.endsWith('/repos-v2')) return reply(200, { primary_repos: [{ repo: { id: 'r1' } }] });
    if (p === '/configuration-options-v9') return reply(200, { default_xcode_version: 'x', default_macos_version: 'm' });
    if (m === 'GET' && p.includes('/workflows-v15/')) return mode === 'otherflow' ? reply(404) : reply(200, mode === 'halfway' && !flow.actions ? { actions: [{ action_type: 'build' }] } : flow);
    if (m === 'PUT' && p.includes('/workflows-v15/')) { flow = body; return reply(200); }
    if (p.includes('/next-build-number') && !(Number(p.split('=')[1]) > 1)) return reply(400, { message: 'The build number must be greater than 1.' });
    if (p.endsWith('/distribution-setup')) { product.linked = true; return reply(200); }
    return reply(200);
  };
  const wait = ms => new Promise(r => setTimeout(r, ms)), $ = () => document.getElementById('loop-xcc');
  const buttons = () => [...$().querySelectorAll('button')], text = () => $().querySelector('[style*="overflow-wrap"]').innerText;
  const open = async () => { location.href = mark; for (let i = 0; i < 40 && !($() && !buttons()[0].disabled); i++) await wait(50); await wait(100); };
  const fill = (r = 'me/' + app.fork, n = '') => { const f = $().querySelectorAll('input'); f[0].value = r; f[2].value = n; f.forEach(e => e.dispatchEvent(new Event('input'))); };
  const click = async i => { buttons()[i].click(); await wait(250); };
  const out = [], ok = (name, pass) => out.push((pass ? 'pass ' : 'FAIL ') + name);
  const made = () => calls.filter(c => !/scm-repositories|preflight/.test(c.p));
  const scenario = async m => { mode = m; calls.length = 0; product = null; flow = {}; failOnce = null; $()?.remove(); await open(); };
  (async () => {
    try {
      await scenario('ok'); fill(); await click(0);
      ok('check creates nothing', made().length === 0 && /Nothing has been created/.test(text()) && !buttons()[1].hidden);
      fill('me/Other'); ok('editing after check hides set up', buttons()[1].hidden);
      fill(); await click(0); await click(1);
      const c = made();
      ok('order', c.map(x => x.p.split('?')[0]).join() === '/onboard-target,/products/abc-0/workflows-v15/abc-1,/targets/abc-0/distribution-setup,/products/abc-0/next-build-number,/products/abc-0/workflows-v15/abc-1');
      ok('build then archive', c[1]?.body.actions[0].action_type === 'build' && c[4]?.body.actions[0].action_type === 'archive' && c[4].body.actions[0].archive_config.distribution_type === 'testFlightInternalOnly');
      ok('only starts by hand', [c[1], c[4]].every(x => Object.keys(x.body.start_conditions).join() === 'manual')); ok('no build until asked', !c.some(x => x.p.includes('/builds/')) && !buttons()[2].hidden); ok('next build number 58', /next_build_number=58$/.test(c[3]?.p)); ok('done', /Done\./.test(text()));
      ok('product values', c[0]?.body.project_name === app.name && c[0].body.target_name === app.name && c[0].body.deployment_target === app.minIOS && c[2]?.body.bundle_id === app.bundle && c[2].body.app_name === app.name + ' ABC');
      ok('workflow values', [c[1], c[4]].every(x => x.body.container_file_path === app.container && x.body.actions[0].scheme === app.scheme));
      ok('workflow variables', [c[1], c[4]].every(x => x.body.environment_variables.every(v => /^[0-9a-f-]{36}$/.test(v.id)) && JSON.stringify(Object.fromEntries(x.body.environment_variables.map(v => [v.name, v.value.plaintext]))) === JSON.stringify(app.variables)));
      ok('names the app', $().querySelector('h2').textContent === 'Set up Xcode Cloud for ' + app.name);
      await scenario('ok'); fill('me'); await click(0); ok('username alone means the usual fork', calls.some(x => x.body.git_remote_url === `https://github.com/me/${app.fork}.git`));
      for (const [m, re] of [['noapp', /There is no app/], ['otherflow', /set up some other way/], ['issues', /Apple refuses/], ['noconnect', /Connect GitHub/]]) {
        await scenario(m); fill(); await click(0); ok(m, re.test(text()) && made().length === 0 && buttons()[1].hidden);
      }
      await scenario('exists'); fill(); await click(0);
      ok('already set up offers a build', /already set up/.test(text()) && made().length === 0 && buttons()[1].hidden && !buttons()[2].hidden);
      ok('links to the script in the fork', $().querySelector('a')?.href === `https://github.com/me/${app.fork}/blob/main/ci_scripts/ci_post_clone.sh`);
      await click(2); ok('starts one build', made().length === 1 && made()[0].m === 'PUT' && /^\/products\/p9\/builds\/[0-9a-f-]{36}$/.test(made()[0].p) && made()[0].body.workflowID === 'p0' && made()[0].body.branchName === 'main' && /Build started/.test(text()) && buttons()[2].hidden);
      await scenario('halfway'); fill(); await click(0); ok('notices a half-finished setup', /stopped halfway/.test(text()) && made().length === 0 && !buttons()[1].hidden && buttons()[2].hidden);
      await click(1); ok('finishes it without linking again', /Done\./.test(text()) && flow.actions[0].action_type === 'archive' && !made().some(x => /onboard-target|distribution-setup|builds/.test(x.p)));
      for (const [script, name, re] of [['#!/bin/sh', 'me', /found in your fork/], ['Not Found', 'me', /has no build script/], ['Not Found', 'other', /^(?!.*build script)/is], ['', 'me', /^(?!.*build script)/is]]) {
        window.SHORTCUT = { name, branch: 'main', script }; await scenario('exists'); const filled = $().querySelector('input').value === name; fill(); await click(0);
        ok(`shortcut: ${script || 'no answer'}, ${name}`, filled && re.test(text()) && buttons()[2].hidden === /has no/.test(re.source) && !!$().querySelector('a') === !/found|has no/.test(re.source));
      }
      delete window.SHORTCUT;
      await scenario('nolookup'); fill(); await click(0);
      ok('asks for the build number if the lookup fails', /Could not look up/.test(text()) && $().querySelectorAll('label')[3].style.display === 'block' && made().length === 0);
      fill(undefined, '0'); await click(0); await click(1); ok('leaves a first build number alone', !made().some(x => /next_build_number/.test(x.p)) && /Done\./.test(text()));
      await scenario('nolookup'); fill(); await click(0); fill(undefined, '80'); await click(0); await click(1); ok('uses the number entered', made().some(x => /next_build_number=81$/.test(x.p)) && /Done\./.test(text()));
      await scenario('noconnect'); fill(); await click(0);
      ok('connect link', /username above is right/.test(text()) && $().querySelector('a')?.href === 'https://example.com/repo-connect');
      await scenario('nolink'); fill(); await click(0); ok('no connect link', /gave no link/.test(text()) && !$().querySelector('a'));
      await scenario('signedout'); ok('signedout', /signed out/.test(text()));
      await scenario('ok'); fill('not a name'); await click(0); ok('bad fork name', /GitHub username/.test(text()) && calls.length === 0);
      for (const step of ['workflows-v15', 'distribution-setup', 'next-build-number']) {
        await scenario('ok'); fill(); await click(0); failOnce = step; await click(1);
        const stopped = /HTTP 500/.test(text()) && /Check again/.test(text()); await click(0); await click(1);
        ok('continues after ' + step + ' fails', stopped && /Done\./.test(text()) && made().filter(x => x.p === '/onboard-target').length === 1);
      }
      await scenario('ok'); fill(); await click(0);
    } catch (e) { out.push('FAIL ' + e.stack); }
    fetch('/result', { method: 'POST', body: app.name + ', ' + navigator.userAgent + '\n' + out.join('\n') + '\n' + (document.documentElement.scrollWidth <= innerWidth ? 'pass' : 'FAIL') + ' fits width ' + innerWidth });
  })();
}
const html = key => `<!DOCTYPE html><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title><body><script>(${page})(${JSON.stringify(bookmark(key)).replace(/</g, '\\u003c')}, ${JSON.stringify(expected[key])})</script>`;
createServer((q, s) => {
  if (q.url === '/result') { let b = ''; q.on('data', d => b += d).on('end', () => { console.log(b + '\n'); s.end(); }); return; }
  const key = q.url.slice(1); s.setHeader('content-type', 'text/html; charset=utf-8');
  s.end(expected[key] ? html(key) : Object.keys(expected).map(k => `<p><a href="/${k}">${k}</a>`).join(''));
}).listen(Number(process.argv[2] || 8765), 'localhost');
