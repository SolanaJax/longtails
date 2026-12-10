import { signatureStatusResponse } from '@/app/lib/api/status'

// GET ?signatures=&until=: whether the sent transactions went through.
export const GET = (request) => signatureStatusResponse(request)
