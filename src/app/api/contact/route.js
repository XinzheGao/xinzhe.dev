import { handleContact } from '@/lib/contact.mjs'

export async function POST(request) {
  return handleContact(request)
}
