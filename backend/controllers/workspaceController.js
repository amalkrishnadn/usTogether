import Workspace from '../models/workspaceModel.js';
import User from '../models/userModel.js';
import { generateInviteCode } from '../utils/generateInviteCode.js';
import { handleValidationErrors } from '../utils/validateRequest.js';
import { createActivity } from '../utils/createActivity.js';
import { formatWorkspace } from './authController.js';
import { emitWorkspaceEvent } from '../utils/workspaceHelpers.js';
import { resolveRelationship } from '../utils/relationshipService.js';

const INVITE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const createUniqueInviteCode = async () => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = generateInviteCode();
    const existing = await Workspace.findOne({ inviteCode: code });
    if (!existing) return code;
  }
  throw new Error('Unable to generate a unique invitation code');
};

// @desc    Create a private workspace (first user)
// @route   POST /api/workspace
// @access  Private
export const createWorkspace = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    if (req.user.workspaceId) {
      return res.status(400).json({
        success: false,
        message: 'You already belong to a workspace.',
      });
    }

    const existingMembership = await Workspace.findOne({
      members: req.user._id,
    });
    if (existingMembership) {
      return res.status(400).json({
        success: false,
        message: 'You already belong to a workspace.',
      });
    }

    const { name, description, anniversaryDate } = req.body;
    const inviteCode = await createUniqueInviteCode();
    const inviteCodeExpiresAt = new Date(Date.now() + INVITE_TTL_MS);

    const workspace = await Workspace.create({
      name: name.trim(),
      description: description ? description.trim() : '',
      anniversaryDate: anniversaryDate || null,
      members: [req.user._id],
      createdBy: req.user._id,
      inviteCode,
      inviteCodeExpiresAt,
    });

    await User.findByIdAndUpdate(req.user._id, {
      workspaceId: workspace._id,
    });

    const populated = await Workspace.findById(workspace._id).populate(
      'members',
      'name email avatar bio'
    );

    return res.status(201).json({
      success: true,
      message: 'Private workspace created.',
      workspace: formatWorkspace(populated),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Join an existing workspace using a single-use invitation code
// @route   POST /api/workspace/join
// @access  Private
export const joinWorkspace = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    if (req.user.workspaceId) {
      return res.status(400).json({
        success: false,
        message: 'You already belong to a workspace.',
      });
    }

    const normalizedCode = req.body.inviteCode.trim().toUpperCase();
    const candidate = await Workspace.findOne({ inviteCode: normalizedCode });

    if (!candidate) {
      return res.status(404).json({
        success: false,
        message: 'Invalid or already used invitation code.',
      });
    }

    if (
      !candidate.inviteCodeExpiresAt ||
      new Date(candidate.inviteCodeExpiresAt) <= new Date()
    ) {
      return res.status(400).json({
        success: false,
        message:
          'This invitation code has expired. Ask your partner to generate a fresh one.',
      });
    }

    if (candidate.members.length >= 2) {
      return res.status(400).json({
        success: false,
        message: 'This workspace already has two active members.',
      });
    }

    const updatedWorkspace = await Workspace.findOneAndUpdate(
      {
        _id: candidate._id,
        inviteCode: normalizedCode,
        inviteCodeExpiresAt: { $gt: new Date() },
        'members.1': { $exists: false },
        members: { $ne: req.user._id },
      },
      {
        $push: { members: req.user._id },
        $set: { pairJoinedAt: new Date() },
        $unset: { inviteCode: '', inviteCodeExpiresAt: '' },
      },
      { returnDocument: 'after' }
    ).populate('members', 'name email avatar bio');

    if (!updatedWorkspace) {
      return res.status(400).json({
        success: false,
        message:
          'Unable to join workspace. The invitation may have expired or been claimed.',
      });
    }

    await User.findByIdAndUpdate(req.user._id, {
      workspaceId: updatedWorkspace._id,
    });

    emitWorkspaceEvent(updatedWorkspace._id, 'workspace:changed');
    await createActivity({
      workspaceId: updatedWorkspace._id, members: updatedWorkspace.members,
      actor: req.user._id,
      action: 'joined',
      entityType: 'workspace',
      entityId: updatedWorkspace._id,
      entityTitle: updatedWorkspace.name,
      message: `${req.user.name.split(' ')[0]} joined "${updatedWorkspace.name}".`,
    });

    return res.status(200).json({
      success: true,
      message: `Joined "${updatedWorkspace.name}" successfully.`,
      workspace: formatWorkspace(updatedWorkspace),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get authenticated user's workspace details
// @route   GET /api/workspace
// @access  Private (Workspace member)
export const getWorkspace = async (req, res, next) => {
  try {
    const populated = await Workspace.findById(req.workspaceId).populate(
      'members',
      'name email avatar bio'
    );

    return res.status(200).json({
      success: true,
      workspace: formatWorkspace(populated),
    });
  } catch (error) {
    next(error);
  }
};

// @desc Read the shared relationship date without modifying existing records
export const getRelationship = async (req, res, next) => {
  try {
    const zone = typeof req.query.timeZone === 'string' ? req.query.timeZone.slice(0, 80) : 'UTC';
    return res.json({ success: true, relationship: await resolveRelationship(req.workspace, zone) });
  } catch (error) { next(error); }
};

// @desc    Update shared workspace details (equal permissions for both members)
// @route   PUT /api/workspace
// @access  Private (Workspace member)
export const updateWorkspace = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { name, description, anniversaryDate } = req.body;

    if (name !== undefined) req.workspace.name = name.trim();
    if (description !== undefined)
      req.workspace.description = description.trim();
    if (anniversaryDate !== undefined) {
      req.workspace.anniversaryDate = anniversaryDate || null;
    }

    const changed = req.workspace.isModified();
    await req.workspace.save();
    if (changed) emitWorkspaceEvent(req.workspaceId, 'workspace:changed');
    if (changed) await createActivity({
      workspaceId: req.workspaceId, members: req.workspace.members, actor: req.user._id, action: 'updated',
      entityType: 'workspace', entityId: req.workspaceId, entityTitle: req.workspace.name,
      message: `${req.user.name.split(' ')[0]} updated shared workspace details.`,
    });

    const populated = await Workspace.findById(req.workspaceId).populate(
      'members',
      'name email avatar bio'
    );

    return res.status(200).json({
      success: true,
      message: 'Workspace updated.',
      workspace: formatWorkspace(populated),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate or refresh a single-use expiring invitation code
// @route   POST /api/workspace/invite
// @access  Private (Workspace member)
export const generateWorkspaceInvite = async (req, res, next) => {
  try {
    if (req.workspace.members.length >= 2) {
      return res.status(400).json({
        success: false,
        message: 'This workspace already has two active members.',
      });
    }

    const inviteCode = await createUniqueInviteCode();
    const inviteCodeExpiresAt = new Date(Date.now() + INVITE_TTL_MS);

    req.workspace.inviteCode = inviteCode;
    req.workspace.inviteCodeExpiresAt = inviteCodeExpiresAt;
    await req.workspace.save();

    const populated = await Workspace.findById(req.workspaceId).populate(
      'members',
      'name email avatar bio'
    );

    return res.status(200).json({
      success: true,
      message: 'New invitation code generated (expires in 24 hours).',
      inviteCode,
      inviteCodeExpiresAt,
      workspace: formatWorkspace(populated),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Verify an invitation code without exposing private member data
// @route   GET /api/workspace/invite/:code
// @access  Public
export const verifyInviteCode = async (req, res, next) => {
  try {
    const normalizedCode = req.params.code.trim().toUpperCase();
    const workspace = await Workspace.findOne({ inviteCode: normalizedCode });

    if (
      !workspace ||
      workspace.members.length >= 2 ||
      !workspace.inviteCodeExpiresAt ||
      new Date(workspace.inviteCodeExpiresAt) <= new Date()
    ) {
      return res.status(404).json({
        success: false,
        valid: false,
        message: 'Invitation code is invalid, expired, or already used.',
      });
    }

    return res.status(200).json({
      success: true,
      valid: true,
      workspaceName: workspace.name,
      expiresAt: workspace.inviteCodeExpiresAt,
    });
  } catch (error) {
    next(error);
  }
};
