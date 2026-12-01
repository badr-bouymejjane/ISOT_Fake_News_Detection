# Local Veriscope fonts

The existing Inter and Manrope font families are bundled locally so the visual design works without internet access.

- Inter variable, normal style, weights 100–900.
- Manrope variable, normal style, weights 200–800.
- Latin and Latin-extended WOFF2 subsets, obtained from Google Fonts.
- Unmodified font binaries; both families are redistributed under the SIL Open Font License 1.1.

See `inter-OFL.txt` and `manrope-OFL.txt` for the copyright notices, reserved names where applicable, and full redistribution terms.

Source catalogs:

- https://fonts.google.com/specimen/Inter
- https://fonts.google.com/specimen/Manrope
- https://github.com/google/fonts/tree/main/ofl/inter
- https://github.com/google/fonts/tree/main/ofl/manrope

These source links are documentation only. The application loads the WOFF2 files from this directory, not a remote font service.

The directory's `.gitattributes` keeps the small WOFF2 assets as ordinary Git files rather than Git LFS pointers, so an exported archive or regular clone contains the actual font data.
