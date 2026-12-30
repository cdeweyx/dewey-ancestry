import cloth from '../art/the-deweys-case.svg?raw'
import '../styles/case.css'

/** The site's name: a small cloth case for a folded map, the same in every view. Any other name, like the made-up family's, is set on the same cloth. */
export const Case = ({ title }: { title: string }) => import.meta.env.MODE !== 'sample' && title === 'The Deweys'
  ? <span class="dw-case" dangerouslySetInnerHTML={{ __html: cloth }} />
  : <span class="dw-case is-set"><span>{title}</span></span>
