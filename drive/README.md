# Island portfolio

The published site uses the checked-in game.js bundle. Rebuild from this directory with Node and npm.

    npm install --no-save --no-package-lock three@0.187.0 @dimforge/rapier3d-compat@0.21.0 esbuild@0.28.2
    npx esbuild src.js --bundle --minify --outfile=game.js

The scene uses Three.js and custom procedural models. The name outlines in name.json come from Montserrat Black (900). See the accompanying licenses. The panels read the existing portfolio markup so edits to project details and links apply to both views.

Use ?classic for the HTML page, ?drive to explicitly start driving. Deep links and reduced-motion preferences open the HTML page by default.


Vehicle design references Bruno Simon's folio-2025 PhysicsVehicle controller. The original island implementation uses Rapier for chassis, wheel rays, collisions and props. drive/maths.mjs includes Bruno Simon's MIT-licensed math helpers used for steering, acceleration and camera zoom. See Bruno-Simon.txt, Rapier.txt and https://github.com/brunosimon/folio-2025 for credits and terms.

Drive east past Projects to reach all nine exhibits. Press N for night lighting, hold H for raised suspension, and use the map to jump to an exhibit.
