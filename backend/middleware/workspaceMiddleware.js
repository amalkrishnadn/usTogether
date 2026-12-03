import Workspace from '../models/workspaceModel.js';

/**
 * Resolves the authenticated user's workspace exclusively from the database
 * (never trusting any workspaceId sent by the client) and verifies membership.
 */
export const requireWorkspace = async (req, res, next) => {
  try {
    if (!req.user?.workspaceId) {
      return res.status(403).json({
        success: false,
        code: 'WORKSPACE_REQUIRED',
        message: 'You must create or join a shared workspace first.',
      });
    }

    const workspace = await Workspace.findById(req.user.workspaceId);

    if (!workspace) {
      return res.status(403).json({
        success: false,
        code: 'WORKSPACE_NOT_FOUND',
        message: 'Your workspace could not be found.',
      });
    }

    const isMember = workspace.members.some((memberId) =>
      memberId.equals(req.user._id)
    );

    if (!isMember || workspace.members.length > 2) {
      return res.status(403).json({
        success: false,
        code: 'WORKSPACE_ACCESS_DENIED',
        message: 'You do not have permission to access this workspace.',
      });
    }

    req.workspace = workspace;
    req.workspaceId = workspace._id;
    next();
  } catch (error) {
    next(error);
  }
};
