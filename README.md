# Build Loop or Trio with Xcode Cloud

This is still in testing.

People who already build Loop or Trio with GitHub can use this to set up Xcode Cloud from an iPhone, without a Mac. The guides:

- Loop: https://loopkit.github.io/xcode-cloud-setup/
- Trio: https://loopkit.github.io/xcode-cloud-setup/trio/

**Trio can't be finished yet.** Its `main` and `dev` branches don't have the build script Xcode Cloud needs. It is proposed in [nightscout/Trio#1914](https://github.com/nightscout/Trio/pull/1914). The Trio form sets the `TRIO_TEAM_ID` variable that script reads. Nobody has set up Trio this way on a real account yet.

The shortcut asks for your GitHub username, looks on GitHub for the build script in your fork, then opens a form on App Store Connect, in your own browser. It uses your existing sign-in there, never sees your password, and sends nothing to us. **Check** changes nothing, **Set up Xcode Cloud** creates the Xcode Cloud product and workflow, and **Start a build** starts a build.

It uses calls that Xcode and the App Store Connect website make but Apple doesn't document, so Apple could change them and it could stop working. EJM0 worked out the setup calls in [nightscout/Trio#1914](https://github.com/nightscout/Trio/pull/1914).

## Files

- `apps.mjs`: what differs between Loop and Trio. The other files are shared.
- `form.js`: the form. This is all the code that runs on Apple's page.
- `shortcut.py`: the shortcut's other steps: the questions, and looking for the build script.
- `page.html`: the guide.
- `build.mjs`: puts the guides and the signed shortcuts in `docs/`. Run `node build.mjs` on a Mac, or `node build.mjs trio` for one app. Signing changes a shortcut file every time, so if an app's form and steps didn't change, restore its shortcut with git.
- `test.mjs`: tests both forms in a browser against a stand-in for Apple's site. Run `node build.mjs`, then `node test.mjs`, and open http://localhost:8765/loop and http://localhost:8765/trio.

## First-time setup (not published yet)

`docs/new/` is for people who have never built Loop. Its shortcut runs twice. On developer.apple.com, `identifiers.js` creates the identifiers and App Group. On App Store Connect, `form.js` creates the app, sets up Xcode Cloud, and offers to add the person to TestFlight.

Tried on a real account: looking everything up, and creating, configuring and deleting a temporary identifier and App Group. Not tried: creating the app, the TestFlight group, and the whole setup on a new account.
