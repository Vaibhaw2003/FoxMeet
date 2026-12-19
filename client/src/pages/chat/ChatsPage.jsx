import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useChatStore } from '@/store/useChatStore';
import ConversationList from '@/components/chat/ConversationList';
import ChatWindow from '@/components/chat/ChatWindow';
import NewChatModal from '@/components/chat/NewChatModal';

export function ChatsPage() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const {
    conversations,
    activeConversationId,
    setActiveConversationId,
    fetchConversations,
  } = useChatStore();

  const [newChatOpen, setNewChatOpen] = useState(false);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  useEffect(() => {
    if (conversationId) {
      setActiveConversationId(conversationId);
    }
  }, [conversationId, setActiveConversationId]);

  const activeConversation =
    conversations.find((c) => c._id === (conversationId || activeConversationId)) || null;

  const handleSelect = (id) => {
    setActiveConversationId(id);
    navigate(`/chats/${id}`);
  };

  const handleBackMobile = () => {
    setActiveConversationId(null);
    navigate('/chats');
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] w-full overflow-hidden">
      {/* Left Conversation Pane */}
      <div
        className={`w-full md:w-80 lg:w-96 shrink-0 h-full ${
          activeConversation ? 'hidden md:block' : 'block'
        }`}
      >
        <ConversationList
          onSelectConversation={handleSelect}
          onOpenNewChat={() => setNewChatOpen(true)}
        />
      </div>

      {/* Right Chat Window */}
      <div className={`flex-1 h-full min-w-0 ${activeConversation ? 'flex' : 'hidden md:flex'}`}>
        <ChatWindow conversation={activeConversation} onBackMobile={handleBackMobile} />
      </div>

      <NewChatModal
        isOpen={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        onSelectConversation={handleSelect}
      />
    </div>
  );
}

export default ChatsPage;
