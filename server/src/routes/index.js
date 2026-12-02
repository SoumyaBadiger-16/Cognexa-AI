import express from 'express';
import { asyncHandler } from '../utils/asyncHandler.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { uploadOne } from '../middleware/uploadMiddleware.js';
import { getRepositoryMode } from '../services/repository.js';
import * as auth from '../controllers/authController.js';
import * as workspaces from '../controllers/workspaceController.js';
import * as documents from '../controllers/documentController.js';
import * as workflows from '../controllers/workflowController.js';
import * as chat from '../controllers/chatController.js';
import * as dashboard from '../controllers/dashboardController.js';
import * as trust from '../controllers/trustController.js';

export const router = express.Router();

router.get('/health', (req, res) => res.json({ ok: true, repository: getRepositoryMode() }));

router.post('/auth/register', asyncHandler(auth.register));
router.post('/auth/login', asyncHandler(auth.login));
router.get('/auth/me', requireAuth, asyncHandler(auth.me));

router.use(requireAuth);

router.get('/dashboard', asyncHandler(dashboard.dashboard));

router.route('/workspaces')
  .get(asyncHandler(workspaces.listWorkspaces))
  .post(asyncHandler(workspaces.createWorkspace));
router.route('/workspaces/:id')
  .get(asyncHandler(workspaces.getWorkspace))
  .patch(asyncHandler(workspaces.updateWorkspace))
  .delete(asyncHandler(workspaces.deleteWorkspace));

router.get('/workspaces/:workspaceId/documents', asyncHandler(documents.listDocuments));
router.post('/workspaces/:workspaceId/documents/upload', uploadOne, asyncHandler(documents.uploadDocument));
router.get('/documents/:id', asyncHandler(documents.getDocument));
router.patch('/documents/:id/guardrail', asyncHandler(documents.updateDocumentGuardrail));
router.post('/documents/:id/reprocess', asyncHandler(documents.reprocessDocument));
router.delete('/documents/:id', asyncHandler(documents.deleteDocument));

router.get('/workspaces/:workspaceId/chat', asyncHandler(chat.listThreads));
router.get('/workspaces/:workspaceId/chat/:threadId/messages', asyncHandler(chat.listMessages));
router.post('/workspaces/:workspaceId/chat', asyncHandler(chat.askWorkspace));

router.get('/workspaces/:workspaceId/runs', asyncHandler(workflows.listRuns));
router.get('/runs/:id', asyncHandler(workflows.getRun));
router.post('/workspaces/:workspaceId/runs/:type', asyncHandler(workflows.runTypedWorkflow));

router.get('/trust/dashboard', asyncHandler(trust.getTrustDashboard));
router.get('/trust/datasets', asyncHandler(trust.getDatasets));
router.get('/trust/evals', asyncHandler(trust.getEvals));
router.post('/trust/evals/run', asyncHandler(trust.triggerEvalRun));
router.post('/trust/playground', asyncHandler(trust.runPlayground));
