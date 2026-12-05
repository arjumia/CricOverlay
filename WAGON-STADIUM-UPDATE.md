# Wagon stadium image update

The on-air WAGON graphic now uses the original supplied 1672 × 941 JPEG (`public/assets/images/wagon-stadium.jpg`) in the existing full-frame 16:9 canvas. The image is not cropped; the original OFF SIDE / LEG SIDE labels are retained. The existing blue four and yellow curved six lines are retained, with trajectory coordinates calibrated to the photographed pitch centre and approximate elliptical boundary. The existing boundary picker, scoring, player-position graphic, other cards and scoreboard layouts remain unchanged.

Verification: Node syntax check and 139 automated tests passed (including updated image and trajectory checks). Browser navigation was blocked by the test environment; live Netlify and mobile broadcasting apps have not been tested.
