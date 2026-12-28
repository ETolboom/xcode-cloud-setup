// What differs between the apps. form.js, page.html and shortcut.py are shared; {{name}} in them becomes the value here.
export const apps = {
  loop: {
    folder: '', firstTime: 'false', name: 'Loop', fork: 'LoopWorkspace', upstream: 'LoopKit/LoopWorkspace',
    container: 'LoopWorkspace.xcworkspace', scheme: 'LoopWorkspace', minIOS: '17.6', bundle: 'com.${team.wwdr_team_id}.loopkit.Loop',
    variables: '[]',
    noScript: 'Make sure the username and branch are right. If they are, sync your fork.',
    buildTime: 'It takes 15 to 30 minutes, then appears in TestFlight.',
    notice: '',
    pageNoScript: 'sync your fork as in step 1, then run the shortcut again.',
    pageBuildTime: 'After 15 to 30 minutes, Loop appears in TestFlight.',
    githubBuild: 'Then turn off your GitHub build, which can run by itself on Sundays.',
    otherApp: 'Do you use Trio? See <a href="trio/">Build Trio with Xcode Cloud</a>.',
  },
  trio: {
    folder: 'trio/', firstTime: 'false', name: 'Trio', fork: 'Trio', upstream: 'nightscout/Trio',
    container: 'Trio.xcworkspace', scheme: 'Trio', minIOS: '17.6', bundle: 'org.nightscout.${team.wwdr_team_id}.trio',
    // The build script proposed for Trio (nightscout/Trio#1914) takes the team ID from this variable. It is the third part of the bundle ID.
    variables: "[{ id: uuid(), name: 'TRIO_TEAM_ID', value: { plaintext: bundle.split('.')[2] } }]",
    noScript: 'Trio may not have one yet: see the top of the guide. If it does, make sure the username and branch are right, and sync your fork.',
    buildTime: 'When it finishes, it appears in TestFlight.',
    notice: `<div class="notice">
<p><b>You can't finish this yet.</b> Xcode Cloud needs a build script that isn't in Trio's <b>main</b> or <b>dev</b> branch yet. It has been proposed to Trio's developers in <a href="https://github.com/nightscout/Trio/pull/1914">this pull request</a>.</p>
<p>Until Trio adds it, the form stops when you tap <b>Check</b>, and says GitHub has no build script. Keep building Trio the way you do now, and come back later. Don't use the bookmark near the end of this page until then. It can't look for the script, so it wouldn't stop.</p>
<p>Nobody has set up Trio with this page on a real Apple account yet.</p>
</div>
`,
    pageNoScript: 'look at the top of this page first. If Trio has the script by then, sync your fork as in step 1 and run the shortcut again.',
    pageBuildTime: 'When the build finishes, Trio appears in TestFlight.',
    githubBuild: 'Then turn off your GitHub build.',
    otherApp: 'Do you use Loop? See <a href="../">Build Loop with Xcode Cloud</a>.',
  },
};
// Loop for people who have never built it: identifiers.js runs first, on Apple's developer site. Separate until it has been tried on a new account.
apps.new = {
  ...apps.loop, folder: 'new/', page: 'page-new.html', shortcut: 'Set Up New Loop', firstTime: 'true',
  noScript: 'Make sure the username and branch are right, and that you have forked LoopWorkspace.',
  groupName: 'Loop App Group', group: 'group.com.${team}.loopkit.LoopGroup', identifierPrefix: 'com.${team}.loopkit.Loop',
  // The same as the "identifiers" lane in LoopWorkspace's Fastfile, plus Time Sensitive Notifications, which LoopDocs has people add by hand.
  identifiers: JSON.stringify([
    { name: 'Loop', suffix: '', capabilities: ['APP_GROUPS', 'HEALTHKIT', 'PUSH_NOTIFICATIONS', 'SIRIKIT', 'NFC_TAG_READING', 'USERNOTIFICATIONS_TIMESENSITIVE'] },
    { name: 'Loop Intent Extension', suffix: '.Loop-Intent-Extension', capabilities: ['APP_GROUPS'] },
    { name: 'Loop Status Extension', suffix: '.statuswidget', capabilities: ['APP_GROUPS'] },
    { name: 'WatchApp', suffix: '.LoopWatch', capabilities: [] },
    { name: 'WatchApp Extension', suffix: '.LoopWatch.watchkitextension', capabilities: ['HEALTHKIT', 'SIRIKIT'] },
    { name: 'Loop Widget Extension', suffix: '.LoopWidgetExtension', capabilities: ['APP_GROUPS'] },
  ]),
  capabilityNames: JSON.stringify({ APP_GROUPS: 'the App Group', HEALTHKIT: 'HealthKit', PUSH_NOTIFICATIONS: 'Push Notifications', SIRIKIT: 'Siri', NFC_TAG_READING: 'NFC', USERNOTIFICATIONS_TIMESENSITIVE: 'Time Sensitive Notifications' }),
};
export const fill = (text, app) => text.replace(/\{\{(\w+)\}\}/g, (_, key) => {
  if (app[key] === undefined) throw new Error('no value for ' + key);
  return app[key];
});
