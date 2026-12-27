// The kinds of screen the Overview has a still for.
const upright = '(max-aspect-ratio: 799999/1000000)', wide = '(min-aspect-ratio: 8/10)' // the map changes its shape at 0.8
/** How much ground, in px, an upright phone's still has below the window. In Safari on an iPhone the page goes on behind the browser's own bar (styles/under.css), 200px
 * of it, and on a small screen that's a bigger part of the picture than at the size it's taken at. */
const BELOW = 264
/** Faces and names keep their own size when a still is laid on another shape of screen, so the common shapes of a computer each have one. The first size is the one it's taken at. No two are ever for the same screen. */
export const KINDS = [
  { name: 'phone', who: 'phone', media: '(max-width: 760px) and (max-aspect-ratio: 52/100)', dpr: 2, q: 62, below: BELOW, sizes: [[390, 844], [360, 800], [375, 812], [402, 874], [412, 915], [430, 932], [440, 956]] },
  { name: 'phone-bars', who: 'phone', media: `(max-width: 760px) and (min-aspect-ratio: 520001/1000000) and (max-aspect-ratio: 629999/1000000)`, dpr: 2, q: 62, below: BELOW, sizes: [[390, 664], [320, 568], [360, 640], [375, 667], [393, 660], [402, 681], [430, 739], [440, 763], [600, 960]] },
  { name: 'phone-low', who: 'phone', media: `(max-width: 760px) and (min-aspect-ratio: 63/100) and ${upright}`, dpr: 2, q: 62, below: BELOW, sizes: [[375, 553]] }, // a small iPhone in Safari
  { name: 'phone-side', who: 'side', media: `${wide} and (max-height: 480px)`, dpr: 2, q: 62, sizes: [[844, 390], [667, 375], [740, 360], [844, 340], [932, 430]] },
  { name: 'tablet', who: 'computer', media: `(min-width: 761px) and ${upright}`, dpr: 2, q: 60, sizes: [[820, 1180], [768, 1024], [810, 1080], [834, 1194], [1024, 1366]] },
  { name: 'lowest', who: 'computer', media: `${wide} and (min-height: 481px) and (max-height: 740px)`, dpr: 2, q: 60, sizes: [[1280, 720], [1024, 700], [1180, 740], [1366, 650], [1536, 730]] }, // under about 740 the map leaves the relations out
  { name: 'low', who: 'computer', media: `${wide} and (min-height: 741px) and (max-height: 800px)`, dpr: 2, q: 60, sizes: [[1440, 790], [1024, 768], [1280, 800], [1366, 768], [1600, 780]] },
  { name: 'middle', who: 'computer', media: `(min-aspect-ratio: 8/10) and (max-aspect-ratio: 1679999/1000000) and (min-height: 801px) and (max-height: 980px)`, dpr: 2, q: 60, sizes: [[1440, 900], [1180, 820], [1280, 900], [1512, 945]] },
  { name: 'middle-wide', who: 'computer', media: `(min-aspect-ratio: 1680/1000) and (min-height: 801px) and (max-height: 980px)`, dpr: 2, q: 60, sizes: [[1512, 860], [1470, 830], [1680, 940], [1728, 960], [1920, 950]] },
  { name: 'high', who: 'computer', media: `(min-aspect-ratio: 8/10) and (max-aspect-ratio: 1679999/1000000) and (min-height: 981px)`, dpr: 1.5, q: 60, sizes: [[1512, 982], [1366, 1024], [1728, 1080], [1920, 1200]] },
  { name: 'high-wide', who: 'computer', media: `(min-aspect-ratio: 1680/1000) and (min-height: 981px)`, dpr: 1.5, q: 60, sizes: [[1920, 1080], [1728, 1000], [2560, 1300], [2560, 1440]] },
]

/** The kinds a set of stills (stills.json) has no picture for, or has one taken for other screens or sizes than the kind says now. */
export const without = (stills) => KINDS.filter((k) => !stills.some((s) => s.media === k.media && JSON.stringify(s.at.map(([w, h]) => [w, h])) === JSON.stringify(k.sizes))).map((k) => k.name)
