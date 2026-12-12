TREVGO — Bike, auto and taxi rides

Static marketing site. Run python3 -m http.server from the repository root.
Open http://localhost:8000/ to check the homepage. No build step is needed.

index.html is the homepage. Edit styles.css and script.js for shared appearance
and interactions. All pages use device-width viewports. At widths up to
760px the interactive scenes stack vertically. Mobile chapter navigation
uses Scenes, while the menu button opens site links. On narrow screens the
road and lake are framed around the center, and the pickup map around the route.

The second scene uses layered SVG and three local photographs. It cycles
every 8.5 seconds until a visitor chooses a scene. Pause stops motion and the
road film. The reduced-motion setting disables automatic playback. The ride
selector and the concept phone share a selection. Neither requests a booking.
The enquiry form opens an email draft and sends nothing on its own.

Assets
- Images and road footage from the existing TREVGO site in assets/.
- DM Sans and Instrument Serif Italic from github.com/google/fonts, distributed
  with their SIL Open Font Licenses under assets/fonts/.
- Original photo sources, rights and service claims should be checked by the
  site owner before public use.

Preview checklist
- Cycle the hero in both directions and pause it. Check reduced motion.
- Pick a ride in the phone. Follow Explore to the matching ride panel.
- Check the film control and the launch and partner contact topics.
- Test clean URLs on Cloudflare Pages. The policy pages use root-relative
  links, including /delete-account, which requires a separate route.

Interactive chapters
- The hero and ride explorer accept horizontal swipes. The hero also responds
  to touch with a brief light trail. The scene arrows work with a keyboard.
- In City drive, use a finger, pointer or arrow keys to steer. Change the sky
  or toggle Boost. This is an illustrated drive, with no location data.
- In Route studio, draw on the map or select a preset and replay it. Paths
  are local to the current page. Use the area outside the map to scroll.
- Swipe the stack of four city photos or use the previous and next controls.
- Touch the TREVGO dots or press Scatter the lights to animate the wordmark.
- Source files are index.html, motion.css and motion.js plus the shared CSS
  and JavaScript. Run python3 preview.py after edits to refresh the preview.

Cinematic edition
- The website opens on Chase the light at dawn. The Tunnel switch enters
  a second view of the road. Both views react to steering and Boost.
- The Scenes menu links to eight interactive chapters. Escape closes
  the menu. Both pause buttons control the same motion preference.
- Wipe the Monsoon window, adjust the weather or clear and restore the glass.
- Tap Lantern lake or use the controls to launch lanterns and fireworks.
- The new visuals are drawn locally. No tracking or location permissions
  are needed. The downloadable homepage demo embeds the media and links
  to trevgo.in for supporting pages.
- On the road shares the app preview selection. Swipe or select a time.
- Night pickup is an illustrated driver demo. Try Drive to pickup, pause,
  resume and replay. Reduced motion jumps directly to the arrival state.

Glass navigation
- On phones and tablets, Desktop switches the viewport to 1280 CSS pixels.
  Mobile returns to the responsive layout. The choice persists when the
  browser allows local storage. Pinch zoom remains available.
- The footer groups expand on small screens. The Scenes menu highlights
  the visible chapter. Transitions between sections ignore pointer input.
