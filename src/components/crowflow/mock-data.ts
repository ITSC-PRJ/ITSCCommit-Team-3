import type { PersistedState } from '@/components/crowflow/types';

const DAY = 24 * 60 * 60 * 1000;

function offsetISO(baseMs: number, deltaMs: number): string {
  return new Date(baseMs + deltaMs).toISOString();
}

export function createInitialSeed(baseNowMs: number = Date.now()): PersistedState {
  // Chỉ giữ 5 tài khoản đăng nhập cho giao diện UI/UX.
  const users = [
    {
      id: 'u-admin-1',
      username: 'dung',
      displayName: 'Dũng',
      name: 'Dũng',
      email: 'dung@itsc.edu.vn',
      password: 'itsc2026',
      position: 'Chủ nhiệm CLB',
      role: 'admin' as const,
      avatarColor: '#5B5BD6',
      zaloCode: 'CF-DUNG-8421',
      zaloLinked: true,
      joinedAt: offsetISO(baseNowMs, -180 * DAY),
    },
    {
      id: 'u-admin-2',
      username: 'huy',
      displayName: 'Huy',
      name: 'Huy',
      email: 'huy@itsc.edu.vn',
      password: 'itsc2026',
      position: 'Phó Chủ nhiệm',
      role: 'admin' as const,
      avatarColor: '#4E4EC4',
      zaloCode: 'CF-HUY-3094',
      zaloLinked: true,
      joinedAt: offsetISO(baseNowMs, -172 * DAY),
    },
    {
      id: 'u-mem-1',
      username: 'kien',
      displayName: 'Kiên',
      name: 'Kiên',
      email: 'kien@itsc.edu.vn',
      password: 'itsc2026',
      position: 'Ban Chuyên môn',
      role: 'member' as const,
      avatarColor: '#6E6EE0',
      zaloCode: 'CF-KIEN-5172',
      zaloLinked: true,
      joinedAt: offsetISO(baseNowMs, -140 * DAY),
    },
    {
      id: 'u-mem-2',
      username: 'dung.tv',
      displayName: 'Dung',
      name: 'Dung',
      email: 'dung.tv@itsc.edu.vn',
      password: 'itsc2026',
      position: 'Ban Truyền thông',
      role: 'member' as const,
      avatarColor: '#43389E',
      zaloCode: 'CF-DUNG-6620',
      zaloLinked: true,
      joinedAt: offsetISO(baseNowMs, -125 * DAY),
    },
    {
      id: 'u-mem-3',
      username: 'hoang',
      displayName: 'Hoàng',
      name: 'Hoàng',
      email: 'hoang@itsc.edu.vn',
      password: 'itsc2026',
      position: 'Ban Kỹ thuật',
      role: 'member' as const,
      avatarColor: '#6366F1',
      zaloCode: 'CF-HOANG-1948',
      zaloLinked: false,
      joinedAt: offsetISO(baseNowMs, -110 * DAY),
    },
  ];

  // Để trống toàn bộ dữ liệu để thành viên team nối backend / Google Sheets.
  return {
    users,
    projects: [],
    tasks: [],
    reports: [],
    messages: [],
    currentUserId: 'u-admin-1',
    theme: 'dark',
    lastSheetsSyncAt: '',
  };
}
