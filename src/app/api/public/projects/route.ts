import { getPublicProjects } from '@/lib/content';
import { handle } from '@/lib/http';
export async function GET() { return handle(async () => ({ data: await getPublicProjects() })); }
