# FoxMeet Backend Server

Production-oriented Node.js, Express.js, MongoDB/Mongoose, Socket.IO, and WebRTC signaling backend for **FoxMeet** (*Connect. Talk. Meet.*).

---

## 1. Installation & Running Locally

### Prerequisites
- Node.js `>= 18`
- MongoDB `>= 6` (local `mongod` or MongoDB Atlas URI)
- Optional: Cloudinary account for cloud media storage
- Optional: SMTP server (e.g. Ethereal, Resend, Gmail App Password, SendGrid) for OTP emails

### Setup
```bash
cd server
cp .env.example .env
# Edit .env with your MONGO_URI, JWT secrets, CLIENT_URL, etc.
npm install
```

### Development & Production Commands
```bash
npm run dev     # Starts nodemon server.js
npm start       # Starts node server.js
```

Verify healthcheck once running:
```bash
curl http://localhost:5000/health
```

---

## 2. Environment Variables (`server/.env`)

| Variable | Required | Description |
|---|---|---|
| `PORT` | No (default `5000`) | HTTP + Socket.IO listening port |
| `NODE_ENV` | No (`development`) | `development` or `production` |
| `MONGO_URI` | **Yes** | MongoDB connection string |
| `JWT_ACCESS_SECRET` | **Yes** | Secret for signing short-lived JWT access tokens |
| `JWT_REFRESH_SECRET` | **Yes** | Secret for signing refresh tokens |
| `JWT_ACCESS_EXPIRES_IN` | No (`15m`) | Access token TTL |
| `JWT_REFRESH_EXPIRES_IN` | No (`7d`) | Refresh token TTL |
| `CLIENT_URL` | **Yes** | Comma-separated allowed CORS origins (e.g. `http://localhost:5173`) |
| `CLOUDINARY_CLOUD_NAME` | Optional | Cloudinary cloud name (falls back to `/uploads` locally if omitted) |
| `CLOUDINARY_API_KEY` | Optional | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional | Cloudinary API secret |
| `SMTP_HOST` | Optional | Nodemailer SMTP host (logs OTP to console in dev if omitted) |
| `SMTP_PORT` | Optional | SMTP port (`587` or `465`) |
| `SMTP_USER` | Optional | SMTP username |
| `SMTP_PASS` | Optional | SMTP password |
| `STUN_URL` | No | Default `stun:stun.l.google.com:19302` |
| `TURN_URL` | Optional | TURN server URL(s) for restrictive NATs |
| `TURN_USERNAME` | Optional | TURN username |
| `TURN_CREDENTIAL` | Optional | TURN credential/secret |
| `MAX_FILE_SIZE_MB` | No (`15`) | Max Multer upload size in MB |

---

## 3. MongoDB Schemas (`server/models/`)

1. **User** (`User.js`): `name` (virtual `fullName`), `username`, `email`, `password` (bcryptjs hash), `avatar`, `bio`, `statusText`, `isVerified`, `otpCodeHash`, `otpExpiresAt`, `resetPasswordTokenHash`, `resetPasswordExpiresAt`, `role` (`user | admin`), `isSuspended`, `isOnline`, `lastSeen`, `blockedUsers[]`, `settings`, `createdAt`.
2. **RefreshToken** (`RefreshToken.js`): `user`, `tokenHash`, `expiresAt` (TTL indexed), `revokedAt`, `replacedByTokenHash`, `createdByIp`, `userAgent`.
3. **Contact** (`Contact.js`): `requester`, `recipient`, `status` (`pending | accepted | rejected`).
4. **Conversation** (`Conversation.js`): `participants[]`, `type` (`private | group`), `groupName`, `groupAvatar`, `admins[]`, `lastMessage`, `createdAt`.
5. **Message** (`Message.js`): `conversationId`, `sender`, `content`, `messageType` (`text | image | document | system`), `attachments[]`, `replyTo`, `reactions[]`, `deliveredTo[]`, `readBy[]`, `isDeleted`, `deletedFor[]`, `editedAt`, `createdAt`.
6. **Call** (`Call.js`): `caller`, `receiver`, `participants[]`, `callType` (`audio | video`), `status`, `conversationId`, `meetingId`, `startedAt`, `answeredAt`, `endedAt`, `duration`.
7. **Meeting** (`Meeting.js`): `meetingId`, `host`, `participants[]`, `removedUsers[]`, `title`, `description`, `type`, `scheduledAt`, `passwordHash`, `isActive`, `status`, `startTime`, `endTime`, `createdAt`.
8. **Notification** (`Notification.js`): `user`, `type`, `title`, `message`, `data`, `isRead`, `createdAt`.
9. **Report** (`Report.js`): `reporter`, `reportedUser`, `reason`, `details`, `status`, `resolvedBy`, `resolutionNote`.
10. **Activity** (`Activity.js`): `user`, `action`, `description`, `metadata`, `createdAt`.

