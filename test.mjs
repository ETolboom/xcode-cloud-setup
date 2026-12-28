// Serves a stand-in for App Store Connect that runs the real bookmarklet and drives it. Prints the results the page posts back.
// node test.mjs [port]; then open http://localhost:PORT/loop http://localhost:PORT/trio, /new, /follow, /identifiers and /follow-identifiers in the browser under test. Nothing here contacts Apple or GitHub.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
// Written out here, not taken from apps.mjs, so a wrong value there fails.
const expected = {
  loop: { name: 'Loop', fork: 'LoopWorkspace', bundle: 'com.ABCDE12345.loopkit.Loop', container: 'LoopWorkspace.xcworkspace', scheme: 'LoopWorkspace', minIOS: '17.6', variables: {}, weekly: true },
  trio: { name: 'Trio', fork: 'Trio', bundle: 'org.nightscout.ABCDE12345.trio', container: 'Trio.xcworkspace', scheme: 'Trio', minIOS: '17.6', variables: {} },
};
expected.new = { ...expected.loop, firstTime: true };
expected.follow = { name: 'LoopFollow', fork: 'LoopFollow', bundle: 'com.ABCDE12345.LoopFollow', container: 'LoopFollow.xcworkspace', scheme: 'LoopFollow', minIOS: '18.0', variables: {}, firstTime: true };
expected.trionew = { ...expected.trio, firstTime: true };
// The page for Apple's developer site, and what each identifier must have there.
const developer = {
  identifiers: { mark: 'new', name: 'Loop', main: 'com.ABCDE12345.loopkit.Loop', group: 'group.com.ABCDE12345.loopkit.LoopGroup', needs: 'the App Group, Time Sensitive Notifications', caps: { '': 'APP_GROUPS,HEALTHKIT,NFC_TAG_READING,PUSH_NOTIFICATIONS,SIRIKIT,USERNOTIFICATIONS_TIMESENSITIVE', '.Loop-Intent-Extension': 'APP_GROUPS', '.statuswidget': 'APP_GROUPS', '.LoopWidgetExtension': 'APP_GROUPS', '.LoopWatch': '', '.LoopWatch.watchkitextension': 'HEALTHKIT,SIRIKIT' } },
  'trionew-identifiers': { mark: 'trionew', name: 'Trio', main: 'org.nightscout.ABCDE12345.trio', group: 'group.org.nightscout.ABCDE12345.trio.trio-app-group', needs: 'the App Group, Time Sensitive Notifications', caps: { '': 'APP_GROUPS,HEALTHKIT,NFC_TAG_READING,PUSH_NOTIFICATIONS,USERNOTIFICATIONS_TIMESENSITIVE', '.watchkitapp': 'APP_GROUPS,HEALTHKIT', '.watchkitapp.TrioWatchComplication': 'APP_GROUPS', '.LiveActivity': '' } },
  'follow-identifiers': { mark: 'follow', name: 'LoopFollow', main: 'com.ABCDE12345.LoopFollow', group: 'group.com.ABCDE12345.LoopFollow', needs: 'the App Group', caps: { '': 'APP_GROUPS,PUSH_NOTIFICATIONS', '.LoopFollowLAExtension': 'APP_GROUPS', '.LoopFollowNotificationService': 'APP_GROUPS', '.watchkitapp': 'APP_GROUPS', '.watchkitapp.widgets': 'APP_GROUPS' } },
};
const bookmark = key => readFileSync(new URL(`bookmarklet-${key}.txt`, import.meta.url), 'utf8').replace("'appstoreconnect.apple.com'", "'localhost'").replace(encodeURIComponent("'appstoreconnect.apple.com'"), encodeURIComponent("'localhost'"));
// The same bookmark as on Apple's developer site: that host becomes this one instead.
const onDeveloperSite = key => readFileSync(new URL(`bookmarklet-${key}.txt`, import.meta.url), 'utf8').replaceAll(encodeURIComponent("'developer.apple.com'"), encodeURIComponent("'localhost'"));
function page(mark, app) {
  const calls = []; let mode = 'ok', failOnce = null, product = null, group = false, appMade = false, flow = {}, tester = false, unlisted = 0, counter = 58;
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
    const person = (username, firstName) => ({ attributes: { username, firstName, lastName: 'B' } });
    if (url.startsWith('/iris/v1/users')) return reply(200, { data: [person('someone@example.com', 'A'), ...(mode === 'team' ? [person('other-someone@example.com', 'C')] : [])] });
    if (url === '/users/current/setup') return reply(200, { data: { email: 'Someone@example.com' } });
    if (url.includes('/betaTesters?')) return reply(200, { data: tester ? [{}] : [] });
    if (url.startsWith('/iris/v1/betaGroups') && m === 'GET') return mode === 'nolookup' ? reply(403) : reply(200, { data: group ? [{ id: 'g1', attributes: { isInternalGroup: true } }] : [{ attributes: { isInternalGroup: false } }] });
    if (url === '/iris/v1/betaGroups') { group = true; return reply(201, { data: { id: 'g1' } }); }
    if (url === '/iris/v1/betaTesters') { if (mode === 'notester') return reply(409, 'no'); tester = true; return reply(201, { data: {} }); }
    if (url === '/iris/v1/apps') {
      const name = body.included.find(i => i.type === 'appInfoLocalizations').attributes.name, no = detail => reply(409, { errors: [{ detail }] });
      if (name === 'Taken') return no('The name is already being used');
      if (mode === 'company' && !body.data.attributes.companyName) return no("Creation of apps for the platform(s) iOS is not available due to your provider's contract state.; You must provide a value for the attribute 'companyName'");
      appMade = true; return reply(201, { data: { id: '9' } });
    }
    if (url.startsWith('/iris/v1/')) return mode === 'nolookup' ? reply(403) : reply(200, { data: url.includes('/apps?') ? [{ id: '9', attributes: { bundleId: app.bundle } }] : ['9', '57', '12.1'].map(version => ({ attributes: { version } })) });
    if (mode === 'signedout') return reply(401);
    if (url === '/ci/api/teams-v2') return reply(200, [{ id: 't1', name: 'Test', wwdr_team_id: 'ABCDE12345', links: { scm_setup_link: 'https://example.com/connect' } }]);
    if (p.startsWith('/apps/find') && appMade && unlisted-- > 0) return reply(404);
    if (p.startsWith('/apps/find')) return ['noapp', 'company'].includes(mode) && !appMade ? reply(404) : reply(200, { name: app.name + ' ABC', primary_locale: 'en-US', sku: 'S' });
    if (p.startsWith('/products-v5')) return reply(200, { items: ['exists', 'otherflow', 'halfway'].includes(mode) || product?.linked ? [{ id: 'p9', name: app.name, app_id: '1', bundle_id: app.bundle }] : product ? [{ id: 'abc-0', name: app.name }] : [] });
    if (p === '/setup-flow/scm-repositories') return reply(200, ['noconnect', 'nolink'].includes(mode) ? [] : [{ repo_handle: { h: 1 } }]);
    if (p.startsWith('/setup-flow/scm-providers?')) return /[?&]redirectAfterSuccessUri=https/.test(url) && new URL(url, 'https://x').searchParams.get('git_clone_url') === `https://github.com/me/${app.fork}.git` ? reply(200, { state: 'x', web_url: mode === 'nolink' ? null : 'https://example.com/repo-connect' }) : reply(400);
    if (p === '/onboarding-preflight-v2') return reply(200, { issues: mode === 'issues' ? ['bad'] : [] });
    if (p === '/onboard-target') { product = {}; return reply(200, { onboard_result: { target_id: 'abc-0' } }); }
    if (p.endsWith('/repos-v2')) return reply(200, { primary_repos: [{ repo: { id: 'r1' } }] });
    if (p === '/configuration-options-v9') return reply(200, { default_xcode_version: 'x', default_macos_version: 'm', default_timezone: { id: 'UTC', name: 'UTC' } });
    if (m === 'GET' && p.includes('/workflows-v15/')) return mode === 'otherflow' ? reply(404) : reply(200, mode === 'halfway' && !flow.actions ? { id: 'w', content: { actions: [{ action_type: 'build' }] }, metadata: {} } : { id: 'w', content: flow, metadata: {} });
    if (m === 'PUT' && p.includes('/workflows-v15/') && (body.content || body.metadata || !body.actions || !body.start_conditions)) return reply(400);
    if (m === 'PUT' && p.includes('/workflows-v15/')) { flow = body; return reply(200); }
    if (m === 'GET' && p.endsWith('/next-build-number')) return counter ? reply(200, { next_build_number: counter }) : reply(500);
    if (p.includes('/next-build-number') && !(Number(p.split('=')[1]) > 1)) return reply(400, { message: 'The build number must be greater than 1.' });
    if (p.endsWith('/distribution-setup') && ['noapp', 'company'].includes(mode) && !appMade) return reply(409, { message: 'Cannot register the product' });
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
  const scenario = async m => { mode = m; calls.length = 0; product = null; group = appMade = tester = false; flow = {}; failOnce = null; $()?.remove(); await open(); };
  (async () => {
    try {
      await scenario('ok'); fill(); await click(0);
      ok('check creates nothing', made().length === 0 && /Nothing has been created/.test(text()) && !buttons()[1].hidden);
      fill('me/Other'); ok('editing after check hides set up', buttons()[1].hidden);
      fill(); await click(0); await click(1);
      const c = made();
      ok('order', c.map(x => x.p.split('?')[0]).join() === '/onboard-target,/products/abc-0/workflows-v15/abc-1,/targets/abc-0/distribution-setup,/products/abc-0/next-build-number,/products/abc-0/workflows-v15/abc-1');
      ok('build then archive', c[1]?.body.actions[0].action_type === 'build' && c[4]?.body.actions[0].action_type === 'archive' && c[4].body.actions[0].archive_config.distribution_type === 'testFlightInternalOnly');
      ok('only starts by hand', [c[1], c[4]].every(x => Object.keys(x.body.start_conditions).join() === 'manual')); ok('no build until asked', !c.some(x => x.p.includes('/builds/')) && !buttons()[3].hidden); ok('next build number 58', /next_build_number=58$/.test(c[3]?.p)); ok('done', /Done\./.test(text()));
      ok('product values', c[0]?.body.project_name === app.name && c[0].body.target_name === app.name && c[0].body.deployment_target === app.minIOS && c[2]?.body.bundle_id === app.bundle && c[2].body.app_name === app.name + ' ABC');
      ok('workflow values', [c[1], c[4]].every(x => x.body.container_file_path === app.container && x.body.actions[0].scheme === app.scheme));
      ok('workflow variables', [c[1], c[4]].every(x => x.body.environment_variables.every(v => /^[0-9a-f-]{36}$/.test(v.id)) && JSON.stringify(Object.fromEntries(x.body.environment_variables.map(v => [v.name, v.value.plaintext]))) === JSON.stringify(app.variables)));
      ok('names the app', $().querySelector('h2').textContent === 'Set up Xcode Cloud for ' + app.name);
      await scenario('ok'); fill('me'); await click(0); ok('username alone means the usual fork', calls.some(x => x.body.git_remote_url === `https://github.com/me/${app.fork}.git`));
      for (const [m, re] of [['noapp', app.firstTime ? new RegExp(`You have no ${app.name} app yet`) : /There is no app/], ['otherflow', /set up some other way/], ['issues', /Apple refuses/], ['noconnect', /Connect GitHub/]]) {
        await scenario(m); fill(); await click(0); ok(m, re.test(text()) && made().length === 0 && buttons()[1].hidden);
      }
      await scenario('exists'); fill(); await click(0);
      ok('already set up offers a build', /already set up/.test(text()) && made().length === 0 && buttons()[1].hidden && !buttons()[3].hidden);
      ok('links to the script in the fork', $().querySelector('a')?.href === `https://github.com/me/${app.fork}/blob/main/ci_scripts/ci_post_clone.sh`);
      await click(3); ok('starts one build', made().length === 1 && made()[0].m === 'PUT' && /^\/products\/p9\/builds\/[0-9a-f-]{36}$/.test(made()[0].p) && made()[0].body.workflowID === 'p0' && made()[0].body.branchName === 'main' && /Build started/.test(text()) && buttons()[3].hidden);
      await scenario('exists'); counter = 20; fill(); await click(0); await click(3); ok('raises the build number first', made().length === 2 && /next_build_number=58$/.test(made()[0].p) && made()[1].p.includes('/builds/') && /raised to 58/.test(text()));
      await scenario('exists'); counter = 99; fill(); await click(0); await click(3); ok('never lowers the build number', made().length === 1 && made()[0].p.includes('/builds/'));
      await scenario('exists'); counter = 0; fill(); await click(0); await click(3); ok('says if it cannot read the number', /Could not compare/.test(text()) && /Build started/.test(text()) && made().length === 1); counter = 58;
      const mine = () => ({ name: 'Mine', actions: [{ action_type: 'archive' }], start_conditions: { manual: { branch: 'kept' } } });
      await scenario('exists'); flow = mine(); fill(); await click(0);
      if (app.weekly) {
        ok('weekly builds start off', /Weekly builds: off/.test(text()) && buttons()[4].textContent === 'Build every week' && !buttons()[4].hidden && made().length === 0);
        counter = 20; await click(4); const w = flow.start_conditions.scheduled_branch;
        ok('turns weekly builds on', w?.source.patterns[0].pattern === 'main' && !w.source.is_all_match && w.schedule.frequency === 'weekly' && w.schedule.schedule.days.join() === 'sunday' && w.schedule.schedule.timezone.id === 'UTC' && /Weekly builds are on/.test(text()));
        ok('weekly keeps the rest', flow.name === 'Mine' && flow.start_conditions.manual.branch === 'kept' && flow.actions.length === 1 && /next_build_number=58$/.test(made()[0].p) && made().length === 2); counter = 58;
        ok('offers to stop', buttons()[4].textContent === 'Stop weekly builds' && !buttons()[3].hidden);
        await click(4); ok('turns weekly builds off', !('scheduled_branch' in flow.start_conditions) && flow.start_conditions.manual.branch === 'kept' && /Weekly builds are off/.test(text()) && !made().some(x => x.p.includes('/builds/')));
        window.SHORTCUT = { name: 'me', branch: 'main', script: '#!/bin/sh' }; await scenario('exists'); fill(); await click(0); ok('an old script cannot build weekly', buttons()[4].hidden && !buttons()[3].hidden && /older build script/.test(text()));
        window.SHORTCUT.script = '#!/bin/sh\n[ "$CI_START_CONDITION" = schedule ]'; await scenario('exists'); fill(); await click(0); ok('a new script can', !buttons()[4].hidden); delete window.SHORTCUT;
      } else ok('no weekly builds offered', buttons()[4].hidden && !/[Ww]eekly/.test(text()));
      await scenario('halfway'); fill(); await click(0); ok('notices a half-finished setup', /stopped halfway/.test(text()) && made().length === 0 && !buttons()[1].hidden && buttons()[3].hidden);
      await click(1); ok('finishes it without linking again', /Done\./.test(text()) && flow.actions[0].action_type === 'archive' && !made().some(x => /onboard-target|distribution-setup|builds/.test(x.p)));
      for (const [script, name, re] of [['#!/bin/sh', 'me', /found in your fork/], ['Not Found', 'me', /has no build script/], ['Not Found', 'other', /^(?!.*build script)/is], ['', 'me', /^(?!.*build script)/is]]) {
        window.SHORTCUT = { name, branch: 'main', script }; await scenario('exists'); const filled = $().querySelector('input').value === name; fill(); await click(0);
        ok(`shortcut: ${script || 'no answer'}, ${name}`, filled && re.test(text()) && buttons()[3].hidden === /has no/.test(re.source) && !!$().querySelector('a') === !/found|has no/.test(re.source));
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
      if (app.firstTime) {
        const name = v => { const e = $().querySelectorAll('input')[3]; if (v) { e.value = v; e.dispatchEvent(new Event('input')); } return e.value; };
        const group = () => calls.filter(c => /beta/.test(c.p));
        await scenario('noapp'); fill(); await click(0); ok('suggests an app name', name() === app.name + ' ABCDE12345' && $().querySelectorAll('label')[4].style.display === 'block');
        await click(0); ok('check still creates nothing', made().length === 0 && text().includes(`will be created as ${app.name} ABCDE12345`) && !buttons()[1].hidden);
        await click(1); const d = made().find(x => x.p.endsWith('/distribution-setup'))?.body;
        ok('creates the app', d?.app_name === app.name + ' ABCDE12345' && d.bundle_id === app.bundle && d.sku && d.primary_locale === 'en-US' && made()[0].p === '/iris/v1/apps' && made()[0].body.data.attributes.bundleId === app.bundle && /App: created/.test(text()) && !made().some(x => /next_build_number/.test(x.p)) && flow.actions[0].action_type === 'archive' && /Done\./.test(text()));
        ok('offers TestFlight, does not do it', !buttons()[2].hidden && !buttons()[3].hidden && group().length === 0);
        await click(2); ok('adds only this person', group().length === 2 && group()[0].body.data.attributes.isInternalGroup && group()[0].body.data.relationships.app.data.id === '9' && group()[1].body.data.attributes.email === 'someone@example.com' && /you are in the group/.test(text()) && !buttons()[3].hidden && buttons()[2].hidden);
        await click(0); ok('group is offered once', buttons()[2].hidden && !buttons()[3].hidden);
        await scenario('noapp'); fill(); await click(0); await click(0); unlisted = 1; await click(1); await wait(3500); ok('waits for Apple to list the app', /App: created/.test(text()) && /Done\./.test(text()) && made().filter(x => x.p === '/iris/v1/apps').length === 1); unlisted = 0;
        await scenario('noapp'); fill(); await click(0); name('Taken'); await click(0); await click(1); ok('name taken', /name is already being used/.test(text()) && !made().some(x => x.p === '/onboard-target'));
        name('Free'); await click(0); await click(1); ok('another name continues', /Done\./.test(text()) && made().filter(x => x.p === '/onboard-target').length === 1);
        await scenario('company'); fill(); await click(0); await click(0); await click(1);
        ok('links to the agreement', /accept an agreement/.test(text()) && $().querySelector('a')?.href === 'https://localhost/business');
        ok('asks for a company name', /companyName/.test(text()) && $().querySelectorAll('label')[5].style.display === 'block' && $().querySelectorAll('input')[4].value === 'Test');
        await click(0); await click(1); ok('company name continues', /Done\./.test(text()) && calls.filter(x => x.p === '/iris/v1/apps').at(-1).body.data.attributes.companyName === 'Test');
        await scenario('exists'); mode = 'notester'; product = { linked: true }; fill(); await click(0); await click(2); ok('explains adding yourself by hand', /by hand/.test(text()) && !buttons()[3].hidden);
        mode = 'exists'; await click(0); await click(2); ok('an empty group is used, not made again', /you are in the group/.test(text()) && group().filter(x => x.p === '/iris/v1/betaGroups').length === 1);
        await scenario('exists'); fill(); await click(0); mode = 'team'; await click(2); ok('finds the signed-in person on a team', group().at(-1).body.data.attributes.email === 'someone@example.com');
      } else { await scenario('exists'); fill(); await click(0); ok('never touches TestFlight groups', buttons()[2].hidden && !/Nobody is in TestFlight/.test(text())); }
      await scenario('ok'); fill(); await click(0);
    } catch (e) { out.push('FAIL ' + e.stack); }
    fetch('/result', { method: 'POST', body: app.name + ', ' + navigator.userAgent + '\n' + out.join('\n') + '\n' + (document.documentElement.scrollWidth <= innerWidth ? 'pass' : 'FAIL') + ' fits width ' + innerWidth });
  })();
}
// Stand-in for Apple's developer site: refuses changes without the latest token, as Apple does.
function devPage(mark, app) {
  const out = [], ok = (name, pass) => out.push((pass ? 'pass ' : 'FAIL ') + name), T = 'ABCDE12345', main = app.main, count = Object.keys(app.caps).length, isReady = () => text().includes(`ready for ${app.name}.`);
  let ids, groups, writes, failOnce, signedOut, n = 0, token = '0';
  const reply = (s, b) => { token = String(++n); return new Response(b === undefined ? null : JSON.stringify(b), { status: s, headers: { csrf: token, csrf_ts: 't' + token } }); };
  const real = window.fetch; window.alert = m => out.push('FAIL alert ' + m);
  const mock = async (url, o) => {
    const p = url.replace(location.origin + '/services-account', ''), type = o.headers['Content-Type'], how = o.headers['X-HTTP-Method-Override'] || o.method;
    if (!url.startsWith(location.origin + '/services-account/')) out.push('FAIL contacted ' + url);
    if (signedOut) return reply(401);
    const f = /form/.test(type) ? Object.fromEntries(new URLSearchParams(o.body)) : JSON.parse(o.body);
    if (p.endsWith('listTeams.action')) return reply(200, { resultCode: 0, teams: [{ teamId: T, name: 'Test' }] });
    if (p.endsWith('listApplicationGroups.action')) return reply(200, { resultCode: 0, applicationGroupList: groups });
    if (how === 'GET' && p === '/v1/bundleIds') return reply(200, { data: ids.map(i => ({ id: i.id, attributes: { identifier: i.identifier } })) });
    const one = ids.find(i => p === '/v1/bundleIds/' + i.id);
    if (how === 'GET') return reply(200, { data: { id: one.id, attributes: { identifier: one.identifier, name: one.name, permissions: { x: 1 }, '~x': 1 } }, included: Object.entries(one.caps).map(([id, g]) => ({ type: 'bundleIdCapabilities', attributes: { enabled: true }, relationships: { capability: { data: { id } }, ...(g.length && { appGroups: { data: g.map(id => ({ type: 'appGroups', id })) } }) } })) });
    writes.push({ how, p, f });
    if (o.headers.csrf !== token) { out.push('FAIL old token for ' + p); return reply(403); }
    if (failOnce === how) { failOnce = null; return reply(500, 'boom'); }
    if (p.endsWith('addApplicationGroup.action')) { if (f.name === '' ) return reply(200, { resultCode: 35, userString: 'bad' }); groups.push({ identifier: f.identifier, name: f.name, applicationGroup: 'G' + groups.length }); return reply(200, { resultCode: 0 }); }
    if (how === 'POST' && p === '/v1/bundleIds') { const a = f.data.attributes; if (f.teamId || a.platform !== 'IOS' || a.teamId !== T) out.push('FAIL create body'); ids.push({ id: 'I' + ids.length, identifier: a.identifier, name: a.name, caps: { IN_APP_PURCHASE: [] } }); return reply(201, {}); }
    if (how === 'PATCH') { const a = f.data.attributes; if (a.permissions || a['~x'] || a.name !== one.name || a.teamId !== T) out.push('FAIL patch body'); for (const c of f.data.relationships.bundleIdCapabilities.data) one.caps[c.relationships.capability.data.id] = (c.relationships.appGroups?.data || []).map(g => g.id); return reply(200, {}); }
    out.push('FAIL unexpected ' + how + ' ' + p); return reply(400);
  };
  Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', { get: () => ({ fetch: mock }) });
  const wait = ms => new Promise(r => setTimeout(r, ms)), $ = () => document.getElementById('loop-ids'), b = () => $().querySelectorAll('button'), text = () => $().querySelector('[style*="overflow-wrap"]').innerText;
  const start = async (i = [], g = []) => { ids = i; groups = g; writes = []; failOnce = null; $()?.remove(); location.href = mark; for (let k = 0; k < 40 && !($() && !b()[0].disabled); k++) await wait(50); };
  const click = async i => { b()[i].click(); await wait(50); for (let k = 0; k < 100 && b()[0].disabled; k++) await wait(50); await wait(50); };
  (async () => {
    try {
      signedOut = false; await start(); ok('App Store Connect form stays away', !document.getElementById('loop-xcc'));
      await click(0); ok('check creates nothing', writes.length === 0 && (text().match(/missing/g) || []).length === count + 1 && !b()[1].hidden);
      await click(1); const caps = s => Object.keys(ids.find(i => i.identifier === main + s).caps).filter(c => c !== 'IN_APP_PURCHASE').sort().join();
      ok('App Group', groups.length === 1 && groups[0].identifier === app.group);
      ok('every identifier', ids.length === count && Object.entries(app.caps).every(([s, c]) => caps(s) === c));
      ok('linked to the App Group', ids.every(i => !i.caps.APP_GROUPS || i.caps.APP_GROUPS.join() === 'G0')); ok('says what is next', text().includes(`ready for ${app.name}. Next, open App Store Connect`));
      const before = writes.length; await click(0); ok('a second check finds nothing to do', isReady() && b()[1].hidden && writes.length === before);
      const mine = { id: 'X1', identifier: main, name: 'My own name', caps: { APP_GROUPS: ['OTHER'], HEALTHKIT: [], SIRIKIT: [], PUSH_NOTIFICATIONS: [], NFC_TAG_READING: [], ICLOUD: [] } }, stranger = { id: 'X2', identifier: 'com.other.app', name: 'Other', caps: {} };
      await start([mine, stranger], [{ identifier: 'group.other', applicationGroup: 'OTHER' }]); await click(0); ok('names what is missing', text().split('\n').some(l => l.trim() === `${app.name}: needs ${app.needs}`)); await click(1);
      ok('adds to an existing identifier and keeps the rest', mine.caps.APP_GROUPS.join() === 'OTHER,G1' && app.caps[''].split(',').every(c => c in mine.caps) && 'ICLOUD' in mine.caps && mine.name === 'My own name' && ids.length === count + 1);
      ok('leaves other apps alone', !Object.keys(stranger.caps).length && !writes.some(w => w.p.includes('X2') || w.how === 'DELETE' || /delete/i.test(w.p)));
      for (const how of ['POST', 'PATCH']) { await start(); await click(0); failOnce = how; await click(1); const stopped = /Stopped.*HTTP 500/.test(text()); await click(0); await click(1); ok(`continues after ${how} fails`, stopped && ids.length === count && groups.length === 1 && isReady()); }
      signedOut = true; await start(); ok('signed out', /signed out/.test(text()) && !/Check again/.test(text()));
      signedOut = false; await start(); await click(0);
    } catch (e) { out.push('FAIL ' + e.stack); }
    real('/result', { method: 'POST', body: `Apple's developer site for ${app.name}, ` + navigator.userAgent + '\n' + out.join('\n') + '\n' + (document.documentElement.scrollWidth <= innerWidth ? 'pass' : 'FAIL') + ' fits width ' + innerWidth });
  })();
}
const devHtml = key => `<!DOCTYPE html><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title><body><script>(${devPage})(${JSON.stringify(onDeveloperSite(developer[key].mark)).replace(/</g, '\\u003c')}, ${JSON.stringify(developer[key])})</script>`;
const html = key => `<!DOCTYPE html><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title><body><script>(${page})(${JSON.stringify(bookmark(key)).replace(/</g, '\\u003c')}, ${JSON.stringify(expected[key])})</script>`;
createServer((q, s) => {
  if (q.url === '/result') { let b = ''; q.on('data', d => b += d).on('end', () => { console.log(b + '\n'); s.end(); }); return; }
  const key = q.url.slice(1); s.setHeader('content-type', 'text/html; charset=utf-8');
  s.end(developer[key] ? devHtml(key) : expected[key] ? html(key) : [...Object.keys(expected), ...Object.keys(developer)].map(k => `<p><a href="/${k}">${k}</a>`).join(''));
}).listen(Number(process.argv[2] || 8765), 'localhost');
