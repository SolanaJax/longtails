import { LoadFailed } from '@/app/components/habitat/LoadFailed'
import { Frame } from '@/app/components/shell/Frame'

export default function NotFound() {
  return (
    <Frame credit={false} wallet={false}>
      <LoadFailed message='This link leads to a missing page. Check the link or start again.' />
    </Frame>
  )
}
