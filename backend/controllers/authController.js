import User from '../models/userModel.js';
import Workspace from '../models/workspaceModel.js';
import {
  generateTokenAndSetCookie,
  clearTokenCookie,
} from '../utils/generateToken.js';
import { handleValidationErrors } from '../utils/validateRequest.js';
import { createActivity } from '../utils/createActivity.js';
import { emitWorkspaceEvent } from '../utils/workspaceHelpers.js';

export const formatWorkspace = (workspace) => {
  if (!workspace) return null;

  const hasValidInvite =
    workspace.members.length < 2 &&
    workspace.inviteCode &&
    workspace.inviteCodeExpiresAt &&
    new Date(workspace.inviteCodeExpiresAt) > new Date();

  return {
    _id: workspace._id,
    name: workspace.name,
    description: workspace.description,
    anniversaryDate: workspace.anniversaryDate,
    members: workspace.members,
    createdBy: workspace.createdBy,
    inviteCode: hasValidInvite ? workspace.inviteCode : null,
    inviteCodeExpiresAt: hasValidInvite ? workspace.inviteCodeExpiresAt : null,
    isFull: workspace.members.length >= 2,
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
  };
};

// @desc    Register a new user (optionally joining a workspace with an invite code)
// @route   POST /api/auth/register
// @access  Public
export const registerUser = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { name, email, password, inviteCode } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    let normalizedCode = null;
    let targetWorkspace = null;

    if (inviteCode && inviteCode.trim()) {
      normalizedCode = inviteCode.trim().toUpperCase();
      targetWorkspace = await Workspace.findOne({ inviteCode: normalizedCode });

      if (!targetWorkspace) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or already used invitation code.',
        });
      }

      if (
        !targetWorkspace.inviteCodeExpiresAt ||
        new Date(targetWorkspace.inviteCodeExpiresAt) <= new Date()
      ) {
        return res.status(400).json({
          success: false,
          message:
            'This invitation code has expired. Ask your partner for a new one.',
        });
      }

      if (targetWorkspace.members.length >= 2) {
        return res.status(400).json({
          success: false,
          message: 'This workspace already has two active members.',
        });
      }
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
    });

    let workspace = null;

    if (normalizedCode && targetWorkspace) {
      let joinedWorkspace = null;
      try {
        joinedWorkspace = await Workspace.findOneAndUpdate(
          {
            _id: targetWorkspace._id,
            inviteCode: normalizedCode,
            inviteCodeExpiresAt: { $gt: new Date() },
            'members.1': { $exists: false },
            members: { $ne: user._id },
          },
          {
            $push: { members: user._id },
            $set: { pairJoinedAt: new Date() },
            $unset: { inviteCode: '', inviteCodeExpiresAt: '' },
          },
          { returnDocument: 'after' }
        ).populate('members', 'name email avatar bio');
      } catch (joinError) {
        await User.findByIdAndDelete(user._id);
        throw joinError;
      }

      if (!joinedWorkspace) {
        await User.findByIdAndDelete(user._id);
        return res.status(400).json({
          success: false,
          message:
            'Unable to join workspace. The invite code may have just been used or expired.',
        });
      }

      user.workspaceId = joinedWorkspace._id;
      await user.save();
      workspace = formatWorkspace(joinedWorkspace);
      emitWorkspaceEvent(joinedWorkspace._id, 'workspace:changed');

      await createActivity({
        workspaceId: joinedWorkspace._id, members: joinedWorkspace.members,
        actor: user._id,
        action: 'joined',
        entityType: 'workspace',
        entityId: joinedWorkspace._id,
        entityTitle: joinedWorkspace.name,
        message: `${user.name.split(' ')[0]} joined "${joinedWorkspace.name}".`,
      });
    }

    generateTokenAndSetCookie(res, user._id);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      user: user.toSafeObject(),
      workspace,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate user & set HTTP-only JWT cookie
// @route   POST /api/auth/login
// @access  Public
export const loginUser = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+password'
    );

    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    let workspace = null;
    if (user.workspaceId) {
      const ws = await Workspace.findById(user.workspaceId).populate(
        'members',
        'name email avatar bio'
      );
      if (ws) {
        workspace = formatWorkspace(ws);
      }
    }

    generateTokenAndSetCookie(res, user._id);

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      user: user.toSafeObject(),
      workspace,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Sign out user & clear HTTP-only cookie
// @route   POST /api/auth/logout
// @access  Public
export const logoutUser = (_req, res) => {
  clearTokenCookie(res);
  return res.status(200).json({
    success: true,
    message: 'Signed out successfully.',
  });
};

// @desc    Get current authenticated user and workspace
// @route   GET /api/auth/me
// @access  Private
export const getMe = async (req, res, next) => {
  try {
    let workspace = null;
    if (req.user.workspaceId) {
      const ws = await Workspace.findById(req.user.workspaceId).populate(
        'members',
        'name email avatar bio'
      );
      if (
        ws &&
        ws.members.some((member) => member._id.equals(req.user._id))
      ) {
        workspace = formatWorkspace(ws);
      }
    }

    return res.status(200).json({
      success: true,
      user: req.user.toSafeObject(),
      workspace,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update current user profile
// @route   PUT /api/auth/profile
// @access  Private
export const updateProfile = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { name, bio, avatar } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    if (name !== undefined) user.name = name.trim();
    if (bio !== undefined) user.bio = bio.trim();
    if (avatar !== undefined) user.avatar = avatar.trim();

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Profile updated.',
      user: user.toSafeObject(),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change current user password
// @route   PUT /api/auth/password
// @access  Private
export const changePassword = async (req, res, next) => {
  try {
    if (handleValidationErrors(req, res)) return;

    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (!user || !(await user.matchPassword(currentPassword))) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = newPassword;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};
