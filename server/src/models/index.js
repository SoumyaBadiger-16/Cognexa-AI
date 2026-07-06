import mongoose from 'mongoose';

const base = { timestamps: true, versionKey: false };

export const User = mongoose.model('User', new mongoose.Schema({
  name: String,
  email: { type: String, unique: true, index: true },
  password: String
}, base));

export const Workspace = mongoose.model('Workspace', new mongoose.Schema({
  userId: String,
  name: String,
  description: String,
  color: String
}, base));

export const Document = mongoose.model('Document', new mongoose.Schema({
  userId: String,
  workspaceId: String,
  originalName: String,
  storedName: String,
  mimeType: String,
  size: Number,
  fileType: String,
  status: String,
  extractedText: String,
  summary: String,
  pageCount: Number,
  metadata: Object,
  processingError: String
}, base));

export const DocumentChunk = mongoose.model('DocumentChunk', new mongoose.Schema({
  userId: String,
  workspaceId: String,
  documentId: String,
  chunkIndex: Number,
  text: String,
  tokenCountApprox: Number,
  embedding: [Number],
  metadata: Object
}, base));

export const ChatThread = mongoose.model('ChatThread', new mongoose.Schema({
  userId: String,
  workspaceId: String,
  title: String
}, base));

export const ChatMessage = mongoose.model('ChatMessage', new mongoose.Schema({
  userId: String,
  workspaceId: String,
  threadId: String,
  role: String,
  content: String,
  citations: [Object]
}, base));

export const WorkflowRun = mongoose.model('WorkflowRun', new mongoose.Schema({
  userId: String,
  workspaceId: String,
  type: String,
  status: String,
  title: String,
  input: Object,
  output: Object,
  citations: [Object],
  evaluation: Object,
  trace: [Object]
}, base));

export const models = {
  users: User,
  workspaces: Workspace,
  documents: Document,
  document_chunks: DocumentChunk,
  chat_threads: ChatThread,
  chat_messages: ChatMessage,
  workflow_runs: WorkflowRun
};
