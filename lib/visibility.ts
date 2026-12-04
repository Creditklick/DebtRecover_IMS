import prisma from '@/lib/prisma';

/**
 * Which users' records a requester may see.
 *  - admin   → { all: true }
 *  - manager → self + direct subordinates + agents in portfolios they manage
 *  - agent / any other role → only self
 *  - missing / unknown requester → nothing (ids: [])
 */
export type Visibility = { all: true; ids: null } | { all: false; ids: number[] };

export async function getVisibleUserIds(requesterId: string | null | undefined): Promise<Visibility> {
  const rId = Number(requesterId);
  if (!requesterId || !Number.isInteger(rId) || rId <= 0) return { all: false, ids: [] };

  const user = await prisma.user.findUnique({
    where: { id: rId },
    select: {
      id: true,
      role: true,
      subordinates: { select: { id: true } },
      portfoliosManaged: { select: { agents: { select: { id: true } } } },
    },
  });
  if (!user) return { all: false, ids: [] };

  const role = (user.role || '').toLowerCase();
  if (role === 'admin') return { all: true, ids: null };

  if (role === 'manager') {
    const ids = new Set<number>([user.id]);
    user.subordinates.forEach(s => ids.add(s.id));
    user.portfoliosManaged.forEach(p => p.agents.forEach(a => ids.add(a.id)));
    return { all: false, ids: Array.from(ids) };
  }

  return { all: false, ids: [user.id] };
}
