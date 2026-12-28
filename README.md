# Build Loop with Xcode Cloud

This is still in testing.

People who already build Loop with GitHub can use this to set up Xcode Cloud from an iPhone, without a Mac. The guide is at https://loopkit.github.io/xcode-cloud-setup/.

The shortcut asks for your GitHub username, looks on GitHub for the build script in your fork, then opens a form on App Store Connect, in your own browser. It uses your existing sign-in there, never sees your password, and sends nothing to us. **Check** changes nothing, **Set up Xcode Cloud** creates the Xcode Cloud product and workflow, and **Start a build** starts a build.

It uses calls that Xcode and the App Store Connect website make but Apple doesn't document, so Apple could change them and it could stop working. EJM0 worked out the setup calls in [nightscout/Trio#1914](https://github.com/nightscout/Trio/pull/1914).

## Files

- `loop-xcode-cloud.js`: the form. This is all the code that runs on Apple's page.
- `shortcut.py`: the shortcut's other steps: the questions, and looking for the build script.
- `page.html`: the guide.
- `build.mjs`: puts the guide and the signed shortcut in `docs/`. Run `node build.mjs` on a Mac.
- `test.mjs`: tests the form in a browser against a stand-in for Apple's site. Run `node build.mjs`, then `node test.mjs`, and open http://localhost:8765/.
