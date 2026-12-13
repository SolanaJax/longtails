const CHECK = 'M1 6h2v2h2V6h2V4h2V2h2v4H9v2H7v2H5v1H3V9H1z'
const CROSS = 'M1 1h3v2h2v1h1V3h1V1h3v3H9v2h1v2h1v3H8V9H6V8H5v1H4v2H1V8h2V6H2V4H1z'

export const AnswerMark = ({ right }) => (
  <span className='answer-mark' data-verdict={right ? 'right' : 'wrong'} aria-hidden='true'>
    <svg width='24' height='24' viewBox='0 0 12 12' shapeRendering='crispEdges'>
      <path d={right ? CHECK : CROSS} fill='currentColor' />
    </svg>
  </span>
)
