import { PetStyles } from '@/app/components/pet/PetStyles'

export default function LabLayout({ children }) {
  return (
    <>
      <PetStyles />
      {children}
    </>
  )
}
