# Portraits

The About section shows an S / A typographic diptych until real photos are supplied.

To use photos:

1. Get each person's own photo, with their permission to publish it. No AI-generated faces.
2. Crop to **4:5**, ideally **1600 × 2000 px**. Open `crop-guide-4x5.svg` over the photo:
   keep the face inside the dashed safe area and the eyes near the eye line.
   Shubham's frame and Anshul's frame are art-directed differently on the page
   (Anshul's sits lower), so the two photos do not need to match.
3. Export as WebP (quality about 80, under 250 KB) and save as
   `src/portraits/shubham.webp` and `src/portraits/anshul.webp`.
4. In `src/site.config.js`, set `portrait: 'portraits/shubham.webp'` (and the same for Anshul).
   Adjust `portraitPosition` (for example `'50% 30%'`) if the crop needs nudging.
5. Run `npm run build`. Only photos named in the config are copied to `dist/`.

This README and the crop guide are not deployed.
