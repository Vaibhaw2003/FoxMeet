# FoxMeet Frontend Client

**Connect. Talk. Meet.** — Production-oriented React + Vite + Tailwind CSS frontend for FoxMeet, supporting JWT authentication, real-time 1:1 and group messaging via Socket.IO, native WebRTC 1:1 calling, small-room WebRTC mesh group conferences with screen sharing, call history, profile/settings management, and an admin control center.

---

## 1. Installation & Commands

### Prerequisites
- Node.js `>= 18`
- npm `>= 9`

### Setup
```bash
cd client
cp .env.example .env
npm install
```

### Development Server
```bash
npm run dev
```

### Production Build
```bash
npm run build
npm run preview
```

---

## 2. Environment Variables (`client/.env`)

| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Base REST API URL | `http://localhost:5000/api` |
| `VITE_SOCKET_URL` | Socket.IO server origin | `http://localhost:5000` |
| `VITE_APP_NAME` | Application name | `FoxMeet` |
| `VITE_APP_URL` | Public frontend URL for meeting invite links | `http://localhost:5173` |
| `VITE_WEBRTC_STUN_URLS` | Comma-separated STUN URLs | `stun:stun.l.google.com:19302,stun:stun1.l.google.com:19302` |
| `VITE_WEBRTC_TURN_URLS` | Optional comma-separated TURN URLs | `turn:turn.example.com:3478` |
| `VITE_WEBRTC_TURN_USERNAME` | Optional TURN username | `foxmeet` |
| `VITE_WEBRTC_TURN_CREDENTIAL` | Optional TURN credential/secret | `secret` |
| `VITE_MAX_UPLOAD_MB` | Client-side file upload size limit in MB | `15` |
| `VITE_MAX_MESH_PARTICIPANTS` | Mesh room participant warning threshold | `8` |

---

## 3. REST API Integration Contract

All endpoints below are relative to `VITE_API_URL` and expect JSON responses in either `{ data: ... }` or direct payload shape. Authenticated requests send `Authorization: Bearer <accessToken>`.

### Authentication (`/auth`)
- `POST /auth/register` — `multipart/form-data` (`fullName`, `username`, `email`, `password`, `confirmPassword`, optional `avatar`)
- `POST /auth/login` — `{ email, password }` -> returns `{ accessToken, refreshToken, user }`
- `POST /auth/refresh-token` — `{ refreshToken }` -> returns `{ accessToken, refreshToken }`
- `POST /auth/logout` — `{ refreshToken }`
- `GET /auth/me` — returns `{ user }`
- `POST /auth/forgot-password` — `{ email }`
- `POST /auth/reset-password/:token` — `{ password, confirmPassword }`
- `POST /auth/verify-email` — `{ token }`
- `POST /auth/resend-verification` — `{ email }`
- `PUT /auth/change-password` — `{ currentPassword, newPassword, confirmNewPassword }`

### Users (`/users`)
- `GET /users/search?q=`
- `GET /users/:userId`
- `PUT /users/profile` — `{ fullName, username, bio, statusText }`
- `PUT /users/avatar` — `multipart/form-data` (`avatar`)
- `PUT /users/settings` — `{ notifications, privacy, theme }`
- `GET /users/blocked`
- `POST /users/:userId/block`
- `DELETE /users/:userId/block`
- `POST /users/:userId/report` — `{ reason }`
- `GET /users/activity`

### Contacts (`/contacts`)
- `GET /contacts`
- `POST /contacts` — `{ userId }`
- `DELETE /contacts/:contactId`
- `GET /contacts/requests`
- `PUT /contacts/requests/:requestId` — `{ action: 'accept' | 'reject' }`

### Conversations & Messages (`/conversations`, `/messages`, `/uploads`)
- `GET /conversations`
- `GET /conversations/:conversationId`
- `POST /conversations/direct` — `{ participantId }`
- `POST /conversations/group` — `{ name, participantIds }`
- `PUT /conversations/:conversationId`
- `POST /conversations/:conversationId/participants` — `{ participantIds }`
- `DELETE /conversations/:conversationId/participants/:userId`
- `POST /conversations/:conversationId/read`
- `GET /messages/:conversationId`
- `POST /messages/:conversationId` — `{ content, attachments, replyTo }`
- `PUT /messages/:messageId` — `{ content }`
- `DELETE /messages/:messageId?forEveryone=true`
- `POST /messages/:messageId/reactions` — `{ emoji }`
- `GET /messages/:conversationId/search?q=`
- `POST /uploads` — `multipart/form-data` (`file`, `type`) -> returns `{ url, name, size, mimeType }`

### Calls & Meetings (`/calls`, `/meetings`)
- `GET /calls`
- `POST /calls` — `{ receiverId, type, conversationId }`
- `PUT /calls/:callId` — `{ status, duration }`
- `DELETE /calls/:callId`
- `GET /meetings`
- `GET /meetings/scheduled`
- `POST /meetings` — `{ title, description, type: 'instant' | 'scheduled', scheduledAt? }`
- `GET /meetings/:meetingCode`
- `POST /meetings/:meetingCode/join`
- `POST /meetings/:meetingCode/leave`
- `POST /meetings/:meetingCode/end`
- `PUT /meetings/:meetingId`
- `DELETE /meetings/:meetingId`

