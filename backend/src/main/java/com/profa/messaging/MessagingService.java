package com.profa.messaging;
import com.profa.common.ContactFilter;

import com.profa.notification.NotificationService;
import com.profa.security.CurrentUser;
import com.profa.user.UserNames;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;

@Service
public class MessagingService {

    private final ConversationRepository conversations;
    private final MessageRepository messages;
    private final SimpMessagingTemplate broker;
    private final NotificationService notifications;
    private final UserNames names;

    public MessagingService(ConversationRepository c, MessageRepository m, SimpMessagingTemplate b,
                            NotificationService n, UserNames names) {
        conversations = c; messages = m; broker = b; notifications = n; this.names = names;
    }

    public Conversation participantConversation(UUID conversationId, UUID user) {
        Conversation c = conversations.findById(conversationId).orElseThrow(() -> CurrentUser.notFound("Conversation"));
        if (!c.hasParticipant(user)) throw CurrentUser.forbidden();
        return c;
    }

    /** Writes in the conversation between two users (created if needed), e.g. recruitment follow-up messages. */
    public Message post(UUID sender, UUID recipient, String body) {
        Conversation c = conversations.findByUserAOrUserBOrderByUpdatedAtDesc(sender, sender).stream()
                .filter(x -> x.hasParticipant(recipient)).findFirst()
                .orElseGet(() -> {
                    Conversation x = new Conversation();
                    x.setUserA(sender);
                    x.setUserB(recipient);
                    return conversations.save(x);
                });
        return send(sender, c.getId(), body, false);
    }

    /** Persists the message, then pushes it to WebSocket subscribers of the conversation. */
    public Message send(UUID sender, UUID conversationId, String body) {
        return send(sender, conversationId, body, true);
    }

    /** notify=false when the caller already sends a more specific notification. */
    public Message send(UUID sender, UUID conversationId, String body, boolean notify) {
        if (body == null || body.isBlank()) throw CurrentUser.badRequest("Message vide");
        if (body.length() > 5000) throw CurrentUser.badRequest("Message trop long (5000 caractères max)");
        Conversation c = participantConversation(conversationId, sender);
        Message m = new Message();
        m.setConversationId(c.getId());
        m.setSenderId(sender);
        m.setBody(ContactFilter.clean(body.trim()));
        Message saved = messages.save(m);
        c.setUpdatedAt(Instant.now());
        conversations.save(c);
        broker.convertAndSend("/topic/conversation/" + c.getId(), saved);
        if (notify) notifications.notify(c.other(sender), "MESSAGE", "Nouveau message de " + names.of(sender),
                saved.getBody().length() > 80 ? saved.getBody().substring(0, 80) + "…" : saved.getBody(), "/messages/" + c.getId());
        return saved;
    }
}
