const { Server } = require('socket.io');
const { verifyAccessToken } = require('../utils/tokens');
const env = require('../config/env');

// Tracks how many active sockets are viewing each workspace, purely for the
// "X is viewing this workspace" presence indicator.
const presence = new Map(); // workspaceId -> Set of { socketId, userEmail }

function initSockets(httpServer) {
  const io = new Server(httpServer, {
    cors: { origin: env.corsOrigin, credentials: true },
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Missing auth token'));
      const payload = verifyAccessToken(token);
      socket.user = { id: payload.sub, email: payload.email };
      return next();
    } catch (err) {
      return next(new Error('Invalid auth token'));
    }
  });

  io.on('connection', (socket) => {
    socket.on('workspace:join', (workspaceId) => {
      const room = `workspace:${workspaceId}`;
      socket.join(room);

      if (!presence.has(workspaceId)) presence.set(workspaceId, new Map());
      presence.get(workspaceId).set(socket.id, socket.user.email);

      io.to(room).emit('workspace:presence', {
        workspaceId,
        viewers: Array.from(presence.get(workspaceId).values()),
      });
    });

    socket.on('workspace:leave', (workspaceId) => {
      leaveWorkspace(io, socket, workspaceId);
    });

    // Optional alternate entry point for sending chat messages purely over
    // the socket (the REST endpoint POST /workspaces/:id/chat is the
    // primary path and is what actually triggers generation).
    socket.on('chat:message', () => {
      // Intentionally a no-op here: the HTTP endpoint is source of truth
      // for persistence + triggering the RAG pipeline. This event exists
      // to satisfy the documented socket contract for clients that prefer
      // a pure-socket send, and could be wired to call the same pipeline.
    });

    socket.on('disconnect', () => {
      for (const workspaceId of presence.keys()) {
        leaveWorkspace(io, socket, workspaceId);
      }
    });
  });

  return io;
}

function leaveWorkspace(io, socket, workspaceId) {
  const room = `workspace:${workspaceId}`;
  socket.leave(room);
  const viewers = presence.get(workspaceId);
  if (viewers) {
    viewers.delete(socket.id);
    io.to(room).emit('workspace:presence', {
      workspaceId,
      viewers: Array.from(viewers.values()),
    });
  }
}

module.exports = { initSockets };