### Notifications & Admin (`/notifications`, `/admin`)
- `GET /notifications`
- `PUT /notifications/:notificationId/read`
- `PUT /notifications/read-all`
- `DELETE /notifications/:notificationId`
- `GET /admin/overview` — `{ totalUsers, activeUsers, totalCalls, totalMeetings, reportedUsers }`
- `GET /admin/analytics` — `{ series: [{ label, calls, meetings, users }] }`
- `GET /admin/users?q=`
- `PUT /admin/users/:userId/status` — `{ isSuspended }`
- `PUT /admin/users/:userId/role` — `{ role }`
- `GET /admin/reports`
- `PUT /admin/reports/:reportId` — `{ status }`

---

## 4. Socket.IO & WebRTC Signaling Events

Socket.IO connects with `auth: { token: accessToken }`. Media streams are **never** sent through Socket.IO; only SDP offers/answers, ICE candidates, and control metadata are relayed.

### Presence & Messaging
| Direction | Event | Payload |
|---|---|---|
| Server → Client | `presence:list` | `string[]` (online user IDs) |
| Server → Client | `user:online` / `user:offline` | `{ userId }` |
| Client → Server | `chat:join` / `chat:leave` | `{ conversationId }` |
| Client ↔ Server | `message:send` / `message:new` | `{ conversationId, message }` |
| Client ↔ Server | `message:edit` / `message:updated` | `{ conversationId, messageId, content }` |
| Client ↔ Server | `message:delete` / `message:deleted` | `{ conversationId, messageId }` |
| Client ↔ Server | `message:react` / `message:reacted` | `{ conversationId, messageId, emoji, reactions }` |
| Client → Server | `message:delivered` / `message:read` | `{ conversationId, messageId? }` |
| Server → Client | `message:status` | `{ conversationId, messageIds, status }` |
| Client → Server | `typing:start` / `typing:stop` | `{ conversationId }` |
| Server → Client | `typing:update` | `{ conversationId, user, isTyping }` |

### 1:1 WebRTC Call Signaling
| Direction | Event | Payload |
|---|---|---|
| Client → Server | `call:initiate` | `{ callId, targetUserId, callType, conversationId, caller }` |
| Server → Callee | `call:incoming` | `{ callId, caller, callType, conversationId, offer? }` |
| Server → Caller | `call:ringing` | `{ callId }` |
| Callee → Server → Caller | `call:accept` / `call:accepted` | `{ callId, targetUserId }` |
| Callee → Server → Caller | `call:reject` / `call:rejected` | `{ callId, targetUserId, reason? }` |
| Caller → Server → Callee | `call:cancel` / `call:cancelled` | `{ callId, targetUserId }` |
| Either → Server → Peer | `call:end` / `call:ended` | `{ callId, targetUserId, duration? }` |
| Callee → Server → Caller | `call:busy` | `{ callId, targetUserId }` |
| Peer → Server → Peer | `call:offer` | `{ callId, targetUserId, offer }` |
| Peer → Server → Peer | `call:answer` | `{ callId, targetUserId, answer }` |
| Peer → Server → Peer | `call:ice-candidate` | `{ callId, targetUserId, candidate }` |
| Peer → Server → Peer | `call:toggle-media` / `call:media-state` | `{ callId, targetUserId, audioMuted, videoOff }` |

### Group WebRTC Mesh Meeting Signaling
| Direction | Event | Payload |
|---|---|---|
| Client → Server | `meeting:join` | `{ meetingCode, user, audioMuted, videoOff }` |
| Client → Server | `meeting:leave` | `{ meetingCode }` |
| Server → Joiner | `meeting:participants` | `{ participants: [{ userId, user, audioMuted, videoOff }] }` |
| Server → Room | `meeting:user-joined` | `{ participant }` |
| Server → Room | `meeting:user-left` | `{ userId, fullName }` |
| Peer → Server → Peer | `meeting:offer` | `{ meetingCode, targetUserId, fromUserId, offer, sender? }` |
| Peer → Server → Peer | `meeting:answer` | `{ meetingCode, targetUserId, fromUserId, answer }` |
| Peer → Server → Peer | `meeting:ice-candidate` | `{ meetingCode, targetUserId, fromUserId, candidate }` |
| Client ↔ Room | `meeting:media-state` | `{ meetingCode, userId, audioMuted, videoOff, screenSharing }` |
| Client ↔ Room | `meeting:raise-hand` | `{ meetingCode, userId, handRaised }` |
| Client ↔ Room | `meeting:reaction` | `{ meetingCode, userId, name, emoji }` |
| Client ↔ Room | `meeting:chat-send` / `meeting:chat-message` | `{ meetingCode, content, sender, createdAt }` |
| Host → Room | `meeting:host-mute-all` | `{ meetingCode }` |
| Host → Target | `meeting:host-mute-user` / `meeting:host-remove-user` | `{ meetingCode, targetUserId }` |
| Server → Room | `meeting:ended` | `{ meetingCode }` |
