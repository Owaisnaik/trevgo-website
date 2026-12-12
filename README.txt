TREVGO — Move with the city

Static marketing site. Run python3 -m http.server from the repository root.
Open http://localhost:8000/ to check the homepage. No build step is needed.

index.html is the homepage. Edit styles.css and script.js for shared appearance
and interactions. The main marketing pages retain a wide desktop canvas on
phones. The policy pages keep their existing device-width viewports.

The opening sequence uses layered SVG and three local photographs. It cycles
every 8.5 seconds until a visitor chooses a scene. Pause stops motion and the
road films. The reduced-motion setting disables automatic playback. The ride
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
- Check both film controls and the launch and partner contact topics.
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
