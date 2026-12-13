import { Footer } from '@/app/components/shell/Footer'
import { Header } from '@/app/components/shell/Header'

// Header, page and footer. The pop-out window and the pet lab use their own frame. The start
// page has its own connect button, so it passes `wallet={ false }` to leave it out of the header.
export const Frame = ({ children, credit = true, wallet = true }) => (
  <>
    <Header wallet={wallet} />
    <main className='flex flex-1 flex-col'>{children}</main>
    <Footer credit={credit} />
  </>
)
