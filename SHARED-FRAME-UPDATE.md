# Shared broadcast frame update
All overlay elements now use a centered, fitted 16:9 programme canvas. Score strips use 0% horizontal and 2% bottom safe margins; all SVG iframes fill that same canvas. Four large cards (Target, Need Run, Worm, Manhattan) are vertically centered. Dynamic summary/squad cards are centered. Existing scoring and graphic visibility logic is unchanged.
For streaming, use a 16:9 browser source (1920x1080 recommended), fit the whole source without cropping or independently positioning the scoreboard.
Validation: 139 Node tests passed (layout assertions updated to match edge-to-edge frame contract); Chromium layout geometry checked at 1920x1080, 1722x820, 1280x720, 844x390, and 390x844. No live Netlify or mobile encoder test.
