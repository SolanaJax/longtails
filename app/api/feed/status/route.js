import { signatureStatusResponse } from '@/app/lib/api/status'

// GET ?signatures=&until=: whether the sent feed went through.
export const GET = (request) => signatureStatusResponse(request)
