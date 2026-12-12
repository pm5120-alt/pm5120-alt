# Island portfolio

The published site uses the checked-in game.js bundle. Rebuild from this directory with Node and npm.

    npm install --no-save --no-package-lock three@0.187.0 esbuild@0.28.2
    npx esbuild src.js --bundle --minify --outfile=game.js

The scene uses Three.js and custom procedural models. The name outlines in name.json come from Montserrat Black (900). See the accompanying licenses. The panels read the existing portfolio markup so edits to project details and links apply to both views.

Use ?classic for the HTML page, ?drive to explicitly start driving. Deep links and reduced-motion preferences open the HTML page by default.
