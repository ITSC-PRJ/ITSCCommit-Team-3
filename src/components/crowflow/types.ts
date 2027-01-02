import type { Role as ContractRole, TaskStatus as ContractTaskStatus } from '@/contracts/types';

export type SystemRole = ContractRole;

export const CLUB_POSITIONS = [
  'Chủ nhiệm CLB',
  'Phó Chủ nhiệm',
  'Trưởng ban Chuyên môn',
  'Ban Chuyên môn',
  'Ban Kỹ thuật',
  'Ban Truyền thông',
  'Ban Sự kiện',
  'Ban Thiết kế',
  'Ban Đối ngoại',
] as const;

export type ClubPosition = (typeof CLUB_POSITIONS)[number] | string;

export interface User {
  id: string;
  username: string;
  displayName?: string;
  name: string;
  email: string;
  password: string;
  position: ClubPosition;
  role: SystemRole;
  avatarColor: string;
  avatarUrl?: string;
  zaloId?: string;
  zaloCode: string;
  zaloLinked: boolean;
  joinedAt: string;
  /** False when account is registered but not yet added to (or removed from) the club member list. */
  inClub?: boolean;
}

export type ProjectStatus = 'in_progress' | 'completed';

export interface Project {
  id: string;
  code: string;
  name: string;
  description: string;
  memberIds?: string[];
  deadline: string;
  status: ProjectStatus;
  keywords: string[];
  createdAt: string;
}

export type TaskStatus = ContractTaskStatus;

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
  isHighlighted?: boolean;
}

export interface DiffSegment {
  text: string;
  added: boolean;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  titleHighlighted?: boolean;
  description: string;
  highlightedDescriptionSegments?: DiffSegment[];
  deadline: string;
  status: TaskStatus;
  assignee?: string;
  assigneeIds: string[];
  progressNote?: string;
  submissionUrl?: string;
  createdBy?: string;
  checklist: ChecklistItem[];
  hasUnreadChanges: boolean;
  lastUpdatedAt?: string;
  lastUpdatedBy?: string;
  createdAt: string;
}

export type ReportStatus = 'pending' | 'approved' | 'needs_revision';

export interface TaskReport {
  id: string;
  projectId: string;
  taskId: string;
  authorId: string;
  link?: string;
  fileName?: string;
  fileSize?: number;
  message: string;
  status: ReportStatus;
  createdAt: string;
}

export type BotMessageType = 'zalo_command' | 'system' | 'update' | 'report';

export type ZaloConfirmationStatus = 'pending' | 'confirmed' | 'rejected';

export interface ZaloBotEventMeta {
  sourceChat: string;
  zaloSenderName: string;
  rawZaloText: string;
  /** Chỉ có giá trị sau khi Admin xác nhận và dự án được đưa vào danh sách `projects`. */
  projectId?: string;
  projectCode?: string;
  projectName: string;
  projectDescription?: string;
  projectDeadline: string;
  memberIds?: string[];
  memberCount: number;
  confirmationStatus: ZaloConfirmationStatus;
  confirmedAt?: string;
  confirmedBy?: string;
  editedAt?: string;
  editedBy?: string;
}

export interface BotMessage {
  id: string;
  projectCode?: string;
  senderName: string;
  senderRoleLabel: string;
  content: string;
  type: BotMessageType;
  createdAt: string;
  unread?: boolean;
  readByUserIds?: string[];
  zaloEvent?: ZaloBotEventMeta;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'info';
}

export type ThemeMode = 'dark' | 'light';

export type DemoRolePreset = 'admin' | 'member';

export interface PersistedState {
  users: User[];
  projects: Project[];
  tasks: Task[];
  reports: TaskReport[];
  messages: BotMessage[];
  currentUserId: string | null;
  theme: ThemeMode;
  lastSheetsSyncAt: string;
}
