// The kinds of screen the Overview has a still for.
const upright = '(max-aspect-ratio: 7999/10000)', wide = '(min-aspect-ratio: 8/10)' // the map changes its shape at 0.8
/** The first size is the one it's taken at. No two are ever for the same screen. */
export const KINDS = [
  { name: 'phone', who: 'phone', media: '(max-width: 760px) and (max-aspect-ratio: 52/100)', dpr: 2, q: 62, sizes: [[390, 844], [360, 800], [375, 812], [402, 874], [412, 915], [430, 932], [440, 956]] },
  { name: 'phone-bars', who: 'phone', media: `(max-width: 760px) and (min-aspect-ratio: 5201/10000) and ${upright}`, dpr: 2, q: 62, sizes: [[390, 664], [320, 568], [360, 640], [375, 553], [375, 667], [402, 681], [430, 739], [440, 763], [600, 960]] },
  { name: 'phone-side', who: 'phone', media: `${wide} and (max-height: 480px)`, dpr: 2, q: 62, sizes: [[844, 390], [667, 375], [740, 360], [844, 340], [932, 430]] },
  { name: 'tablet', who: 'computer', media: `(min-width: 761px) and ${upright}`, dpr: 2, q: 60, sizes: [[820, 1180], [768, 1024], [810, 1080], [834, 1194], [1024, 1366]] },
  { name: 'low', who: 'computer', media: `${wide} and (min-height: 481px) and (max-height: 800px)`, dpr: 2, q: 60, sizes: [[1280, 720], [1024, 700], [1180, 740], [1366, 768], [1440, 790], [1536, 730]] },
  { name: 'middle', who: 'computer', media: `${wide} and (min-height: 801px) and (max-height: 980px)`, dpr: 2, q: 60, sizes: [[1440, 900], [1180, 820], [1280, 900], [1512, 860], [1680, 940], [1920, 950]] },
  { name: 'high', who: 'computer', media: `${wide} and (min-height: 981px)`, dpr: 1.5, q: 60, sizes: [[1920, 1080], [1366, 1024], [1512, 982], [1728, 1080], [1920, 1200], [2560, 1300], [2560, 1440]] },
]
