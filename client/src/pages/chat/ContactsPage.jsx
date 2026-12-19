import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  MessageSquare,
  Phone,
  Search,
  Trash2,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { contactService } from '@/services/contactService';
import { userService } from '@/services/userService';
import { conversationService } from '@/services/conversationService';
import { useChatStore } from '@/store/useChatStore';
import { useCall } from '@/hooks/useCall';
import { useDebounce } from '@/hooks/useDebounce';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Avatar from '@/components/common/Avatar';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import Modal from '@/components/common/Modal';
import { EmptyState, ErrorBanner, Spinner } from '@/components/common/Feedback';

export function ContactsPage() {
  const navigate = useNavigate();
  const onlineUsers = useChatStore((s) => s.onlineUsers);
  const upsertConversation = useChatStore((s) => s.upsertConversation);
  const { initiateCall } = useCall();

  const [contacts, setContacts] = useState([]);
  const [requests, setRequests] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Add contact modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedQuery = useDebounce(searchQuery, 300);
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [contactsData, reqData] = await Promise.all([
        contactService.getContacts(),
        contactService.getPendingRequests().catch(() => []),
      ]);
      setContacts(Array.isArray(contactsData) ? contactsData : contactsData?.contacts || []);
      setRequests(Array.isArray(reqData) ? reqData : reqData?.requests || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load contacts.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  useEffect(() => {
    if (!addModalOpen) return;
    let active = true;
    const runSearch = async () => {
      setSearching(true);
      try {
        const data = await userService.searchUsers(debouncedQuery.trim());
        const users = Array.isArray(data) ? data : data?.users || [];
        if (active) setSearchResults(users);
      } catch {
        if (active) setSearchResults([]);
      } finally {
        if (active) setSearching(false);
      }
    };
    runSearch();
    return () => {
      active = false;
    };
  }, [addModalOpen, debouncedQuery]);

  const handleAddContact = async (userId) => {
    try {
      await contactService.addContact(userId);
      toast.success('Contact added!');
      await loadContacts();
      setAddModalOpen(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to add contact.'));
    }
  };

  const handleRemoveContact = async (contactId) => {
    try {
      await contactService.removeContact(contactId);
      setContacts((prev) => prev.filter((c) => (c._id || c.id || c.user?._id) !== contactId));
      toast.success('Contact removed');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to remove contact.'));
    }
  };

  const handleRespondRequest = async (requestId, action) => {
    try {
      await contactService.respondToRequest(requestId, action);
      toast.success(action === 'accept' ? 'Contact request accepted' : 'Request declined');
      loadContacts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not process request.'));
    }
  };

  const handleMessageUser = async (contactUser) => {
    try {
      const data = await conversationService.createDirectConversation(
        contactUser._id || contactUser.id
      );
      const conv = data?.conversation || data;
      upsertConversation(conv);
      navigate(`/chats/${conv._id}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Unable to open chat.'));
    }
  };

  const normalizedContacts = contacts.map((item) => item.contact || item.user || item);
  const filteredContacts = normalizedContacts.filter((c) => {
    if (!filter.trim()) return true;
    const term = filter.toLowerCase();
    return (
      c.fullName?.toLowerCase().includes(term) ||
      c.username?.toLowerCase().includes(term) ||
      c.email?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#F8FAFC]">Contacts</h2>
          <p className="text-sm text-[#94A3B8]">
            Manage your FoxMeet network and start instant chats or WebRTC calls.
          </p>
        </div>
        <Button onClick={() => setAddModalOpen(true)}>
          <UserPlus className="h-4 w-4" />
          Add Contact
        </Button>
      </div>

      <ErrorBanner message={error} onRetry={loadContacts} />

      {/* Pending requests */}
      {requests.length > 0 && (
        <div className="fox-card p-5 space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#FB923C]">
            Pending Contact Requests ({requests.length})
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {requests.map((req) => {
              const sender = req.sender || req.from || req;
              return (
                <div
                  key={req._id || req.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#0B1120] border border-[#2A374C] p-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar src={sender.avatar} name={sender.fullName || sender.username} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F8FAFC]">
                        {sender.fullName}
                      </p>
                      <p className="truncate text-xs text-[#94A3B8]">@{sender.username}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleRespondRequest(req._id || req.id, 'accept')}
                      className="rounded-lg bg-[#22C55E]/15 p-2 text-[#22C55E] hover:bg-[#22C55E]/25"
                      title="Accept"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondRequest(req._id || req.id, 'reject')}
                      className="rounded-lg bg-[#EF4444]/15 p-2 text-[#EF4444] hover:bg-[#EF4444]/25"
                      title="Decline"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search bar */}
      <div className="max-w-md">
        <Input
          icon={Search}
          placeholder="Filter contacts by name or username..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      {/* Contacts grid */}
      {loading ? (
        <div className="py-16">
          <Spinner size="lg" label="Loading contacts..." />
        </div>
      ) : filteredContacts.length === 0 ? (
        <EmptyState
          icon={Users}
          title={filter ? 'No matching contacts' : 'Your contact list is empty'}
          description={
            filter
              ? 'Try another name or username.'
              : 'Add teammates or friends to message and call them in one click.'
          }
          action={
            !filter && (
              <Button onClick={() => setAddModalOpen(true)}>
                <UserPlus className="h-4 w-4" />
                Find People
              </Button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredContacts.map((contact) => {
            const id = String(contact._id || contact.id);
            const isOnline = onlineUsers.includes(id);

            return (
              <div
                key={id}
                className="fox-card p-4 flex flex-col justify-between gap-4 hover:border-[#F97316]/50 transition"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      src={contact.avatar}
                      name={contact.fullName || contact.username}
                      size="md"
                      online={isOnline}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#F8FAFC]">
                        {contact.fullName}
                      </p>
                      <p className="truncate text-xs text-[#94A3B8]">@{contact.username}</p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        {isOnline ? 'Online now' : 'Offline'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveContact(id)}
                    title="Remove contact"
                    className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#EF4444]/10 hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#2A374C]">
                  <button
                    type="button"
                    onClick={() => handleMessageUser(contact)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0B1120] py-2 text-xs font-medium text-[#F8FAFC] hover:bg-[#151F30] hover:text-[#F97316] transition"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => initiateCall(contact, 'audio')}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0B1120] py-2 text-xs font-medium text-[#F8FAFC] hover:bg-[#151F30] hover:text-[#22C55E] transition"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    Audio
                  </button>
                  <button
                    type="button"
                    onClick={() => initiateCall(contact, 'video')}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-[#0B1120] py-2 text-xs font-medium text-[#F8FAFC] hover:bg-[#151F30] hover:text-[#F97316] transition"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Video
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Contact Modal */}
      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Find & Add Contacts"
        subtitle="Search FoxMeet users by name, username, or email."
      >
        <div className="space-y-4">
          <Input
            icon={Search}
            placeholder="Search users..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="max-h-72 overflow-y-auto divide-y divide-[#2A374C]/60 rounded-xl border border-[#2A374C] bg-[#0B1120]/60">
            {searching ? (
              <div className="py-8">
                <Spinner size="sm" label="Searching..." />
              </div>
            ) : searchResults.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#94A3B8]">No users found.</p>
            ) : (
              searchResults.map((u) => {
                const uid = u._id || u.id;
                const alreadyContact = normalizedContacts.some((c) => String(c._id || c.id) === String(uid));
                return (
                  <div
                    key={uid}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={u.avatar} name={u.fullName || u.username} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#F8FAFC]">{u.fullName}</p>
                        <p className="truncate text-xs text-[#94A3B8]">@{u.username}</p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant={alreadyContact ? 'secondary' : 'primary'}
                      disabled={alreadyContact}
                      onClick={() => handleAddContact(uid)}
                    >
                      {alreadyContact ? 'Added' : 'Add'}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default ContactsPage;
