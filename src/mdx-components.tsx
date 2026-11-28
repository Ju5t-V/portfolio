import type { MDXComponents } from 'mdx/types'
import { ConfirmBadge } from '@/components/work/ConfirmBadge'

const components: MDXComponents = {
  h2: (props) => <h2 className="work-h2" {...props} />,
  h3: (props) => <h3 className="work-h3" {...props} />,
  p: (props) => <p className="work-p" {...props} />,
  ul: (props) => <ul className="work-list" {...props} />,
  ol: (props) => <ol className="work-list" {...props} />,
  a: (props) => <a className="work-link" {...props} />,
  Confirm: ConfirmBadge,
}

export function useMDXComponents(): MDXComponents {
  return components
}
