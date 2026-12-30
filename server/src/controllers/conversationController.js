import * as conversationService from "../services/conversationService.js";
import * as messageService from "../services/messageService.js";
import { publishBulkMessageStatus, publishConversationSummaries, publishNewMessage } from "../realtime/publish.js";

export async function listConversations(request, response) {
  const conversations = await conversationService.listConversations(request.user.id);
  response.status(200).json({ conversations });
}

export async function startConversation(request, response) {
  const result = await conversationService.startConversation(request.user.id, request.body.recipientId);
  publishConversationSummaries(request.app.get("io"), result.summaries);
  response.status(200).json({ conversation: result.conversation });
}

export async function getMessages(request, response) {
  const result = await messageService.getMessages(
    request.params.conversationId,
    request.user.id,
    request.validatedQuery
  );
  publishBulkMessageStatus(request.app.get("io"), result.statusUpdate);

  const { statusUpdate, ...payload } = result;
  response.status(200).json(payload);
}

export async function sendMessage(request, response) {
  const result = await messageService.sendMessage(
    request.params.conversationId,
    request.user.id,
    request.body.text
  );
  publishNewMessage(request.app.get("io"), result);
  response.status(201).json({
    message: result.message,
    conversation: result.summaries[request.user.id]
  });
}
