/** Where the two pieces meet, from the top: how far down, and how far across. A smooth line through these. */
const MEET = [[-240, 1010], [-40, 990], [100, 978], [210, 962], [330, 916], [450, 816], [550, 760], [650, 728], [760, 706], [940, 690], [1140, 676]]
export const meet = (y) => {
  let i = 0; while (i < MEET.length - 2 && y > MEET[i + 1][0]) i++
  const g = (j) => { const a = MEET[Math.max(0, j - 1)], b = MEET[Math.min(MEET.length - 1, j + 1)]; return (b[1] - a[1]) / (b[0] - a[0]) }
  const [a, b] = [MEET[i], MEET[i + 1]], h = b[0] - a[0], t = (y - a[0]) / h, t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * h * g(i) + (-2 * t3 + 3 * t2) * b[1] + (t3 - t2) * h * g(i + 1)
}
