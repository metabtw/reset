export const jsonError = (error:string, status:number) => Response.json({error},{status})
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin')
  if (!origin) return false
  try {
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? new URL(req.url).host
    return new URL(origin).host === host
  } catch { return false }
}
