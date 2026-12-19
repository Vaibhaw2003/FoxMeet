import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Link2,
  MessageSquare,
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Plus,
  Search,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/useAuthStore';
import { useChatStore } from '@/store/useChatStore';
import { useCall } from '@/hooks/useCall';
import { useDebounce } from '@/hooks/useDebounce';
import { userService } from '@/services/userService';
import { contactService } from '@/services/contactService';
import { callService } from '@/services/callService';
import { conversationService } from '@/services/conversationService';
import { extractMeetingCode } from '@/utils/validators';
import { formatDuration, formatRelativeDate } from '@/utils/formatters';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Avatar from '@/components/common/Avatar';
import Button from '@/components/common/Button';
import { getConversationMeta } from '@/components/chat/ConversationList';
import CreateMeetingModal from '@/components/meetings/CreateMeetingModal';
import { Spinner } from '@/components/common/Feedback';

export function DashboardPage() {
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const myId = String(currentUser?._id || currentUser?.id || '');
  const { conversations, onlineUsers, fetchConversations, upsertConversation } = useChatStore();
  const { initiateCall } = useCall();

  const [joinInput, setJoinInput] = useState('');
  const [createMeetingOpen, setCreateMeetingOpen] = useState(false);

  const [userSearch, setUserSearch] = useState('');
  const debouncedSearch = useDebounce(userSearch, 300);
  const [searchResults, setSearchResults] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);

  const [contacts, setContacts] = useState([]);
  const [recentCalls, setRecentCalls] = useState([]);
  const [activities, setActivities] = useState([]);
  const [loadingOverview, setLoadingOverview] = useState(true);

  const loadDashboardData = useCallback(async () => {
    setLoadingOverview(true);
    try {
      await fetchConversations();
      const [contactsRes, callsRes, activityRes] = await Promise.all([
        contactService.getContacts().catch(() => []),
        callService.getCallHistory({ limit: 5 }).catch(() => []),
        userService.getActivity().catch(() => []),
      ]);

      setContacts(Array.isArray(contactsRes) ? contactsRes : contactsRes?.contacts || []);
      setRecentCalls(Array.isArray(callsRes) ? callsRes : callsRes?.calls || []);
      setActivities(Array.isArray(activityRes) ? activityRes : activityRes?.activities || []);
    } finally {
      setLoadingOverview(false);
    }
  }, [fetchConversations]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    if (!debouncedSearch.trim()) {
      setSearchResults([]);
      return;
    }
    let active = true;
    setSearchingUsers(true);
    userService
      .searchUsers(debouncedSearch.trim())
      .then((data) => {
        if (active) setSearchResults(Array.isArray(data) ? data : data?.users || []);
      })
      .catch(() => {
        if (active) setSearchResults([]);
      })
      .finally(() => {
        if (active) setSearchingUsers(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedSearch]);

  const handleJoinMeeting = (e) => {
    e.preventDefault();
    const code = extractMeetingCode(joinInput);
    if (!code) {
      toast.error('Enter a meeting ID or invitation URL.');
      return;
    }
    navigate(`/meetings/${encodeURIComponent(code)}`);
  };

  const handleOpenChatWithUser = async (targetUser) => {
    try {
      const data = await conversationService.createDirectConversation(
        targetUser._id || targetUser.id
      );
      const conv = data?.conversation || data;
      upsertConversation(conv);
      navigate(`/chats/${conv._id}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to open chat.'));
    }
  };

  const handleAddContact = async (targetUser) => {
    try {
      await contactService.addContact(targetUser._id || targetUser.id);
      toast.success(`${targetUser.fullName} added to contacts`);
      loadDashboardData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to add contact.'));
    }
  };

  const normalizedContacts = contacts.map((item) => item.contact || item.user || item);
  const onlineContacts = normalizedContacts.filter((c) =>
    onlineUsers.includes(String(c._id || c.id))
  );

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 space-y-6">
      {/* Hero + Meeting Quick Actions */}
      <div className="rounded-3xl bg-gradient-to-br from-[#151F30] via-[#1E293B] to-[#151F30] border border-[#2A374C] p-6 sm:p-8 shadow-fox-card">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#F97316]/15 border border-[#F97316]/30 px-3 py-1 text-xs font-semibold text-[#FB923C]">
              🦊 Connect. Talk. Meet.
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#F8FAFC]">
              Hello, {currentUser?.fullName?.split(' ')[0] || currentUser?.username || 'there'}
            </h2>
            <p className="text-sm text-[#94A3B8] max-w-xl">
              Launch an instant WebRTC meeting room, jump into active chats, or call your online
              contacts.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Button onClick={() => setCreateMeetingOpen(true)} size="lg" className="shrink-0">
              <Plus className="h-5 w-5" />
              Create Meeting
            </Button>

            <form onSubmit={handleJoinMeeting} className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-64">
                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
                <input
                  type="text"
                  placeholder="Meeting ID or invite URL"
                  value={joinInput}
                  onChange={(e) => setJoinInput(e.target.value)}
                  className="fox-input pl-10 py-3"
                />
              </div>
              <Button type="submit" variant="secondary" size="lg">
                Join
              </Button>
            </form>
          </div>
        </div>
      </div>

      {/* User Search Bar */}
      <div className="fox-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#F8FAFC]">Search Users</h3>
            <p className="text-xs text-[#94A3B8]">
              Find people across FoxMeet to message, call, or add as a contact.
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#94A3B8]" />
            <input
              type="text"
              placeholder="Search by name, @username, or email..."
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              className="fox-input pl-10"
            />
          </div>
        </div>

        {userSearch.trim() && (
          <div className="rounded-xl border border-[#2A374C] bg-[#0B1120]/70 divide-y divide-[#2A374C]/60">
            {searchingUsers ? (
              <div className="py-6">
                <Spinner size="sm" label="Searching users..." />
              </div>
            ) : searchResults.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#94A3B8]">
                No users matched &ldquo;{userSearch}&rdquo;.
              </p>
            ) : (
              searchResults.map((u) => {
                const uid = String(u._id || u.id);
                const isOnline = onlineUsers.includes(uid);
                return (
                  <div
                    key={uid}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        src={u.avatar}
                        name={u.fullName || u.username}
                        size="sm"
                        online={isOnline}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#F8FAFC]">
                          {u.fullName}
                        </p>
                        <p className="truncate text-xs text-[#94A3B8]">@{u.username}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button size="sm" variant="secondary" onClick={() => handleOpenChatWithUser(u)}>
                        <MessageSquare className="h-3.5 w-3.5" />
                        Chat
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => initiateCall(u, 'video')}>
                        <Video className="h-3.5 w-3.5" />
                        Call
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleAddContact(u)}>
                        <UserPlus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Main Grid: Online Contacts, Recent Chats, Recent Calls, User Activity */}
      {loadingOverview ? (
        <div className="py-12">
          <Spinner size="md" label="Loading workspace overview..." />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Column 1 & 2 */}
          <div className="lg:col-span-2 space-y-6">
            {/* Online Contacts */}
            <section className="fox-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-[#22C55E]" />
                  <h3 className="text-base font-bold text-[#F8FAFC]">
                    Online Contacts ({onlineContacts.length})
                  </h3>
                </div>
                <Link
                  to="/contacts"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#FB923C] hover:underline"
                >
                  All contacts <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {onlineContacts.length === 0 ? (
                <p className="text-xs text-[#94A3B8] py-3">
                  No contacts are currently online. Visit Contacts to connect with teammates.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {onlineContacts.slice(0, 6).map((contact) => {
                    const cid = String(contact._id || contact.id);
                    return (
                      <div
                        key={cid}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[#0B1120]/70 border border-[#2A374C] p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            src={contact.avatar}
                            name={contact.fullName || contact.username}
                            size="sm"
                            online
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#F8FAFC]">
                              {contact.fullName}
                            </p>
                            <p className="truncate text-xs text-[#22C55E]">Active now</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenChatWithUser(contact)}
                            title="Message"
                            className="rounded-lg p-2 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F97316]"
                          >
                            <MessageSquare className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => initiateCall(contact, 'video')}
                            title="Video call"
                            className="rounded-lg p-2 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#22C55E]"
                          >
                            <Video className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent Conversations */}
            <section className="fox-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-[#F97316]" />
                  <h3 className="text-base font-bold text-[#F8FAFC]">Recent Conversations</h3>
                </div>
                <Link
                  to="/chats"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#FB923C] hover:underline"
                >
                  Open Chats <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {conversations.length === 0 ? (
                <p className="text-xs text-[#94A3B8] py-3">
                  No recent conversations yet. Start a new chat above!
                </p>
              ) : (
                <div className="divide-y divide-[#2A374C]/60">
                  {conversations.slice(0, 5).map((conv) => {
                    const meta = getConversationMeta(conv, myId, onlineUsers);
                    return (
                      <button
                        key={conv._id}
                        type="button"
                        onClick={() => navigate(`/chats/${conv._id}`)}
                        className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-[#151F30]/60 rounded-xl px-2 transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            src={meta.avatar}
                            name={meta.name}
                            size="sm"
                            isGroup={meta.isGroup}
                            online={meta.isGroup ? undefined : meta.isOnline}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[#F8FAFC]">
                              {meta.name}
                            </p>
                            <p className="truncate text-xs text-[#94A3B8]">
                              {conv.lastMessage?.content || 'No messages yet'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-[#64748B]">
                            {formatRelativeDate(conv.lastMessage?.createdAt || conv.updatedAt)}
                          </span>
                          {conv.unreadCount > 0 && (
                            <span className="rounded-full bg-[#F97316] px-2 py-0.5 text-[10px] font-bold text-white">
                              {conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Column 3: Recent Calls + User Activity */}
          <div className="space-y-6">
            {/* Recent Calls */}
            <section className="fox-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-[#FB923C]" />
                  <h3 className="text-base font-bold text-[#F8FAFC]">Recent Calls</h3>
                </div>
                <Link
                  to="/calls"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#FB923C] hover:underline"
                >
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              {recentCalls.length === 0 ? (
                <p className="text-xs text-[#94A3B8] py-3">No recent call history.</p>
              ) : (
                <div className="space-y-2.5">
                  {recentCalls.slice(0, 5).map((call) => {
                    const isOutgoing =
                      String(call.caller?._id || call.caller) === myId ||
                      call.direction === 'outgoing';
                    const peer = isOutgoing ? call.receiver : call.caller;
                    const isMissed = call.status === 'missed' || call.status === 'rejected';

                    return (
                      <div
                        key={call._id || call.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-[#0B1120]/70 border border-[#2A374C] p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar
                            src={peer?.avatar}
                            name={peer?.fullName || peer?.username || 'Caller'}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-[#F8FAFC]">
                              {peer?.fullName || peer?.username || 'FoxMeet User'}
                            </p>
                            <div className="flex items-center gap-1 text-[11px] text-[#94A3B8]">
                              {isMissed ? (
                                <PhoneMissed className="h-3 w-3 text-[#EF4444]" />
                              ) : isOutgoing ? (
                                <PhoneOutgoing className="h-3 w-3 text-[#22C55E]" />
                              ) : (
                                <PhoneIncoming className="h-3 w-3 text-[#FB923C]" />
                              )}
                              <span>
                                {call.duration ? formatDuration(call.duration) : call.status || 'Call'}
                              </span>
                            </div>
                          </div>
                        </div>
                        {peer && (
                          <button
                            type="button"
                            onClick={() => initiateCall(peer, call.type || 'video')}
                            title="Call again"
                            className="rounded-lg bg-[#1E293B] p-2 text-[#F97316] hover:bg-[#F97316] hover:text-white transition"
                          >
                            {call.type === 'audio' ? (
                              <Phone className="h-3.5 w-3.5" />
                            ) : (
                              <Video className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* User Activity */}
            <section className="fox-card p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#F97316]" />
                <h3 className="text-base font-bold text-[#F8FAFC]">User Activity</h3>
              </div>

              {activities.length === 0 ? (
                <p className="text-xs text-[#94A3B8] py-3">
                  Your recent calls, chats, and meeting events will appear here.
                </p>
              ) : (
                <div className="space-y-3">
                  {activities.slice(0, 6).map((act, index) => (
                    <div key={act._id || index} className="flex items-start gap-2.5 text-xs">
                      <span className="mt-1.5 h-2 w-2 rounded-full bg-[#F97316] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-[#F8FAFC]">{act.description || act.action}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {formatRelativeDate(act.createdAt)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      <CreateMeetingModal
        isOpen={createMeetingOpen}
        onClose={() => setCreateMeetingOpen(false)}
      />
    </div>
  );
}

export default DashboardPage;