---

## 4. REST API Endpoints (`/api/v1`)

All endpoints return:
```json
{
  "success": true,
  "message": "Operation successful",
  "data": {}
}
```

### Auth (`/api/v1/auth`)
- `POST /register` — Register with `multipart/form-data` (`name`/`fullName`, `username`, `email`, `password`, `confirmPassword`, optional `avatar`). Sends OTP email and sets `httpOnly` refresh cookie.
- `POST /login` — `{ email, password }` -> returns `{ user, accessToken, refreshToken }` + `foxmeet_refresh_token` cookie.
- `POST /refresh-token` — Rotates refresh token (from cookie or body) with reuse detection.
- `POST /logout` — Revokes refresh token and clears cookie.
- `GET /me` — Returns current authenticated user.
- `POST /verify-email` — `{ email?, otp }` or `{ token }`.
- `POST /resend-verification` — `{ email }`.
- `POST /forgot-password` — `{ email }`.
- `POST /reset-password` and `POST /reset-password/:token` — `{ password, confirmPassword }`.
- `PUT /change-password` — `{ currentPassword, newPassword, confirmNewPassword }`.

### Users (`/api/v1/users`)
- `GET /me`, `PUT /profile`, `PUT /avatar`, `PUT /settings`
- `GET /search?q=`, `GET /online`, `GET /blocked`, `GET /activity`, `GET /:userId`
- `POST /:userId/block`, `DELETE /:userId/block`, `POST /:userId/report`

### Contacts (`/api/v1/contacts`)
- `GET /`, `POST /` (`{ userId }`), `GET /requests`, `PUT /requests/:requestId` (`{ action: "accept" | "reject" }`), `DELETE /:contactId`

### Conversations & Messages (`/api/v1/conversations`, `/api/v1/messages`)
- `GET /conversations?page=1&limit=30`
- `POST /conversations/direct` (`{ participantId }`)
- `POST /conversations/group` (`{ groupName, participantIds }`)
- `GET /conversations/:conversationId`, `PUT /conversations/:conversationId`
- `POST /conversations/:conversationId/participants`, `DELETE /conversations/:conversationId/participants/:userId`
- `POST /conversations/:conversationId/read`
- `GET /messages/:conversationId?page=1&limit=50`, `GET /messages/:conversationId/search?q=`
- `POST /messages/:conversationId`, `PUT /messages/:messageId`, `DELETE /messages/:messageId`, `POST /messages/:messageId/reactions`

### Calls, Meetings, Uploads, Notifications & Admin
- **Calls (`/api/v1/calls`)**: `GET /`, `GET /missed`, `GET /incoming`, `GET /outgoing`, `GET /ice-config`, `POST /`, `PUT /:callId`, `DELETE /:callId`
- **Meetings (`/api/v1/meetings`)**: `GET /`, `GET /scheduled`, `POST /`, `GET /:meetingCode`, `POST /:meetingCode/join`, `POST /:meetingCode/leave`, `POST /:meetingCode/end`, `DELETE /:meetingCode/participants/:userId`, `PUT /:meetingId`, `DELETE /:meetingId`
- **Uploads (`/api/v1/uploads`)**: `POST /` (`multipart/form-data` field `file`, `type`)
- **Notifications (`/api/v1/notifications`)**: `GET /`, `PUT /read-all`, `PUT /:notificationId/read`, `DELETE /:notificationId`
- **Admin (`/api/v1/admin`)** *(requires `role: "admin"`)*: `GET /overview`, `GET /analytics`, `GET /users`, `PUT /users/:userId/status`, `PUT /users/:userId/role`, `GET /reports`, `PUT /reports/:reportId`

---

## 5. Socket.IO & WebRTC Signaling Events

Authenticate Socket.IO with `io(URL, { auth: { token: accessToken } })`.
Media streams never traverse Socket.IO — only SDP offers/answers, ICE candidates, and room state are relayed.

### Presence & Messaging
- `user:online`, `user:offline`, `presence:update`, `presence:list`
- `chat:join`, `chat:leave`
- `message:send`, `message:new`, `message:edit`, `message:updated`, `message:delete`, `message:deleted`, `message:react`, `message:reacted`, `message:delivered`, `message:read`, `message:status`
- `typing:start`, `typing:stop`, `typing:update`

