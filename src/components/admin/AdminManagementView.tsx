'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Shield, ShieldAlert, UserPlus, Search, Trash2 } from 'lucide-react';
import { useAppStore } from '@/components/crowflow/store';
import { CLUB_POSITIONS, type SystemRole, type User } from '@/components/crowflow/types';
import { Avatar, RoleBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/CrowButton';
import { ConfirmDeleteModal } from '@/components/ui/ConfirmDeleteModal';
import { Modal } from '@/components/ui/Modal';
import { GoogleSheetsSyncPanel } from './GoogleSheetsSyncPanel';

export function AdminManagementView({ mode = 'overview' }: { mode?: 'overview' | 'users' }) {
  const {
    users,
    clubMembers,
    tasks,
    currentUser,
    isAdmin,
    addMemberByEmail,
    removeMember,
    updateUserRole,
    updateUserPosition,
    switchDemoRole,
    addToast,
  } = useAppStore();

  const [newEmail, setNewEmail] = useState('');
  const [addError, setAddError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    user: User;
    nextRole: SystemRole;
  } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<User | null>(null);

  const unregisteredCandidates = useMemo(
    () => users.filter((u) => u.inClub === false),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return clubMembers;
    return clubMembers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.position.toLowerCase().includes(q)
    );
  }, [clubMembers, searchQuery]);

  if (!isAdmin) {
    return (
      <div className="soft-card rounded-2xl p-8 text-center max-w-lg mx-auto my-8 space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-raised border border-hairline">
          <ShieldAlert className="h-5 w-5 text-[#dc2626] dark:text-[#e5484d]" strokeWidth={1.5} />
        </div>
        <h1 className="text-xl font-medium text-ink-primary">
          Khu vực chỉ dành cho Admin
        </h1>
        <p className="text-sm text-ink-secondary">
          Tài khoản hiện tại không có quyền quản lý thành viên, phân quyền và đồng bộ Google Sheets.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          <Button variant="primary" onClick={() => switchDemoRole('admin')}>
            Chuyển sang Admin (Demo)
          </Button>
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-lg border border-hairline bg-raised px-4 text-sm font-medium text-ink-primary"
          >
            Quay lại trang chủ
          </Link>
        </div>
      </div>
    );
  }

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError('');
    if (!newEmail.trim()) {
      setAddError('Vui lòng nhập email thành viên');
      return;
    }
    const res = addMemberByEmail(newEmail);
    if (!res.ok) {
      setAddError(res.error ?? 'Không thể thêm thành viên');
      return;
    }
    setNewEmail('');
  };

  const confirmRoleChange = () => {
    if (!pendingRoleChange) return;
    const res = updateUserRole(pendingRoleChange.user.id, pendingRoleChange.nextRole);
    if (!res.ok && res.error) {
      addToast({
        title: 'Không thể thay đổi quyền',
        description: res.error,
        variant: 'error',
      });
    }
    setPendingRoleChange(null);
  };

  const handleConfirmDelete = () => {
    if (!pendingDelete) return;
    const res = removeMember(pendingDelete.id);
    if (!res.ok && res.error) {
      addToast({
        title: 'Không thể xóa thành viên',
        description: res.error,
        variant: 'error',
      });
    }
    setPendingDelete(null);
  };

  const adminCount = clubMembers.filter((u) => u.role === 'admin').length;

  const deleteImpact = pendingDelete
    ? (() => {
        const taskCount = tasks.filter((t) => t.assigneeIds.includes(pendingDelete.id)).length;
        return `Thành viên đang được gán ${taskCount} task. Khi xóa, thông tin đăng ký vẫn được giữ lại để thêm lại bằng email sau này.`;
      })()
    : undefined;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-medium text-ink-primary">
            {mode === 'users'
              ? 'Quản lý thành viên & gán chức vụ'
              : 'Quản lý CLB ITSC'}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Thêm thành viên bằng email đã đăng ký, gán chức vụ, phân quyền và xem thống kê Google Sheets
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-secondary">
          <span className="rounded-lg border border-hairline bg-card px-3 py-2 font-mono tabular-nums">
            {clubMembers.length} thành viên
          </span>
          <span className="rounded-lg border border-hairline bg-card px-3 py-2 font-mono tabular-nums">
            {adminCount} Admin
          </span>
        </div>
      </div>

      {/* Add Member Form (Email only — auto-fills profile from registered account) */}
      <section className="soft-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-raised border border-hairline">
            <UserPlus className="h-4 w-4 text-ink-secondary" strokeWidth={1.5} />
          </span>
          <div>
            <h2 className="text-base font-medium text-ink-primary">Thêm thành viên</h2>
            <p className="text-xs text-ink-secondary">
              Chỉ cần nhập email — họ tên, chức vụ và ảnh đại diện sẽ tự động lấy từ tài khoản đã đăng ký
            </p>
          </div>
        </div>

        <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
          <div className="flex-1">
            <label htmlFor="admin-add-email" className="mb-2 block text-xs font-medium text-ink-secondary">
              Email thành viên <span className="text-[#e5484d]">*</span>
            </label>
            <input
              id="admin-add-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="minh.tran@gmail.com"
              className="input-field h-11 sm:h-10 w-full rounded-lg px-3 text-sm"
            />
          </div>
          <Button type="submit" variant="primary" size="md" className="h-11 w-full sm:h-10 sm:w-auto sm:px-6 shrink-0">
            <UserPlus className="h-4 w-4" strokeWidth={1.5} />
            Thêm thành viên
          </Button>
        </form>

        {unregisteredCandidates.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span>Tài khoản đã đăng ký chờ thêm:</span>
            {unregisteredCandidates.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => {
                  setNewEmail(u.email);
                  setAddError('');
                }}
                className="rounded-md border border-hairline bg-raised px-2 py-1 font-mono text-xs text-ink-secondary hover:text-ink-primary hover:border-[var(--border-strong)] transition-colors"
              >
                {u.email}
              </button>
            ))}
          </div>
        )}

        {addError && (
          <p role="alert" className="rounded-lg border border-[#dc2626]/25 dark:border-[#e5484d]/30 bg-[#dc2626]/10 dark:bg-[#e5484d]/15 px-3 py-2 text-xs text-[#b91c1c] dark:text-[#f29598]">
            {addError}
          </p>
        )}
      </section>

      {/* Member Directory Table */}
      <section className="soft-card rounded-2xl overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-hairline p-4 sm:p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-medium text-ink-primary">
              Danh sách thành viên ({filteredUsers.length})
            </h2>
            <p className="text-xs text-ink-secondary">
              Tách biệt Chức vụ (ban trong CLB) và Vai trò hệ thống (Admin / Member)
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted"
              strokeWidth={1.5}
            />
            <input
              id="member-search"
              name="member-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên, email hoặc chức vụ"
              aria-label="Tìm kiếm thành viên"
              className="input-field h-11 sm:h-9 w-full rounded-lg pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        {/* Mobile stacked card list */}
        <div className="divide-y divide-hairline md:hidden">
          {filteredUsers.map((user) => {
            const nextRole: SystemRole = user.role === 'admin' ? 'member' : 'admin';
            const isSelf = currentUser?.id === user.id;
            const isLastAdmin = user.role === 'admin' && adminCount <= 1;
            return (
              <div key={user.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar
                      name={user.name}
                      color={user.avatarColor}
                      avatarUrl={user.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink-primary">{user.name}</p>
                      <p className="break-all text-xs text-ink-secondary">{user.email}</p>
                    </div>
                  </div>
                  <RoleBadge role={user.role} />
                </div>

                <div>
                  <label
                    htmlFor={`mobile-position-${user.id}`}
                    className="mb-1.5 block text-xs font-medium text-ink-muted"
                  >
                    Chức vụ CLB
                  </label>
                  <select
                    id={`mobile-position-${user.id}`}
                    name={`mobile-position-${user.id}`}
                    aria-label={`Đổi chức vụ cho ${user.name}`}
                    value={user.position}
                    onChange={(e) => updateUserPosition(user.id, e.target.value)}
                    className="input-field h-10 w-full rounded-lg px-3 text-sm"
                  >
                    {CLUB_POSITIONS.map((pos) => (
                      <option key={pos} value={pos} className="bg-card text-ink-primary">
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="flex-1"
                    onClick={() => setPendingRoleChange({ user, nextRole })}
                  >
                    <Shield className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                    {user.role === 'admin' ? 'Thu hồi Admin' : 'Cấp quyền Admin'}
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    disabled={isSelf || isLastAdmin}
                    onClick={() => setPendingDelete(user)}
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                    Xóa
                  </Button>
                </div>
              </div>
            );
          })}
          {filteredUsers.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-ink-muted">
              Không tìm thấy thành viên khớp với từ khóa
            </p>
          )}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-raised border-b border-hairline text-xs font-medium text-ink-muted">
                <th className="py-3 pl-5 pr-3">Thành viên</th>
                <th className="py-3 px-3">Email</th>
                <th className="py-3 px-3">Chức vụ CLB</th>
                <th className="py-3 px-3">Vai trò hệ thống</th>
                <th className="py-3 pl-3 pr-5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline text-sm">
              {filteredUsers.map((user) => {
                const nextRole: SystemRole = user.role === 'admin' ? 'member' : 'admin';
                const isSelf = currentUser?.id === user.id;
                const isLastAdmin = user.role === 'admin' && adminCount <= 1;
                return (
                  <tr key={user.id} className="hover:bg-raised/40 transition-colors">
                    <td className="py-3 pl-5 pr-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={user.name}
                          color={user.avatarColor}
                          avatarUrl={user.avatarUrl}
                          size="sm"
                        />
                        <span className="font-medium text-ink-primary whitespace-nowrap">
                          {user.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-sm text-ink-secondary whitespace-nowrap">
                      {user.email}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        id={`position-${user.id}`}
                        name={`position-${user.id}`}
                        aria-label={`Đổi chức vụ cho ${user.name}`}
                        value={user.position}
                        onChange={(e) => updateUserPosition(user.id, e.target.value)}
                        className="input-field h-8 rounded-lg px-2 text-xs"
                      >
                        {CLUB_POSITIONS.map((pos) => (
                          <option key={pos} value={pos} className="bg-card text-ink-primary">
                            {pos}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <RoleBadge role={user.role} />
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        <Button
                          type="button"
                          variant={user.role === 'admin' ? 'secondary' : 'secondary'}
                          size="sm"
                          onClick={() => setPendingRoleChange({ user, nextRole })}
                        >
                          <Shield className="h-4 w-4 text-ink-muted" strokeWidth={1.5} />
                          {user.role === 'admin' ? 'Thu hồi Admin' : 'Cấp quyền Admin'}
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          disabled={isSelf || isLastAdmin}
                          title={
                            isSelf
                              ? 'Không thể tự xóa tài khoản đang đăng nhập'
                              : isLastAdmin
                              ? 'Cần giữ lại ít nhất một Admin'
                              : `Xóa ${user.name} khỏi CLB`
                          }
                          onClick={() => setPendingDelete(user)}
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.5} />
                          Xóa
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-ink-muted">
                    Không tìm thấy thành viên khớp với từ khóa
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <GoogleSheetsSyncPanel />

      <Modal
        open={Boolean(pendingRoleChange)}
        onClose={() => setPendingRoleChange(null)}
        title={
          pendingRoleChange?.nextRole === 'admin'
            ? 'Xác nhận cấp quyền Admin'
            : 'Xác nhận thu hồi quyền Admin'
        }
        size="sm"
      >
        {pendingRoleChange && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-ink-secondary">
              Bạn có chắc muốn{' '}
              {pendingRoleChange.nextRole === 'admin' ? 'cấp quyền Admin cho ' : 'thu hồi quyền Admin của '}
              <strong className="font-medium text-ink-primary">
                {pendingRoleChange.user.name}
              </strong>{' '}
              ({pendingRoleChange.user.email})?
            </p>
            <div className="rounded-lg border border-hairline bg-raised p-3 text-xs text-ink-secondary">
              {pendingRoleChange.nextRole === 'admin'
                ? 'Người dùng sẽ thấy mục Quản lý, có thể tạo dự án và quản lý mọi task.'
                : 'Người dùng sẽ trở về vai trò Member và chỉ xem các dự án, task được phân công.'}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setPendingRoleChange(null)}>
                Hủy
              </Button>
              <Button
                variant={pendingRoleChange.nextRole === 'admin' ? 'primary' : 'danger'}
                onClick={confirmRoleChange}
              >
                Xác nhận
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDeleteModal
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
        entityLabel="thành viên"
        itemName={pendingDelete ? `${pendingDelete.name} (${pendingDelete.email})` : ''}
        impactSummary={deleteImpact}
      />
    </div>
  );
}
