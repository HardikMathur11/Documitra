import mongoose, { Schema, type Types } from 'mongoose';

// --- User ---
export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
}

const userSchema = new Schema<IUser>({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

export const User = mongoose.model<IUser>('User', userSchema);

// --- Document ---
export interface IDocument {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  title: string;
  type: 'pdf' | 'url' | 'text';
  sourceUrl?: string;
  status: 'processing' | 'ready' | 'failed';
  error?: string;
  chunkCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    type: { type: String, enum: ['pdf', 'url', 'text'], required: true },
    sourceUrl: { type: String },
    status: { type: String, enum: ['processing', 'ready', 'failed'], default: 'processing' },
    error: { type: String },
    chunkCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const DocumentModel = mongoose.model<IDocument>('Document', documentSchema);

// --- Chunk ---
export interface IChunk {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  documentId: Types.ObjectId;
  text: string;
  embedding: number[];
  position: number;
}

const chunkSchema = new Schema<IChunk>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  documentId: { type: Schema.Types.ObjectId, ref: 'Document', required: true, index: true },
  text: { type: String, required: true },
  embedding: { type: [Number], required: true },
  position: { type: Number, required: true },
});

export const Chunk = mongoose.model<IChunk>('Chunk', chunkSchema);

// --- Message ---
export interface IMessageSource {
  documentId: Types.ObjectId;
  title: string;
  snippet: string;
  score?: number;
}

export interface IMessage {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  role: 'user' | 'assistant';
  text: string;
  sources: IMessageSource[];
  answered: boolean;
  createdAt: Date;
}

const messageSchema = new Schema<IMessage>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  role: { type: String, enum: ['user', 'assistant'], required: true },
  text: { type: String, required: true },
  sources: [
    {
      documentId: { type: Schema.Types.ObjectId, ref: 'Document', required: true },
      title: { type: String, required: true },
      snippet: { type: String, required: true },
      score: { type: Number },
    },
  ],
  answered: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now, index: true },
});

export const Message = mongoose.model<IMessage>('Message', messageSchema);
