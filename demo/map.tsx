import type { ComponentChildren } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { places, type Place } from './places.ts'

// A schematic on a 700 × 940 sheet. The washes continue into the margins on
// wide screens. No tiles, geographic data, character motion or animation loop.
const coast = new Path2D(`M225 -550 L214 11 244 36 239 71 227 82 194 89 191 109 217 116 220 142 200 160 170 153
  145 184 162 192 185 181 177 207 202 214 183 242 194 268 233 269 241 300 265 295
  278 318 261 334 272 356 286 354 280 375 260 390 244 383 227 394 224 421 204 429
  215 447 194 468 152 470 144 498 123 510 139 537 151 532 149 577 126 598 144 618
  114 644 105 632 86 658 110 675 94 716 117 723 121 754 140 762 153 791 180 798
  207 787 219 813 192 831 220 851 261 843 278 866 308 855 340 876 380 860 401 878
  457 862 461 845 534 828 553 804 514 813 487 797 462 808 458 787 424 794 392 775
  358 781 362 759 390 749 422 759 445 740 470 738 481 716 508 710 483 681 464 685
  450 658 418 652 410 634 439 622 470 624 488 584 466 595 446 583 449 558 481 563
  508 546 531 528 501 517 500 502 530 494 547 471 528 470 551 449 515 460 537 426
  504 443 516 407 480 429 474 412 449 408 428 391 415 412 395 391 372 404 351 382
  363 354 352 341 357 313 375 308 389 326 396 306 421 313 435 290 479 283 495 255
  512 254 527 231 511 212 547 228 567 223 558 205 530 189 503 181 493 151 454 141
  449 98 481 91 480 58 500 36 498 -550Z M173 406l-17 26 17 18 13-32z M135 419l-10 9 17 9z
  M525 695l-10 33 18-8 9-22z M502 579l-9 17 18-6z M139 206l-18 18 19 6 13-12z`)

function paint(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d', { willReadFrequently: true })!
  const scale = Math.min(2, devicePixelRatio)
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (!w || !h) return
  canvas.width = w * scale
  canvas.height = h * scale
  c.scale(scale, scale)
  const bounds = canvas.parentElement!.querySelector('.sheet-map')!.getBoundingClientRect()
  const unit = bounds.height / 940
  c.translate(bounds.left - canvas.getBoundingClientRect().left, bounds.top - canvas.getBoundingClientRect().top)
  c.scale(unit, unit)
  let seed = 812
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const wash = (x: number, y: number, radius: number, color: string) => {
    const g = c.createRadialGradient(x,y,0,x,y,radius)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0,7) + '00')
    c.fillStyle = g
    c.fillRect(x-radius,y-radius,radius*2,radius*2)
  }
  c.fillStyle = '#c4d7df'
  c.fillRect(-3000,-3000,7000,7000)
  for (let i=0;i<550;i++) wash(random()*2200-650,random()*1300-180,40+random()*195,i%3 ? '#f7faf84a' : '#52789842')
  c.lineJoin = 'round'
  for (const width of [68,44,29,17,9,4]) {
    c.strokeStyle = '#40698123'
    c.lineWidth = width
    c.stroke(coast)
    c.strokeStyle = '#f9faf6b0'
    c.lineWidth = .8
    c.setLineDash([1+random()*17,2+random()*12])
    c.stroke(new Path2D(coast))
    c.setLineDash([])
  }
  c.save()
  c.clip(coast)
  const earth = c.createLinearGradient(0,70,0,830)
  for (const [n, color] of ['#f7f9fa','#e3e7de','#b7c6aa','#c9cdaa','#e6cc9e'].entries()) earth.addColorStop(n/4,color)
  c.fillStyle = earth
  c.fill(coast)
  for(let i=0;i<1700;i++) {
    const x=random()*550+70, y=random()*950
    wash(x,y,random()*69+4,i%3 ? '#fff8ee50' : y<300 ? '#576d8960' : y<700 ? '#466d5059' : '#99593652')
  }
  function ink(path: Path2D, color: string, width: number) {
    c.lineWidth=width; c.strokeStyle=color; c.stroke(path)
  }
  const river = new Path2D(`M298 187Q275 202 306 245 T371 289L385 331 M265 425Q310 440 318 493 T413 540
    M208 508Q274 472 313 521T430 540 M228 553Q274 506 322 526 M254 597Q305 604 329 628T450 637
    M282 667Q198 690 164 750T110 773 M399 812Q450 829 497 807`)
  ink(river,'#f3f6ed',5); ink(river,'#567987',2.8)
  for (const [x,y,dx,dy,n] of [[256,75,2,9,14],[231,227,2,8,11],[432,410,-2,8,14],[173,487,3,7,16],[215,766,9,1,21],[350,803,8,-1,12]]) {
    for(let i=0;i<n;i++) {
      const a=x+i*dx+random()*25, b=y+i*dy+random()*14, r=11+random()*14
      const peak=new Path2D(`M${a-r} ${b}l${r*.48} ${-r*.38} ${r*.52} ${-r*.8} ${r*.48} ${r*.82} ${r*.62} ${r*.39}`)
      c.fillStyle='#f6f3e8'; c.fill(peak); ink(peak,'#596771',1)
      const shade=new Path2D(`M${a} ${b-1.15*r}l${r*.45} ${r*.81} ${r*.6} ${r*.4} ${-r} -3z`)
      c.fillStyle='#6c7a8790'; c.fill(shade)
      for(let s=0;s<6;s++) ink(new Path2D(`M${a+1+s} ${b-r+s*2}l${random()*6} 6`),'#384d6573',.8)
    }
  }
  for(const [x,y,r] of [[380,156,64],[453,217,48],[225,200,30],[314,346,29],[323,464,46],[365,560,34],[393,690,42],[220,654,53]]) {
    for(let i=0;i<100;i++) {
      const a=x+(random()-random())*r*1.6, b=y+(random()-random())*r*1.9, z=3+random()*7
      const pine=new Path2D(`M${a} ${b}l${z*.32} ${z}h${-z*.64}z`)
      c.fillStyle='#34574965'; c.fill(pine); ink(pine,'#24453d78',.65)
    }
  }
  const wall = new Path2D('M217 84 Q365 78 484 85')
  ink(wall,'#445a6d',7); ink(wall,'#f7fbff',4)
  c.restore()
  ink(coast,'#304657',1.6)
  // Uneven paper grain, fixed across redraws.
  const paper=c.getImageData(0,0,canvas.width,canvas.height)
  for(let i=0;i<paper.data.length;i+=4) {
    const d=(random()+random()-1)*13
    for(let j=0;j<3;j++) paper.data[i+j]+=d
  }
  c.putImageData(paper,0,0)
}

export function Geography({ selected, link, portraits }: {
  selected?: Place
  link: (id: Place) => string
  portraits?: (id: Place) => ComponentChildren
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => paint(canvas.current!))
    })
    observer.observe(canvas.current!)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [])
  return <div class="geography">
    <canvas ref={canvas} aria-hidden="true" />
    <div class="sheet-map">
      <span class="north">The North</span><span class="sea">Narrow Sea</span><span class="south">Dorne</span>
      {(Object.keys(places) as Place[]).map(id => {
        const p = places[id]
        return <div key={id} class={'site ' + id} style={{ left: p.x + '%', top: p.y + '%' }}>
          <a href={link(id)} class="pin" aria-current={selected === id ? 'location' : undefined}><i />{p.name}</a>
          {portraits?.(id)}
        </div>
      })}
    </div>
    <small>Stylized map</small>
  </div>
}