### 1:1 Call & WebRTC Signaling
- `call:initiate` → `call:ringing` + `call:incoming`
- `call:accept` → `call:accepted`
- `call:reject` → `call:rejected`
- `call:cancel` → `call:cancelled` + `call:missed`
- `call:end` → `call:ended`
- `call:busy`, `call:missed` (45s ring timeout), `call:toggle-media` → `call:media-state`
- `webrtc:offer` / `call:offer`
- `webrtc:answer` / `call:answer`
- `webrtc:ice-candidate` / `call:ice-candidate`

### Group Mesh Meeting Signaling
- `meeting:create`
- `meeting:join` → emits `meeting:participants` to joiner and `meeting:participant-joined` / `meeting:user-joined` to room
- `meeting:leave` → emits `meeting:participant-left` / `meeting:user-left`
- `meeting:offer` / `webrtc:offer` (with `meetingCode`, `targetUserId`)
- `meeting:answer` / `webrtc:answer` (with `meetingCode`, `targetUserId`)
- `meeting:ice-candidate` / `webrtc:ice-candidate` (with `meetingCode`, `targetUserId`)
- `meeting:screen-share-start`, `meeting:screen-share-stop`, `meeting:media-state`, `meeting:raise-hand`, `meeting:reaction`, `meeting:chat-send` → `meeting:chat-message`
- Host controls: `meeting:host-mute-all`, `meeting:host-mute-user`, `meeting:host-remove-user`, `meeting:ended`

---

## 6. Compatibility Notes for the FoxMeet React Client

The backend is built to work directly with the existing `client/` React app while adhering to all backend specification requirements:

1. **API Base Prefix**: Routes are mounted primarily at `/api/v1` and also aliased at `/api` so `client/.env` works with either `VITE_API_URL=http://localhost:5000/api` or `VITE_API_URL=http://localhost:5000/api/v1`.
2. **Email OTP Verification**: Registration sends a 6-digit numeric OTP. `POST /verify-email` accepts `{ email, otp }` (backend canonical) **and** `{ token }` (used by the React client's `VerifyEmailPage`). Users can enter the 6-digit OTP into the verification route or query `?token=<otp>`.
3. **Meeting Passwords**: `Meeting` supports optional `passwordHash` and `POST /meetings/:meetingCode/join` validates `req.body.password`. If the React client enables password-protected rooms in the future, `CreateMeetingModal` and `MeetingRoomPage` can add a password input field and pass `{ password }` to `meetingService.createMeeting` and `meetingService.joinMeeting`.
4. **Socket Event Aliases**: Both `webrtc:offer`/`webrtc:answer`/`webrtc:ice-candidate` and `call:*`/`meeting:*` signaling events are supported simultaneously, as are `meeting:participant-joined`/`meeting:user-joined` and `meeting:participant-left`/`meeting:user-left`.
5. **User Name Field**: `User` stores `name` and exposes `fullName` in JSON serialization; registration/profile endpoints accept either `name` or `fullName`.

---

## 7. Postman Testing Guide

1. Create a Postman Environment with `baseUrl = http://localhost:5000/api/v1` and `token = ""`.
2. **Register User**: `POST {{baseUrl}}/auth/register` (raw JSON or form-data). Copy `data.accessToken` into `token`.
3. **Verify Email OTP**: Check server logs (if SMTP is unset) for `[DEV MAIL]` OTP code, then `POST {{baseUrl}}/auth/verify-email` with `{ "email": "...", "otp": "123456" }`.
4. **Authenticated Requests**: Set `Authorization: Bearer {{token}}`.
5. **Refresh Token Rotation**: `POST {{baseUrl}}/auth/refresh-token` (cookie is sent automatically in Postman or pass `{ "refreshToken": "..." }`). Confirm old refresh token fails with reuse detection if replayed.
6. **Create Meeting**: `POST {{baseUrl}}/meetings` with `{ "title": "Sprint Sync", "password": "secret" }`, then join from a second user account with `POST {{baseUrl}}/meetings/<meetingId>/join`.

---

## 8. Deployment Notes

- Set `NODE_ENV=production` so secure cookies (`secure: true, sameSite: 'none'`) and `combined` HTTP logging are active.
- Configure `CLIENT_URL` to your exact HTTPS frontend origin(s).
- Provision MongoDB Atlas (`MONGO_URI`), Cloudinary (`CLOUDINARY_*`), SMTP (`SMTP_*`), and a TURN server (`TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL`) for reliable WebRTC connections across symmetric NATs.
- Keep `trust proxy` enabled (already configured in `server.js`) when running behind Render, Railway, Fly.io, Heroku, or Nginx so rate limiting and secure cookies work properly.
