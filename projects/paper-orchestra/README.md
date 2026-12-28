# Paper Orchestra

A small digital print studio. Separate an image into two dot screens, inspect the ink layers, offset one of them and export a printable pair of black stencils alongside a color proof.

[Open the press](https://winterlabs.srv1165436.hstgr.cloud/paper-orchestra/) · [Watch the demo](https://winterlabs.srv1165436.hstgr.cloud/paper-orchestra/watch.html) · [InnovArt 2027](https://innovart2027.devpost.com/)

## Try the press

1. Start with the supplied coastal illustration. Select **Plate A** to isolate the cobalt sea, then **Plate B** for the vermilion sun.
2. Return to **Composite**. Increase dot spacing from 5 to 24 pixels and zoom in. The same tones are now made from larger clusters of dots.
3. Rotate plate B. Move the horizontal slider right and the vertical slider up. Watch the white gap and dark overlap along the bird’s wing.
4. Use the reset arrow to restore the starting settings. Choose another ink pair or select **Open image** to use a local file.
5. **Export prints** downloads a ZIP. It contains proof.png, plate-a.png, plate-b.png and settings.json.

The stencil sheets share an origin. Print both at the same size. Black pixels mark ink. Align the four crosses, then reproduce the proof’s offset on plate B if you want the deliberate shift. The separate plate previews use the selected ink color for clarity. Exported masks contain only black and white.

## Run and verify

Serve this directory with `python -m http.server 8080 --bind 127.0.0.1`, then open [localhost](http://127.0.0.1:8080/). Run `node --test press.test.mjs` with Node 22 or newer. No package installation, sign-in or remote processing is needed.

Tests check transparent pixels, solid inks, tint area at three screen angles, registration, output sizes, metadata and ZIP CRCs. The browser workflow independently decodes exported PNGs, checks their palettes and tests that registration changes the composite while both stencil files remain byte-identical.

## Method

**Color separation.** The press builds a 17 × 17 × 17 RGB lookup table. Each color bin is compared with 289 combinations of two ink coverages. The lowest weighted squared RGB error wins. The simulated overprint multiplies the two channels’ reflectance over paper. Changing inks recomputes this table and the separation.

**Halftone.** For each pixel, the engine rotates into the coordinates of a repeating square cell. It measures the area inside a centered circle, subtracting the four circular segments as the dot grows beyond the cell edges. Comparing this area with the desired coverage creates a binary exposure mask. Plate A stays at 15 degrees. Plate B can rotate independently.

**Registration.** A signed integer offset shifts only the second mask during compositing. Pixels beyond the image edge are clipped. The source masks remain aligned. Cached thresholds and tone separations keep registration adjustments inexpensive.

**Files.** The work area is 960 × 1200 pixels on a 1040 × 1300 sheet. The exported PNGs are stored as ZIP entries with a CRC for each. A settings file records the inks, dimensions, spacing, angles and proof offsets. It contains no source filename or pixels.

## Limits and credits

This is a screen simulation. Physical paper, ink transparency, dot gain and press tolerances can change the result. Match dots by eye or print a sample first. The tool fits JPEG, PNG or WebP files up to 12 MiB and 32 megapixels inside a fixed portrait sheet. Very small dot pitches may show moiré or aliasing. Imported files remain in the current browser session. Reloading clears edits.

OpenAI Codex created the original separation algorithm implementation, interface, tests, documentation and Motion Studio composition for Ayush Ojha. OpenAI ImageGen created the visual concept and supplied original coastal artwork. [Inter](assets/OFL-inter.txt) and [IBM Plex Mono](assets/OFL-ibm-plex-mono.txt) are bundled under their SIL Open Font Licenses. The short uses the production print masks and browser captures, with synthesized sound effects from [Motion Studio](https://github.com/sarupurisailalith/motion-studio). No music. Winter Labs supplies the shared test, packaging, video and hosting tools.
