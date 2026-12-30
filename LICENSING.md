# What you can reuse

The [MIT license](LICENSE) covers the project's original code and documentation, including the programs that draw maps and generate samples. Each grant here covers only rights the project holds. It doesn't cover third-party quotations, trademarks or anyone's personal rights.

## The fictional sample

- **Data and stories.** cdeweyx dedicates the original fictional Merrow data and text to the public under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en). This covers the fictional content in `samples/family.json`, `finds.json`, `steps.json`, `steps-looks.json`, `chapters/the-bet.json`, the Places and Timeline JSON under `samples/views/` and the story in `samples/film.mjs`. The same dedication covers the fictional converter examples in `tools/local/merrows.json` and `tools/local/merrows.ged.txt`. The code stays under MIT.
- **Film drawings.** [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) covers the original hills and shores that [the drawing script](samples/film/make.mjs) creates in `samples/film/` (`hills.svg`, `map-far.svg`, `map-near.svg` and both `-small` versions). Credit cdeweyx, link to the [source](samples/film/) and license, and say what you changed. The same terms follow those drawings into rendered images.

No other artwork gets a license here. That includes the sample portraits and pages, the icons, the wordmarks, the case and cloth, and the illustrations in the documentation. The [cloth script](tools/site/cloth.mjs) turns the weave into the WebP inside the case SVG. That conversion doesn't change the rights.

## What's excluded

- **Family material.** No grant covers real trees, names, stories, photos, records or copies of that material in a build. Use material you have permission to share.
- **Unofficial Game of Thrones demo.** The demo's fictional universe, characters, names, story data and watercolor art fall outside all these grants. The project has no affiliation with or endorsement from the rights holders. The MIT license covers the original viewer code only. It grants no franchise rights or permission to redistribute the fan material.
- **Other sources.** A file's presence here doesn't establish ownership or permission to republish it. Before adding art, record who made it, its sources, any generator and applicable terms, and which rights the contributor can grant. A prompt alone doesn't establish [human authorship](https://www.copyright.gov/newsnet/2025/1060.html) in the US.

## What travels with a build

Keep [the software notices](app/public/notices.txt) and [the font license](app/public/fonts/OFL.txt) with the site. Visitors can find both under Everyone → Credits.

- **JavaScript.** The browser receives Preact, including hooks and JSX, and qrcode-generator. Vite adds a preload helper and Rolldown adds runtime code. They all use MIT. The build embeds their notices in the JavaScript before compression.
- **Fonts.** Sorts Mill Goudy and Hanken Grotesk use the SIL Open Font License 1.1. The standalone sign-in template includes its own notice for the embedded Hanken Grotesk subset. Keep these terms with any subsets you distribute.
- **Build tools.** The lockfile also lists platform packages for Lightning CSS (MPL) and sharp with libvips (LGPL). The sample site ships styles and pictures. It doesn't ship those tools. Check their licenses separately if you distribute binaries, dependencies or a development image.
- **Maps.** The Places tools process [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) public domain data and [NOAA NCEI's ETOPO 2022](https://doi.org/10.25921/fd45-gt74) relief model. The stock tool uses [GeoNames](https://www.geonames.org/export/) locally. If you publish GeoNames data, credit GeoNames, link its license and identify changes. Keep source credits for any inputs you use. The film's drawn shores are separate from processed geographic data. No grant here covers outside data, map tiles, scans or extra files you supply.

## Earlier versions

Earlier versions also included these fonts under the [same OFL](app/public/fonts/OFL.txt). Keep their notices if you share those versions.

- Bodoni Moda. Copyright 2020 The Bodoni Moda Project Authors (https://github.com/indestructible-type/Bodoni)
- Besley. Copyright 2020 The Besley Project Authors (https://github.com/indestructible-type/Besley)

Older snapshots can lack notices. Include the applicable licenses when sharing an older copy, or rebuild with current notices. Changing this checkout doesn't update past downloads.
