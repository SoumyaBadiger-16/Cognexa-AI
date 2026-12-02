import mongoose from 'mongoose';
import { models } from '../models/index.js';
import { env } from '../config/env.js';

const collections = ['users', 'workspaces', 'documents', 'document_chunks', 'chat_threads', 'chat_messages', 'workflow_runs', 'trust_logs', 'eval_runs'];
const memory = Object.fromEntries(collections.map((name) => [name, []]));
let mode = 'memory';

const id = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

function matches(row, filter = {}) {
  return Object.entries(filter).every(([key, value]) => {
    if (Array.isArray(value)) return value.includes(row[key]);
    return row[key] === value;
  });
}

function sortRows(rows, sort = {}) {
  const [[key, dir] = []] = Object.entries(sort);
  if (!key) return rows;
  return [...rows].sort((a, b) => (a[key] > b[key] ? dir : -dir));
}

async function mongoCall(collection, op) {
  const model = models[collection];
  return op(model);
}

export async function initRepository() {
  if (!env.mongodbUri) return 'memory';
  try {
    await mongoose.connect(env.mongodbUri);
    mode = 'mongo';
  } catch (error) {
    console.warn(`MongoDB unavailable, using memory repository: ${error.message}`);
    mode = 'memory';
  }
  return mode;
}

export function getRepositoryMode() {
  return mode;
}

export const repository = {
  async getAll(collection, filter = {}, sort = {}) {
    if (mode === 'mongo') return mongoCall(collection, (m) => m.find(filter).sort(sort).lean());
    return sortRows(memory[collection].filter((row) => matches(row, filter)), sort);
  },
  async getById(collection, recordId) {
    if (mode === 'mongo') return mongoCall(collection, (m) => m.findById(recordId).lean());
    return memory[collection].find((row) => row.id === recordId) || null;
  },
  async getOne(collection, filter = {}) {
    if (mode === 'mongo') return mongoCall(collection, (m) => m.findOne(filter).lean());
    return memory[collection].find((row) => matches(row, filter)) || null;
  },
  async create(collection, data) {
    if (mode === 'mongo') {
      const doc = await mongoCall(collection, (m) => m.create(data));
      return { ...doc.toObject(), id: doc.id };
    }
    const now = new Date().toISOString();
    const row = { id: id(), ...data, createdAt: now, updatedAt: now };
    memory[collection].push(row);
    return row;
  },
  async updateById(collection, recordId, updates) {
    if (mode === 'mongo') return mongoCall(collection, (m) => m.findByIdAndUpdate(recordId, updates, { new: true }).lean());
    const row = memory[collection].find((item) => item.id === recordId);
    if (!row) return null;
    Object.assign(row, updates, { updatedAt: new Date().toISOString() });
    return row;
  },
  async upsert(collection, filter, createData, updateData) {
    const existing = await this.getOne(collection, filter);
    if (existing) return this.updateById(collection, existing.id || existing._id.toString(), updateData);
    return this.create(collection, { ...filter, ...createData, ...updateData });
  },
  async deleteById(collection, recordId) {
    if (mode === 'mongo') return mongoCall(collection, (m) => m.findByIdAndDelete(recordId).lean());
    const index = memory[collection].findIndex((row) => row.id === recordId);
    if (index === -1) return null;
    return memory[collection].splice(index, 1)[0];
  },
  async deleteWhere(collection, filter = {}) {
    if (mode === 'mongo') return mongoCall(collection, (m) => m.deleteMany(filter));
    const before = memory[collection].length;
    memory[collection] = memory[collection].filter((row) => !matches(row, filter));
    return { deletedCount: before - memory[collection].length };
  },
  async count(collection, filter = {}) {
    if (mode === 'mongo') return mongoCall(collection, (m) => m.countDocuments(filter));
    return memory[collection].filter((row) => matches(row, filter)).length;
  }
};
